package pk.tmd.weather;
import java.util.*;
import org.json.*;

/** Independent short-range motion estimator. North and east are positive, distances in km.
 * The input is a sequence of decoded precipitation masks, never forecast output. */
final class Motion {
    static final int N=161, MID=N/2, RES=2;
    static final long MIN=60000L;
    static final double MAX_SPEED=125;
    static final class Frame {
        final long time;
        final int[] weight;
        final List<Cell> cells;
        Frame(long t,int[] grid) {
            if(grid==null||grid.length!=N*N)throw new IllegalArgumentException();
            time=t;weight=grid;cells=components(grid);
        }
    }
    static double east(int p){return (p%N-MID)*RES;}
    static double north(int p){return (MID-p/N)*RES;}
    static double norm(double x,double y){return Math.hypot(x,y);}
    static int rounded(double x){return (int)Math.round(x);}
    static final class Cell {
        double x,y,near=Double.POSITIVE_INFINITY,signal;
        boolean cropped;
        int floor;
        int[] pixels;
        Cell(int[] grid,int[] ids,int len,int minimum) {
            floor=minimum;
            pixels=Arrays.copyOf(ids,len);
            for(int p:pixels){
                double a=east(p),b=north(p),w=grid[p];
                x+=w*a; y+=w*b; signal+=w;
                near=Math.min(near,norm(a,b));
                if(Math.abs(a)>=158||Math.abs(b)>=158)cropped=true;
            }
            x/=signal;y/=signal;
        }
        double dist(Cell c){return norm(x-c.x,y-c.y);}
    }
    static List<Cell> components(int[] grid){
        // Preserve the full mask. Resolve enclosed cores in very broad fields
        // by progressively lifting the minimum signal in that parent only.
        List<Cell> out=new ArrayList<>();
        int[] active=grid.clone();
        for(int level=1;level<=8;level++){
            int[] next=new int[N*N];boolean more=false;
            for(Cell c:pieces(active,level)){
                if(level==1||c.pixels.length<=700&&!c.cropped)out.add(c);
                if(c.pixels.length>700||c.cropped){
                    for(int p:c.pixels)if(grid[p]>level){next[p]=grid[p];more=true;}
                }
            }
            if(!more)break;
            active=next;
        }
        out.sort((a,b)->Double.compare(a.near,b.near));
        return out;
    }
    static List<Cell> pieces(int[] grid,int minimum){
        boolean[] seen=new boolean[N*N];int[] ids=new int[N*N];
        List<Cell> out=new ArrayList<>();
        for(int p=0;p<grid.length;p++){
            if(grid[p]<=0||seen[p])continue;
            int size=1;ids[0]=p;seen[p]=true;
            for(int i=0;i<size;i++){
                int a=ids[i],x=a%N,y=a/N;
                for(int v=Math.max(0,y-1);v<=Math.min(y+1,N-1);v++)
                 for(int u=Math.max(0,x-1);u<=Math.min(x+1,N-1);u++){
                    int k=v*N+u;
                    if(!seen[k]&&grid[k]>0){ids[size++]=k;seen[k]=true;}
                 }
            }
            if(size>=4)out.add(new Cell(grid,ids,size,minimum));
        }
        out.sort((a,b)->Double.compare(a.near,b.near));
        return out;
    }
    // Reject ambiguous matches and likely splits/mergers, even if one candidate looks close.
    static Cell match(Cell c,List<Cell> cells,double hours){
        double cost=1e6,second=1e6;Cell winner=null;
        for(Cell other:cells){
            if(other.floor!=c.floor)continue;
            double d=c.dist(other),r=(double)c.pixels.length/other.pixels.length;
            if(r>4.5||r<1/4.5||d>MAX_SPEED*hours+1)continue;
            double score=d+7*Math.abs(Math.log(r));
            if(score<cost){second=cost;cost=score;winner=other;}
            else if(score<second)second=score;
        }
        return second<cost+Math.max(3,cost*.25)?null:winner;
    }
    static String direction(double dx,double dy){
        return new String[]{"N","NE","E","SE","S","SW","W","NW"}[(int)Math.round(Math.atan2(dx,dy)*4/Math.PI+8)%8];
    }
    static JSONObject point(Cell c,long at)throws JSONException{
        return new JSONObject().put("x",rounded(c.x)).put("y",rounded(c.y)).put("at",at).put("area",4*c.pixels.length);
    }
    static JSONObject track(Frame[] fs,int last,Cell c,long now)throws JSONException{
        Frame newest=fs[last];
        JSONObject o=point(c,newest.time).put("km",rounded(c.near)).put("side",direction(c.x,c.y))
                .put("state","Unresolved").put("trend","Unknown").put("confidence","Low")
                .put("why","Motion needs three matching scans.").put("bypass","Unknown");
        o.put("floor",c.floor);
        if(c.cropped||c.pixels.length>2600){
            o.put("state","Broad rain area").put("why","The footprint is too broad or clipped for a reliable centre.");
            return o;
        }
        if(last<2||fs[last-1]==null||fs[last-2]==null)return o;
        Frame middle=fs[last-1],first=fs[last-2];
        double ab=(middle.time-first.time)/3600000.,bc=(newest.time-middle.time)/3600000.;
        if(ab<.1||bc<.1||ab>.35||bc>.35||Math.abs(ab-bc)>.04)return o;
        Cell b=match(c,middle.cells,bc);
        if(b==null){
            if(c.near<100 && middle.cells.stream().noneMatch(z->z.dist(c)<35))
                o.put("trend","Newly visible").put("why","A new echo appeared. Growth or a gap in coverage could explain it.");
            return o;
        }
        if(match(b,newest.cells,bc)!=c)return o;
        Cell a=match(b,first.cells,ab);
        if(a==null||match(a,middle.cells,ab)!=b||a.cropped||b.cropped)return o;
        // A gap or ambiguity terminates the observed trail. Fit only the two recent intervals.
        List<JSONObject> back=new ArrayList<>();
        Cell follow=a;
        for(int j=last-3;j>=0&&fs[j]!=null;j--){
            double dt=(fs[j+1].time-fs[j].time)/3600000.;
            if(Math.abs(dt-ab)>.04)break;
            Cell older=match(follow,fs[j].cells,dt);
            if(older==null||older.cropped||match(older,fs[j+1].cells,dt)!=follow)break;
            back.add(point(older,fs[j].time));follow=older;
        }
        Collections.reverse(back);
        o.put("path",new JSONArray(back).put(point(a,first.time)).put(point(b,middle.time)).put(point(c,newest.time)));
        String trend="Variable";
        if(c.signal>a.signal*1.40&&c.signal>b.signal*1.06&&b.signal>a.signal*1.06)trend="Strengthening";
        else if(c.signal<a.signal*.67&&c.signal<b.signal*.94&&b.signal<a.signal*.94)trend="Weakening";
        else if(c.signal/a.signal>=.77&&c.signal/a.signal<=1.3)trend="Steady";
        if(c.signal<a.signal*.36&&c.signal<b.signal&&b.signal<a.signal)trend="Fading";
        o.put("trend",trend);
        double ax=(b.x-a.x)/ab,ay=(b.y-a.y)/ab,bx=(c.x-b.x)/bc,by=(c.y-b.y)/bc;
        double vx=(c.x-a.x)/(ab+bc),vy=(c.y-a.y)/(ab+bc);
        double sp=norm(vx,vy),sa=norm(ax,ay),sb=norm(bx,by),err=norm(ax-bx,ay-by);
        if(Math.max(sa,sb)<11||sp<7 && err<20){
            return o.put("state","Slow movement").put("why","Motion is small relative to the grid. Timing is uncertain.");
        }
        if(sp>MAX_SPEED||Math.min(sa,sb)<5||err>Math.max(19,.82*sp)||ax*bx+ay*by<.66*sa*sb){
            boolean bend=(a.near-b.near>=4&&c.near>b.near+2);
            return o.put("state",bend?"Possible turn":"Unstable track").put("bypass",bend?"Possible":"Unknown")
                    .put("why","The two motion estimates disagree. No arrival time is shown.");
        }
        int[] ids=c.pixels.clone();Arrays.sort(ids);
        JSONArray spansByRow=new JSONArray();
        for(int j=0;j<ids.length;){
            int p=ids[j++],end=p;
            while(j<ids.length&&ids[j]==end+1&&ids[j]/N==p/N)end=ids[j++];
            spansByRow.put(p).put(end-p+1);
        }
        o.put("runs",spansByRow).put("error",err);
        o.put("speed",rounded(sp)).put("heading",direction(vx,vy)).put("vx",vx).put("vy",vy);
        double age=Math.max(0,now-newest.time)/3600000.;
        if(age>1)return o.put("state","Old scan").put("why","The latest precipitation frame is too old.");
        double ux=vx/sp,uy=vy/sp;
        double entry=1e6,exit=-1e6,closest=1e6,tmin=0;
        List<double[]> spans=new ArrayList<>();
        // Translate each occupied pixel along the fitted vector. Do not use a circular proxy
        // for long rain bands. Separate gaps between spells at the target.
        for(int k:c.pixels){
            double x=east(k),y=north(k),along=-x*ux-y*uy,cross=Math.abs(x*uy-y*ux);
            double t=Math.max(age,Math.min(age+2,along/sp)),dist=norm(x+vx*t,y+vy*t);
            if(dist<closest){closest=dist;tmin=t;}
            if(cross>4)continue;
            double width=Math.sqrt(16-cross*cross);
            if((along+width)/sp>=age)spans.add(new double[]{(along-width)/sp,(along+width)/sp});
        }
        spans.sort((m,n)->Double.compare(m[0],n[0]));
        for(double[] z:spans){
            if(exit>=age&&z[0]>exit+.1)break;
            entry=Math.min(entry,z[0]);exit=Math.max(exit,z[1]);
        }
        boolean stable=err<Math.max(9,.36*sp)&&age<=.53&&c.signal/a.signal>.6&&c.signal/a.signal<1.7;
        double uncertainty=4+Math.max(4,err*.6)*tmin;
        o.put("closest",rounded(closest)).put("confidence",stable?"Moderate":"Low");
        if("Fading".equals(trend))return o.put("state","Possible dissipation").put("why","The rain footprint is shrinking rapidly. Extrapolation is unreliable.");
        if(entry<=age+2&&exit>=age){
            boolean here=entry<=age;
            o.put("state",here?"Over the area":"Approaching").put("bypass",stable?"Lower":"Possible");
            if(age>.8||err*Math.max(age,entry)>32||("Weakening".equals(trend)&&entry>age+1)){
                return o.put("why","The projected path crosses the area, but the timing is too uncertain.");
            }
            double margin=Math.min(35,Math.max(8,5+60*(2+Math.max(3,err*.48)*Math.max(age,entry))/sp));
            long horizon=now+120*MIN;
            o.put("margin",rounded(margin)).put("until",horizon);
            if(!here)o.put("start",newest.time+Math.round(entry*3600000.));
            if(exit<=age+2)o.put("end",newest.time+Math.round(exit*3600000.));
            return o.put("why","Three scans show a path within 4 km of the location. Timing assumes the footprint keeps moving at the same speed.");
        }
        boolean away=tmin<=age+.01;
        boolean pass=!away&&tmin<age+1.99&&closest>uncertainty;
        if(away)return o.put("state","Moving away").put("bypass","Possible").put("why","The projected distance increases from here.");
        if(pass)return o.put("state","Likely bypass").put("bypass","Higher").put("why","The projected rain footprint stays to one side of the selected location.");
        return o.put("state","Passing nearby").put("bypass","Possible").put("why","The projected edge may miss, or timing extends beyond two hours.");
    }
    // Exactly two 4-bit bins per byte, high nibble first. No fabricated images for gaps.
    static String pack(int[] a){
        byte[] b=new byte[(a.length+1)/2];
        for(int i=0;i<a.length;i++)b[i/2]|=(byte)((a[i]&15)<<(i%2==0?4:0));
        return Base64.getEncoder().encodeToString(b);
    }
    static JSONObject evaluate(Frame[] frames,long now)throws JSONException{
        int last=frames.length-1,seen=0;
        JSONArray stamps=new JSONArray(),tracks=new JSONArray();
        JSONObject result=new JSONObject().put("tracks",tracks).put("times",stamps);
        JSONArray history=new JSONArray();
        result.put("history",history);
        for(int j=0;j<frames.length;j++){
            Frame f=frames[j];if(f==null)continue;
            seen++;stamps.put(f.time);
            history.put(new JSONObject().put("slot",j).put("at",f.time).put("data",pack(f.weight)));
        }
        result.put("frames",seen);
        if(last<0||frames[last]==null)return result.put("state","Latest scan missing");
        Frame f=frames[last];
        result.put("at",f.time);
        if(now-f.time>60*MIN||f.time>now+2*MIN)return result.put("state","Scan too old");
        List<JSONObject> ordered=new ArrayList<>();
        for(Cell c:f.cells){
            if(c.near>145||ordered.size()>=48)break;
            ordered.add(track(frames,last,c,now));
        }
        ordered.sort((a,b)->Double.compare(priority(a),priority(b)));
        for(int i=0;i<Math.min(9,ordered.size());i++)tracks.put(ordered.get(i));
        if(!ordered.isEmpty())return result.put("state",ordered.get(0).getString("state"));
        boolean faded=false;
        if(last>=3&&seen>=4&&frames[last-1]!=null)for(Cell c:frames[last-1].cells){
            if(c.near>95||c.cropped)continue;
            JSONObject previous=track(frames,last-1,c,frames[last-1].time);
            if("Fading".equals(previous.optString("trend"))||"Weakening".equals(previous.optString("trend")))faded=true;
        }
        return result.put("state",faded?"Possible dissipation":"No trackable echo");
    }
    static double priority(JSONObject x){
        String a=x.optString("state");
        return ("Over the area".equals(a)?-500:"Approaching".equals(a)?-300:x.has("speed")&&!"Fading".equals(x.optString("trend"))?-146:0)+x.optInt("km",200);
    }
}
