package pk.tmd.weather;
import org.json.*;

/** Pure JVM regression fixtures. No dates or track examples ship in the application. */
public final class MotionTest {
    static final long T=1800000000000L,M=60000;
    static int tests;
    static void check(boolean ok,String label){
        if(!ok)throw new AssertionError(label);
        tests++;System.out.println("PASS  "+label);
    }
    // x, y, weight, radius in km
    static Motion.Frame make(int index,int... spec){
        int[] a=new int[Motion.N*Motion.N];
        for(int j=0;j<spec.length;j+=4)for(int p=0;p<a.length;p++){
            if(Math.hypot(Motion.east(p)-spec[j],Motion.north(p)-spec[j+1])<=spec[j+3])a[p]=spec[j+2];
        }
        return new Motion.Frame(T+(index-3)*15*M,a);
    }
    static Motion.Frame[] path(int x,int y,int dx,int dy,int... strength){
        Motion.Frame[] out=new Motion.Frame[4];
        for(int i=0;i<4;i++)out[i]=make(i,x+dx*(i-3),y+dy*(i-3),strength.length==0?2:strength[i],6);
        return out;
    }
    static JSONObject run(Motion.Frame[] f)throws Exception{return Motion.evaluate(f,T);}
    static JSONObject first(JSONObject o)throws Exception{return o.getJSONArray("tracks").getJSONObject(0);}
    static boolean state(JSONObject o,String s)throws Exception{return s.equals(o.getString("state"));}
    public static void main(String[] args)throws Exception{
        Motion.Frame[] f=path(-24,0,10,0);
        JSONObject app=run(f),a=first(app);
        check(state(app,"Approaching")&&a.getInt("speed")==40&&a.getString("heading").equals("E"),"Approaching east at 40 km/h");
        check(a.getLong("start")==T+21*M&&a.getLong("end")==T+51*M,"Projected entry and exit use the footprint");
        check(state(Motion.evaluate(f,T+30*M),"Over the area"),"Scan age advances the track");
        check(!first(Motion.evaluate(f,T+49*M)).has("start"),"Age limits suppress precise times");
        check(state(Motion.evaluate(f,T+61*M),"Scan too old"),"Old data rejected");
        check(state(Motion.evaluate(f,T-3*M),"Scan too old"),"Future data rejected");
        JSONObject miss=run(path(-24,24,10,0));
        check(state(miss,"Likely bypass")&&!first(miss).has("start"),"Lateral pass");
        check(state(run(path(30,0,10,0)),"Moving away"),"Outbound motion");
        check(state(run(path(8,0,0,0)),"Slow movement"),"Stationary echo");
        check(state(run(path(0,20,0,-10)),"Approaching"),"North-south axis");
        check(state(run(path(0,0,10,0)),"Over the area"),"Overhead");
        check(state(run(path(-110,0,10,0)),"Passing nearby"),"Beyond the two-hour horizon");
        check(!first(run(path(-84,0,10,0))).has("end"),"No end beyond the horizon");
        check(first(run(path(-20,0,10,0,1,2,3,5))).getString("trend").equals("Strengthening"),"Growing signal");
        check(first(run(path(-20,0,10,0,5,5,4,3))).getString("trend").equals("Weakening"),"Weakening signal");
        JSONObject fade=run(path(-20,0,10,0,6,5,3,1));
        check(state(fade,"Possible dissipation")&&!first(fade).has("start"),"Rapid decay suppresses timing");
        f=path(-20,0,10,0,6,4,2,0);
        check(state(run(f),"Possible dissipation"),"Weaker then vanished");
        f=path(-20,0,10,0);f[3]=make(3,-34,14,2,6);
        check(state(run(f),"Possible turn")&&!first(run(f)).has("start"),"Sudden turn");
        f=path(-24,0,10,0);f[2]=make(2,-34,10,2,6,-34,-10,2,6);
        check(state(run(f),"Unresolved"),"Ambiguous merge");
        f=path(-24,0,10,0);f[2]=null;
        check(state(run(f),"Unresolved"),"Missing middle frame");
        f[3]=null;
        check(state(run(f),"Latest scan missing"),"Missing last frame");
        f=path(-24,0,10,0);f[1]=make(2,-44,0,2,6);
        check(state(run(f),"Unresolved"),"Repeated time");
        f[3]=make(3,0,0,2,80);
        check(state(run(f),"Broad rain area"),"Broad area");
        f=path(-24,0,10,0);f[3]=make(3,0,0,2,0);
        check(state(run(f),"No trackable echo"),"Isolated noise");
        f=path(-24,0,10,0);f[3]=make(3);
        check(state(run(f),"No trackable echo"),"Blank is not a dry report");
        System.out.println(tests+" motion checks passed.");
        if(args.length>0)System.out.println(app);
    }
}
