package pk.tmd.weather;
import java.io.*;
import java.util.*;
import org.json.*;
// Desktop-only harness. Evaluation receives only frames through the issue, never later scans.
public class Replay {
 public static void main(String[] args)throws Exception{
  for(int n=0;n<24;n++)try(DataInputStream in=new DataInputStream(new BufferedInputStream(new FileInputStream("out/replays/"+n+".bin")))){
   Motion.Frame[] seq=new Motion.Frame[34];
   for(int j=0;j<34;j++){
    long stamp=in.readLong();
    if(stamp<0){
     if(j>=7)try(FileWriter w=new FileWriter("out/replays/"+n+"-"+j+".json")){w.write("null");}
     continue;
    }
    int[] a=new int[161*161]; for(int k=0;k<a.length;k++)a[k]=in.readUnsignedByte();
    seq[j]=new Motion.Frame(stamp,a);
    if(j<7)continue;
    JSONObject o=Motion.evaluate(Arrays.copyOfRange(seq,j-7,j+1),stamp+40*60000L);
    o.put("provider","H SAF H63").put("checked",stamp+40*60000L).put("lat",31.5204).put("lon",74.3587).put("slots",8).put("step",15);
    try(FileWriter w=new FileWriter("out/replays/"+n+"-"+j+".json")){w.write(o.toString());}
   }
  }
 }
}
