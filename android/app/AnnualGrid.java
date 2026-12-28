package pk.tmd.weather;

import java.io.*;
import java.nio.ByteBuffer;
import java.util.*;
import org.json.*;

/** Validated CPC/NMME next-month field. No point or location data leaves the device. */
final class AnnualGrid {
    static final int CELLS=360*181, ISSUES=12;
    static String key(int target){
        if(target<1 || target>12)throw new IllegalArgumentException("Target month");
        return target==1?"202612":String.format(Locale.US,"2027%02d",target-1);
    }
    static String current(){
        Calendar now=Calendar.getInstance(TimeZone.getTimeZone("Asia/Karachi"),Locale.US);
        return String.format(Locale.US,"%04d%02d",now.get(Calendar.YEAR),now.get(Calendar.MONTH)+1);
    }
    static double[] read(InputStream in,int target,JSONArray regions)throws Exception{
        byte[] block=new byte[16384];
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        for(int len;(len=in.read(block))!=-1;){
            if(out.size()+len>4*CELLS*ISSUES+16000)throw new IOException("Data limit");
            out.write(block,0,len);
        }
        byte[] data=out.toByteArray();
        int offset=data.length-4*CELLS*ISSUES;
        ByteBuffer b=ByteBuffer.wrap(data);
        if(offset<2300||offset>16000||b.getInt(0)!=0x43444601)throw new IOException("Grid type");
        String header=new String(data,0,offset-4*(542+ISSUES),"ISO-8859-1");
        String issue=key(target);
        if(!header.contains("NMME prate "+issue+" ensemble mean anomaly")||!header.contains("mm/s"))throw new IOException("Wrong field");
        int lat=offset-4*(182+ISSUES),lon=lat-1440,ref=12*(2027-1960)+target-2;
        for(int i=0;i<360;i++)if(b.getFloat(lon+4*i)!=i)throw new IOException("Longitude");
        for(int i=0;i<=180;i++)if(b.getFloat(lat+4*i)!=90-i)throw new IOException("Latitude");
        if(b.getFloat(offset-4)!=ref)throw new IOException("Issue");
        for(int i=0;i<9;i++)if(b.getFloat(offset-4*(ISSUES+1-i))!=ref+i)throw new IOException("Lead");
        int days=new GregorianCalendar(2027,target-1,1).getActualMaximum(Calendar.DAY_OF_MONTH);
        double[] values=new double[regions.length()];double peak=0;
        for(int i=0;i<values.length;i++){
            JSONArray weights=regions.getJSONObject(i).getJSONArray("weights");
            double sum=0,area=0;
            for(int j=0;j<weights.length();j++){
                JSONArray pair=weights.getJSONArray(j);
                double w=pair.getDouble(1);
                double v=b.getFloat(offset+4*(CELLS+pair.getInt(0)))*86400.0*days;
                if(!(Math.abs(v)<2500))throw new IOException("Missing precipitation");
                peak=Math.max(peak,Math.abs(v));sum+=w*v;area+=w;
            }
            if(Math.abs(area-1)>1e-6)throw new IOException("Area");
            values[i]=sum/area;
        }
        if(peak<.001)throw new IOException("Empty product");
        return values;
    }
    static double clip(double v){return Math.max(-2.5,Math.min(2.5,v));}
    static JSONObject revise(JSONArray book,int i,int month,double[] v)throws JSONException{
        int parent=i/6*6;
        JSONObject local=book.getJSONObject(i).getJSONArray("periods").getJSONObject(month);
        JSONObject broad=book.getJSONObject(parent).getJSONArray("periods").getJSONObject(month);
        double a=clip(v[i]/Math.max(5,local.getDouble("sd")));
        double b=clip(v[parent]/Math.max(5,broad.getDouble("sd")));
        double x=.8*a+.2*b;
        double[] log={.60*Math.max(-x,0)-.32*Math.max(x,0),
                .10-.32*Math.abs(x)-.10*Math.abs(a-b),.55*Math.max(x,0)-.38*Math.max(-x,0)};
        double[] w=new double[3];double sum=0,mm=0;
        for(int j=0;j<3;j++){
            double p=local.getJSONArray("base").getDouble(j),h=p*Math.exp(log[j]);
            w[j]=h/(1-p+h);sum+=w[j];
        }
        int k=1;JSONArray p=new JSONArray();
        for(int j=0;j<3;j++)if(w[j]>w[k])k=j;
        double second=0;
        for(int j=0;j<3;j++){
            w[j]/=sum;p.put(w[j]);mm+=w[j]*local.getJSONArray("amount").getDouble(j);
            if(j!=k)second=Math.max(second,w[j]);
        }
        JSONObject result=new JSONObject(local.toString());String issue=key(month);
        result.put("k",k).put("p",p).put("mm",mm).put("gap",w[k]-second).put("models",new JSONArray());
        result.put("strength",w[k]-second<.0005?"Nearly tied":w[k]-second<.05?"Close call":"Leading category");
        result.put("source","Previous month · NMME").put("issue",issue.substring(0,4)+"-"+issue.substring(4));
        result.put("raw",v[i]).put("broad",v[parent]).put("data","One calendar month ahead");
        result.put("brief",String.format(Locale.US,"NMME rainfall anomaly %+.1f mm across this area and %+.1f mm across the province. The local anomaly contributes 80%% of the standardised rainfall signal.",v[i],v[parent]));
        result.put("context","This update uses rainfall only. The original December assessment remains available in the annual outlook.");
        result.put("evidence","The three category scores start from local 1981–2010 rainfall frequencies. The update uses no Pacific analogue adjustment.");
        return result;
    }
}
