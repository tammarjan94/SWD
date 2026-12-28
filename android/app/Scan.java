package pk.tmd.weather;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import java.net.HttpURLConnection;
import java.net.URI;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.*;
import org.json.*;

/** Public observation sources only. All requests use pinned service names and bounded sizes.
 * The app and the scheduled worker share this reader and the Motion estimator. */
final class Scan {
    static final int N=Motion.N;
    static final long MIN=Motion.MIN;
    static final String EU="https://view.eumetsat.int/geoserver/ows?";
    private static final String RV="https://api.rainviewer.com/public/weather-maps.json";
    static final ExecutorService pool=Executors.newFixedThreadPool(6);
    private static final Map<String,String> cache=new LinkedHashMap<>();
    private static final Map<String,FutureTask<String>> pending=new HashMap<>();
    private static final Object lock=new Object();
    static String param(double n){return String.format(Locale.US,"%.6f",n);}
    static String key(double lat,double lon){return param(lat)+","+param(lon);}
    static byte[] read(String address,long expected) throws Exception {
        HttpURLConnection h=(HttpURLConnection)URI.create(address).toURL().openConnection();
        try {
            h.setInstanceFollowRedirects(false);h.setUseCaches(false);
            h.setRequestProperty("User-Agent","TMD/2.9.6 (Android weather viewer)");
            h.setConnectTimeout(8000);h.setReadTimeout(14000);
            if(h.getResponseCode()!=200)throw new IOException("Source unavailable");
            if(expected>0){
                String w=h.getHeaderField("Warning");
                if(w!=null){
                    Matcher m=Pattern.compile("time=([0-9:.TZ-]+)").matcher(w);
                    if(m.find()&&Math.abs(Instant.parse(m.group(1)).toEpochMilli()-expected)>30000)throw new IOException("Wrong scan");
                }
            }
            try(InputStream in=h.getInputStream();ByteArrayOutputStream buf=new ByteArrayOutputStream()){
                byte[] bytes=new byte[8192];int n;
                while((n=in.read(bytes))!=-1){
                    if(buf.size()+n>1100000||Thread.currentThread().isInterrupted())throw new IOException("Stopped");
                    buf.write(bytes,0,n);
                }
                return buf.toByteArray();
            }
        } finally {h.disconnect();}
    }
    static String text(String address)throws Exception{return new String(read(address,0),StandardCharsets.UTF_8);}
    static long time(String xml,String layer){
        try{
            int start=xml.indexOf("<Name>"+layer+"</Name>");
            if(start<0)return 0;
            String entry=xml.substring(start,xml.indexOf("</Layer>",start));
            Matcher m=Pattern.compile("<Dimension[^>]*name=\"time\"[^>]*default=\"([^\"]+)\"").matcher(entry);
            if(m.find())return Instant.parse(m.group(1)).toEpochMilli();
        }catch(RuntimeException ignored){}
        return 0;
    }
    static int[] decode(byte[] data,int n)throws IOException{
        BitmapFactory.Options opts=new BitmapFactory.Options();
        opts.inJustDecodeBounds=true;
        BitmapFactory.decodeByteArray(data,0,data.length,opts);
        if(opts.outWidth!=n||opts.outHeight!=n||!"image/png".equals(opts.outMimeType))throw new IOException("Size");
        Bitmap bmp=BitmapFactory.decodeByteArray(data,0,data.length);
        if(bmp==null)throw new IOException("Decode");
        int[] pixels=new int[n*n];
        try{bmp.getPixels(pixels,0,n,0,0,n,n);}finally{bmp.recycle();}
        return pixels;
    }
    static Motion.Frame european(double lat,double lon,String id,long at)throws Exception{
        double dy=N*Motion.RES/222.39,dx=dy/Math.cos(Math.toRadians(lat));
        String bbox=param(lon-dx)+","+param(lat-dy)+","+param(lon+dx)+","+param(lat+dy);
        String addr=EU+"service=WMS&version=1.1.1&request=GetMap&layers="+id+"&styles=&srs=EPSG:4326&bbox="+bbox+"&width="+N+"&height="+N+"&format=image/png&transparent=true&time="+Instant.ofEpochMilli(at);
        int[] pixels=decode(read(addr,at),N);
        boolean flash=id.endsWith("li_afa");
        for(int i=0;i<pixels.length;i++){
            int p=pixels[i],alpha=p>>>24,green=p>>8&255,red=p>>16&255;
            // Relative mask strength for the H SAF yellow-green-blue palette only.
            pixels[i]=alpha<90?0:flash?1:1+(510-green-red)/70;
        }
        return new Motion.Frame(at,pixels);
    }
    static Motion.Frame radar(double lat,double lon,String path,long at)throws Exception{
        if(!path.matches("/v2/radar/[a-zA-Z0-9_-]{1,64}"))throw new IOException("Unrecognised frame");
        int zoom=Math.abs(lat)>54?5:6;
        String addr="https://tilecache.rainviewer.com"+path+"/256/"+zoom+"/"+param(lat)+"/"+param(lon)+"/2/0_0.png";
        int[] raw=decode(read(addr,0),256),grid=new int[N*N];
        double scale=256*(1<<zoom)/(2*Math.PI);
        double origin=Math.toRadians(lat),cy=Math.log(Math.tan(Math.PI/4+origin/2));
        for(int i=0;i<grid.length;i++){
            double phi=origin+Motion.north(i)/6371;
            int x=(int)Math.floor(128+scale*Motion.east(i)/(6371*Math.cos(origin)));
            int y=(int)Math.floor(128-scale*(Math.log(Math.tan(Math.PI/4+phi/2))-cy));
            if(x<0||x>=256||y<0||y>=256)continue;
            int pixel=raw[x+256*y],alpha=pixel>>>24;
            // Ignore faint clutter. Never interpret a missing or transparent tile as a dry report.
            if(alpha>=145)grid[i]=alpha<200?1:alpha<240?2:3;
        }
        return new Motion.Frame(at,grid);
    }
    static <T> T receive(Future<T> work,long deadline){
        if(work==null)return null;
        try{return work.get(Math.max(2,deadline-System.nanoTime()),TimeUnit.NANOSECONDS);}
        catch(Exception e){work.cancel(true);if(e instanceof InterruptedException)Thread.currentThread().interrupt();return null;}
    }
    static boolean recent(long now,long at,long age){
        return at>0&&now>=at-60000&&now-at<=age*MIN;
    }
    // Reuse exact snapshots only. Keys include position, feed and frame identity.
    static final Map<String,Motion.Frame> archive=new LinkedHashMap<>(40,.75f,true);
    static Motion.Frame cached(String id,Callable<Motion.Frame> load)throws Exception{
        synchronized(archive){Motion.Frame f=archive.get(id);if(f!=null)return f;}
        Motion.Frame f=load.call();
        synchronized(archive){
            archive.put(id,f);
            while(archive.size()>24)archive.remove(archive.keySet().iterator().next());
        }
        return f;
    }
    static JSONObject fetch(double lat,double lon)throws Exception{
        final long now=System.currentTimeMillis(),limit=System.nanoTime()+TimeUnit.SECONDS.toNanos(44);
        boolean useLi=Math.abs(lat)<70&&Math.abs(lon)<70;
        final String layer=Math.abs(lat)>59||lon>=97||lon< -37?null:lon>=25?"msg_iodc:h63":"msg_fes:h60b";
        Future<String> service=useLi||layer!=null?pool.submit(()->text(EU+"service=WMS&request=GetCapabilities&version=1.3.0")):null;
        Future<String> meta=layer==null&&Math.abs(lat)<72?pool.submit(()->text(RV)):null;
        String index=receive(service,limit);if(index==null)index="";
        long newest=layer==null?0:time(index,layer),lastFlash=time(index,"mtg_fd:li_afa");
        boolean useRain=recent(now,newest,60);
        if(!useRain&&meta==null&&Math.abs(lat)<72)meta=pool.submit(()->text(RV));
        List<Future<Motion.Frame>> rain=new ArrayList<>(),li=new ArrayList<>();
        if(useLi&&recent(now,lastFlash,30)){
            for(int n=0;n<3;n++){
                final long at=lastFlash-n*5*MIN;
                li.add(pool.submit(()->european(lat,lon,"mtg_fd:li_afa",at)));
            }
        }
        if(useRain){
            for(int n=0;n<8;n++){
                final long at=newest-n*15*MIN;
                rain.add(pool.submit(()->cached(key(lat,lon)+"/"+layer+"/"+at,()->european(lat,lon,layer,at))));
            }
        }else if(meta!=null)try{
            String s=receive(meta,limit);
            if(s!=null){
                JSONArray past=new JSONObject(s).getJSONObject("radar").getJSONArray("past");
                if(past.length()>=1&&recent(now,past.getJSONObject(past.length()-1).getLong("time")*1000,32)){
                    for(int n=past.length()-1;n>=Math.max(0,past.length()-8);n--){
                        final JSONObject r=past.getJSONObject(n);
                        final long at=r.getLong("time")*1000;final String path=r.getString("path");
                        rain.add(pool.submit(()->cached(key(lat,lon)+path+"/"+at,()->radar(lat,lon,path,at))));
                    }
                }
            }
        }catch(Exception ignored){}
        Motion.Frame[] masks=new Motion.Frame[8];
        for(int i=0;i<rain.size();i++)masks[7-i]=receive(rain.get(i),limit);
        JSONObject result=Motion.evaluate(masks,System.currentTimeMillis());
        result.put("step",useRain?15:10).put("slots",8);
        result.put("provider",useRain?(layer.endsWith("h63")?"H SAF H63":"H SAF H60B"):rain.isEmpty()?"No recent feed":"RainViewer radar");
        result.put("lat",lat).put("lon",lon).put("checked",System.currentTimeMillis());
        JSONObject light=new JSONObject().put("covered",useLi).put("edge",Math.abs(lat)>60||Math.abs(lon)>60);
        double near=Double.POSITIVE_INFINITY;int count=0;
        for(Future<Motion.Frame> future:li){
            Motion.Frame frame=receive(future,limit);
            if(frame==null||!recent(System.currentTimeMillis(),frame.time,35))continue;
            if(count++==0)light.put("at",frame.time);
            for(int i=0;i<frame.weight.length;i++)if(frame.weight[i]>0){
                double x=Motion.east(i),y=Motion.north(i),d=Motion.norm(x,y);
                if(d<=145&&d<near){
                    near=d;light.put("km",Motion.rounded(d)).put("x",x).put("y",y).put("detected",frame.time).put("side",Motion.direction(x,y));
                }
            }
        }
        return result.put("light",light.put("frames",count));
    }
    // Deduplicate a simultaneous app check and job. Cache reports for a few minutes.
    static String report(final double lat,final double lon)throws Exception{
        if(!(Math.abs(lat)<=90&&Math.abs(lon)<=180))throw new IllegalArgumentException();
        String k=key(lat,lon);FutureTask<String> work;
        synchronized(lock){
            String value=cache.get(k);
            if(value!=null&&recent(System.currentTimeMillis(),new JSONObject(value).optLong("checked"),4))return value;
            work=pending.get(k);
            if(work==null){work=new FutureTask<>(()->fetch(lat,lon).toString());pending.put(k,work);}
        }
        try{
            work.run();String response=work.get(46,TimeUnit.SECONDS);
            synchronized(lock){
                if(new JSONObject(response).optInt("frames")>0)cache.put(k,response);
                if(cache.size()>4)cache.remove(cache.keySet().iterator().next());
            }
            return response;
        }finally{synchronized(lock){if(work.isDone()&&pending.get(k)==work)pending.remove(k);}}
    }
}
