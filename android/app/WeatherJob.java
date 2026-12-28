package pk.tmd.weather;
import android.app.job.*;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import org.json.JSONObject;
import java.util.concurrent.*;

/** Best-effort updates, without a foreground service or background location access. */
public final class WeatherJob extends JobService {
    private final Handler ui=new Handler(Looper.getMainLooper());
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private Future<?> task;
    private int serial;
    @Override public boolean onStartJob(JobParameters args){
        final SharedPreferences p=Monitor.pref(this);
        final String key=p.getString("key",null);
        if(key==null)return false;
        final int n=++serial,flags=Monitor.mask(this);
        final double lat=Double.parseDouble(p.getString("lat","0")),lon=Double.parseDouble(p.getString("lon","0"));
        final boolean storm=Monitor.hasWidget(this,StormWidget.class)||(flags&3)!=0;
        final boolean weather=Monitor.hasWidget(this,WeatherWidget.class)||(flags&12)!=0;
        if(!storm&&!weather)return false;
        task=worker.submit(()->{
            String loc="?latitude="+Scan.param(lat)+"&longitude="+Scan.param(lon)+"&timeformat=unixtime";
            Future<JSONObject> wx=weather?Scan.pool.submit(()->new JSONObject(Scan.text(Network.endpoint("wx")+loc+
                "&current=temperature_2m,wind_speed_10m,wind_gusts_10m,relative_humidity_2m&wind_speed_unit=kmh")).getJSONObject("current")):null;
            Future<JSONObject> air=(flags&8)!=0?Scan.pool.submit(()->new JSONObject(Scan.text(Network.endpoint("air")+loc+"&current=dust")).getJSONObject("current")):null;
            JSONObject sc=null;
            if(storm)try{sc=new JSONObject(Scan.report(lat,lon));}catch(Exception ignored){}
            long limit=System.nanoTime()+TimeUnit.SECONDS.toNanos(25);
            final JSONObject s=sc,w=Scan.receive(wx,limit),a=Scan.receive(air,limit);
            ui.post(()->{
                if(n!=serial)return;
                try{
                    if(Monitor.same(p,key)){
                        Monitor.conditions(this,key,w,a);
                        Monitor.observed(this,key,s);
                        Monitor.update(this);
                    }
                }finally{jobFinished(args,false);}
            });
        });
        return true;
    }
    @Override public boolean onStopJob(JobParameters args){
        serial++;if(task!=null)task.cancel(true);return false;
    }
    @Override public void onDestroy(){serial++;worker.shutdownNow();super.onDestroy();}
}
