package pk.swd.weather;

import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.zip.*;
import org.json.JSONObject;

public final class ReleaseTest {
    static int blocked;
    static void bad(WebRelease r, File f)throws Exception{
        try{r.install(f);throw new AssertionError("Unexpectedly accepted "+f);}
        catch(IOException expected){blocked++;}
        for(File p:r.base.listFiles())if(p.getName().startsWith("stage-"))throw new AssertionError("Stale staging area");
    }
    public static void main(String[] argv)throws Exception{
        File dir=Files.createTempDirectory("swd-qa").toFile();
        try{
            JSONObject m=new JSONObject(WebRelease.text(new FileInputStream(argv[0]),4096));
            String seed=m.toString();
            WebRelease r=new WebRelease(dir,m);
            File file=new File(argv[1]), installed=r.install(file);
            if(!WebRelease.valid(installed))throw new AssertionError("No valid release");
            System.out.println("PASS release verified and saved "+r.sha.substring(0,12));
            byte[] b=Files.readAllBytes(file.toPath());
            File altered=new File(dir,"damaged.zip");
            Files.write(altered.toPath(),Arrays.copyOf(b,b.length-1));bad(r,altered);
            b[b.length/3]^=16;Files.write(altered.toPath(),b);bad(r,altered);
            bad(new WebRelease(dir,new JSONObject(seed).put("version","000000000000000000000000")),file);
            for(String name:new String[]{"missing.js","folder/file.json","bad.exe","invalid..js","../anything.txt","app.apk"}){
                try(ZipOutputStream z=new ZipOutputStream(new FileOutputStream(altered))){
                    z.putNextEntry(new ZipEntry(name));
                    byte[] bytes=new byte[5000];new Random(7).nextBytes(bytes);z.write(bytes);z.closeEntry();
                }
                bad(new WebRelease(dir,new JSONObject(seed).put("bytes",altered.length()).put("sha256",WebRelease.digest(altered))),altered);
            }
            if(!WebRelease.valid(installed)||blocked!=9)throw new AssertionError("Unexpected result");
            System.out.println("PASS "+blocked+" invalid releases rejected and saved version retained");
        }finally{
            for(File p:dir.listFiles())WebRelease.remove(p);
            dir.delete();
        }
    }
}
