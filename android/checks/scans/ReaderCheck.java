package pk.tmd.weather;
import java.net.*;
import java.io.*;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.*;
public class ReaderCheck{
 static final AtomicInteger gets=new AtomicInteger();
 static long latest=Instant.now().truncatedTo(ChronoUnit.MINUTES).minus(40,ChronoUnit.MINUTES).toEpochMilli();
 static boolean wrong=false;
 static String folder;
 static void check(boolean v,String msg){if(!v)throw new AssertionError(msg);System.out.println("PASS "+msg);}
 static class Source extends HttpURLConnection{
  Source(URL u){ super(u); }
  public void disconnect(){}
  public boolean usingProxy(){return false;}
  public void connect(){}
  public int getResponseCode(){return 200;}
  public String getHeaderField(String k){return "Nearest value used: time="+Instant.ofEpochMilli(wrong?at()-1800000:at())+" ISO8601";}
  long at(){return Instant.parse(url.toString().split("&time=")[1]).toEpochMilli();}
  public InputStream getInputStream()throws IOException{
   String q=url.toString();
   if(!q.startsWith("https://view.eumetsat.int/geoserver/ows?"))throw new IOException();
   if(q.contains("GetCapabilities"))return new ByteArrayInputStream(("<Layer><Name>msg_iodc:h63</Name><Dimension name=\"time\" default=\""+Instant.ofEpochMilli(latest)+"\"/></Layer>").getBytes("UTF-8"));
   if(!q.contains("layers=msg_iodc:h63")||!q.contains("width=161&height=161"))throw new IOException();
   gets.incrementAndGet();
   Instant key=Instant.parse("2023-06-01T04:45:00Z").plusMillis(at()-latest);
   return new FileInputStream(folder+"/"+DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmm").withZone(ZoneOffset.UTC).format(key)+".png");
  }
 }
 public static void main(String[] args)throws Exception{
  try{
   folder=args[0];
   URL.setURLStreamHandlerFactory(p->!"https".equals(p)?null:new URLStreamHandler(){
    protected URLConnection openConnection(URL u){return new Source(u);}
   });
   JSONObject a=Scan.fetch(31.5204,74.3587);
   JSONArray h=a.getJSONArray("history");
   check(h.length()==8&&a.getLong("at")==latest&&gets.get()==8,"H63 automatic batch, metadata and eight chronological slots");
   JSONObject reference=new JSONObject(new String(Files.readAllBytes(Paths.get("out/replays/0-19.json")),"UTF-8"));
   for(int j=0;j<8;j++){
    JSONObject z=h.getJSONObject(j);
    if(z.getLong("at")!=latest-(7-j)*900000L||!z.getString("data").equals(reference.getJSONArray("history").getJSONObject(j).getString("data")))throw new AssertionError("Frame "+j);
   }
   check(true,"8 actual H63 PNGs match independent Python masks in every grid cell");
   Scan.fetch(31.5204,74.3587);
   check(gets.get()==8,"Recheck reuses identical frames");
   latest+=900000L;Scan.fetch(31.5204,74.3587);
   check(gets.get()==9,"New provider time fetches one new frame");
   wrong=true;JSONObject mismatch=Scan.fetch(31.53,74.36);
   check(mismatch.getInt("frames")==0&&!mismatch.has("at"),"Wrong server timestamps rejected and caches isolated by location");
  }finally{Scan.pool.shutdownNow();}
 }
}
