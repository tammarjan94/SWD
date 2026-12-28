package android.graphics;
import java.awt.image.BufferedImage;
/* JVM-only image adapter for an Android-free scan reader test. */
public class Bitmap {
 private final BufferedImage image;
 public Bitmap(BufferedImage b){image=b;}
 public void getPixels(int[] pixels,int offset,int stride,int x,int y,int w,int h){image.getRGB(x,y,w,h,pixels,offset,stride);}
 public void recycle(){image.flush();}
}
