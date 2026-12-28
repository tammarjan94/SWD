package pk.swd.weather;

import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.zip.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** A release contains same-origin web files only. It never changes the installed app. */
final class WebRelease {
    static final String ORIGIN="https://tammarjan94.github.io";
    static final String ROOT=ORIGIN+"/SWD/";
    static final int MB=1024*1024;
    static boolean name(String s){
        return s!=null&&s.matches("[A-Za-z0-9_-]{1,100}\\.(js|css|png|svg|json|csv|tsv|html)");
    }
    static boolean id(String s){return s!=null&&s.matches("[0-9a-f]{64}");}
    final File base;
    final String sha;
    final String version;
    final int size;
    WebRelease(File base,JSONObject m)throws Exception{
        this.base=base;sha=m.getString("sha256");version=m.getString("version");size=m.getInt("bytes");
        if(m.getInt("schema")!=1||!id(sha)||!version.matches("[0-9a-f]{24}")||size<1024||size>12*MB)
            throw new IOException("Invalid SWD release");
    }
    static int copy(InputStream in,OutputStream out,int cap)throws IOException{
        byte[] block=new byte[32768];int n,total=0;
        while((n=in.read(block))!=-1){
            if(n>cap-total)throw new IOException("Resource size limit");
            if(n>0){out.write(block,0,n);total+=n;}
        }
        return total;
    }
    static String text(InputStream in,int max)throws IOException{
        try(InputStream source=in){
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            copy(source,out,max);
            return new String(out.toByteArray(),StandardCharsets.UTF_8);
        }
    }
    static void fetch(String file,OutputStream sink,int limit)throws Exception{
        HttpURLConnection c=(HttpURLConnection)URI.create(ROOT+file).toURL().openConnection();
        c.setInstanceFollowRedirects(false);
        c.setUseCaches(false);
        c.setRequestProperty("Cache-Control","no-cache");
        c.setRequestProperty("Accept-Encoding","identity");
        c.setRequestProperty("User-Agent","SWD-Weather/3.0 Android");
        c.setConnectTimeout(8500);c.setReadTimeout(22000);
        try{
            if(c.getResponseCode()!=200||c.getContentLengthLong()>limit)throw new IOException("No SWD release");
            try(InputStream in=new BufferedInputStream(c.getInputStream())){copy(in,sink,limit);}
        }finally{c.disconnect();}
    }
    static WebRelease latest(File base)throws Exception{
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        fetch("swd-android.json?check="+(System.currentTimeMillis()/60000),out,4096);
        return new WebRelease(base,new JSONObject(out.toString("UTF-8")));
    }
    static boolean valid(File folder){
        return folder!=null && new File(folder,".complete").isFile() &&
            new File(folder,"index.html").isFile() && new File(folder,"phone.js").isFile() &&
            new File(folder,"main.js").isFile();
    }
    static void remove(File f){
        if(f==null||!f.exists())return;
        File[] children=f.listFiles();
        if(children!=null)for(File c:children)c.delete();
        f.delete();
    }
    static String digest(File file)throws Exception{
        MessageDigest hash=MessageDigest.getInstance("SHA-256");
        try(InputStream in=new FileInputStream(file)){
            byte[] b=new byte[65536];int n;
            while((n=in.read(b))>0)hash.update(b,0,n);
        }
        StringBuilder result=new StringBuilder();
        for(byte n:hash.digest())result.append(String.format(Locale.US,"%02x",n&255));
        return result.toString();
    }
    File download()throws Exception{
        File result=new File(base,sha);
        if(valid(result))return result;
        File zip=File.createTempFile("download-",".part",base);
        try{
            try(OutputStream out=new BufferedOutputStream(new FileOutputStream(zip))){
                fetch("swd-"+sha+".zip",out,size);
            }
            return install(zip);
        }finally{zip.delete();}
    }
    File install(File zip)throws Exception{
        if(zip.length()!=size||!sha.equals(digest(zip)))throw new IOException("Digest mismatch");
        File result=new File(base,sha), stage=new File(base,"stage-"+UUID.randomUUID());
        if(!stage.mkdir())throw new IOException("No staging space");
        try(ZipFile z=new ZipFile(zip)){
            Set<String> names=new HashSet<>();
            int remaining=30*MB;
            Enumeration<? extends ZipEntry> files=z.entries();
            while(files.hasMoreElements()){
                ZipEntry entry=files.nextElement();String key=entry.getName();
                if(!name(key)||!names.add(key)||names.size()>180||entry.isDirectory()||entry.getSize()>6*MB)
                    throw new IOException("Unexpected resource");
                File dest=new File(stage,key);
                try(InputStream in=z.getInputStream(entry);OutputStream out=new BufferedOutputStream(new FileOutputStream(dest))){
                    int actual=copy(in,out,Math.min(6*MB,remaining));
                    if(actual!=entry.getSize())throw new IOException("Incomplete web asset");
                    remaining-=actual;
                }
            }
            for(String required:new String[]{"index.html","phone.js","web.js","main.js","issues.js","region.js","sindh.json","style.css","engine.js","issued.json"})
                if(!names.contains(required))throw new IOException("Incomplete SWD release");
            String html=text(new FileInputStream(new File(stage,"index.html")),200000);
            if(!html.contains("name=\"swd-release\" content=\""+version+"\"")||!html.contains("Content-Security-Policy"))
                throw new IOException("Wrong release marker");
            if(!new File(stage,".complete").createNewFile())throw new IOException("Missing completion marker");
            if(valid(result))return result;
            remove(result);
            if(!stage.renameTo(result))throw new IOException("Could not activate files");
            return result;
        } finally{remove(stage);}
    }
}
