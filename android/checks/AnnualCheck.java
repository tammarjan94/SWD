package pk.tmd.weather;
import org.json.*;
import java.util.*;
import java.nio.file.*;
import java.io.*;
import java.util.zip.ZipFile;

/** JVM check on the exact packaged Java parser and archive, outside the UI. */
public class AnnualCheck {
 static void check(boolean b){if(!b)throw new AssertionError();}
 static String read(InputStream in)throws Exception{return new String(in.readAllBytes(),"UTF-8");}
 public static void main(String[] args)throws Exception{
   JSONArray areas=new JSONArray(Files.readString(Path.of("annual/data/regions.json")));
   byte[] bytes=Files.readAllBytes(Path.of(args[0]));
   double[] a=AnnualGrid.read(new ByteArrayInputStream(bytes),1,areas);
   System.out.println("CPC January 2027 anomaly, Sindh "+a[0]);
   check(areas.length()==24&&AnnualGrid.key(12).equals("202711"));
   int refused=0;
   for(int q=0;q<5;q++){
     byte[] b=bytes.clone();
     if(q==1)b[0]=0;
     if(q==2)Arrays.fill(b,b.length-12*4*360*181,b.length,(byte)0);
     if(q==3)b=Arrays.copyOf(b,400);
     if(q==4)b[b.length-12*4*360*181-1]=7;
     try{AnnualGrid.read(new ByteArrayInputStream(b),q==0?2:1,areas);}catch(IOException e){refused++;}
   }
   check(refused==5);
   System.out.println("PASS wrong month, bad signature, empty grid, truncated input and wrong issue rejected");
   if(args.length<2)return;
   try(ZipFile apk=new ZipFile(args[1])){
    JSONArray book=new JSONArray(read(apk.getInputStream(apk.getEntry("assets/annual.json"))));
    ArrayList<Archive.Row> rows=Archive.read(apk.getInputStream(apk.getEntry("assets/cases.tsv")));
    check(rows.size()==7248);
    for(int i=0;i<24;i++){
      JSONObject jan=book.getJSONObject(i).getJSONArray("periods").getJSONObject(1);
      check(Math.abs(jan.getDouble("raw")-a[i])<.000001);
      check(book.getJSONObject(i).getJSONArray("periods").length()==17);
      for(int m=1;m<=12;m++){
        JSONObject r=AnnualGrid.revise(book,i,m,a);
        double total=0;
        for(int k=0;k<3;k++)total+=r.getJSONArray("p").getDouble(k);
        check(Math.abs(total-1)<1e-10);
      }
    }
    int[] counts={2232,2232,912,576,576,144,144,432};
    for(int route=0;route<8;route++){
      int n=0,ns=0;
      for(Archive.Row r:rows){
        if(r.pass(route,0,0,0,-1)||r.pass(route,0,0,1,-1))n++;
        if(r.pass(route,0,1,0,-1))ns++;
        check(r.pass(r.mode,2029-r.year,1+r.area/6,r.area%6+1,r.month));
        if(r.month>=1&&r.month<=12)check(r.pass(r.mode,0,1+r.area/6,r.area%6+1,-2-Archive.season(r.month)));
        for(int j=0;j<3;j++)check(r.actual(j)>=0&&r.actual(j)<=2&&Double.parseDouble(r.value(j))>=0);
      }
      check(n==counts[route]&&ns*24==n*5);
    }
    System.out.println("PASS 24 area anomalies match Python. All 288 monthly score updates normalise. All 7248 packaged cases match region, time and route filters.");
    if(args.length>2){
      JSONArray replay=new JSONArray(Files.readString(Path.of(args[2])));
      for(int row=0;row<replay.length();row++){
        JSONObject t=replay.getJSONObject(row);
        double[] field=new double[24];int month=t.getInt("month");
        for(int i=0;i<24;i++)field[i]=t.getJSONArray("values").getDouble(i);
        for(int i=0;i<24;i++){
          JSONObject result=AnnualGrid.revise(book,i,month,field);
          JSONArray expected=t.getJSONArray("scores").getJSONArray(i);
          check(result.getInt("k")==expected.getInt(0));
          for(int j=0;j<3;j++)check(Math.abs(expected.getDouble(j+1)-result.getJSONArray("p").getDouble(j))<1e-10);
        }
      }
      check(replay.length()==93);
      System.out.println("PASS all 2232 historical previous-month categories and weights match Python.");
    }
   }
 }
}
