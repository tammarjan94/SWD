package android.graphics;
import javax.imageio.ImageIO;
import java.io.ByteArrayInputStream;
public class BitmapFactory {
 public static class Options { public int outWidth,outHeight;public String outMimeType;public boolean inJustDecodeBounds; }
 public static Bitmap decodeByteArray(byte[] b,int o,int len){return decodeByteArray(b,o,len,null);}
 public static Bitmap decodeByteArray(byte[] b,int o,int len,Options opts){
  try{
   java.awt.image.BufferedImage raw=ImageIO.read(new ByteArrayInputStream(b,o,len));
   if(opts!=null){opts.outWidth=raw.getWidth();opts.outHeight=raw.getHeight();opts.outMimeType="image/png";return null;}
   return new Bitmap(raw);
  }catch(Exception e){throw new IllegalArgumentException(e);}
 }
}
