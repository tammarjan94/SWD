package pk.tmd.weather;

import android.app.*;
import android.app.job.*;
import android.appwidget.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.*;

final class Monitor {
    static final int JOB=5602;
    static final long MIN=60000L;
    static final String[] LABEL={"Rain","Lightning","Wind","Dust"};
    static SharedPreferences pref(Context c){return c.getSharedPreferences("monitor2",Context.MODE_PRIVATE);}
    static boolean permitted(Context c){
        return (Build.VERSION.SDK_INT<33||c.checkSelfPermission("android.permission.POST_NOTIFICATIONS")==PackageManager.PERMISSION_GRANTED)
                && c.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }
    static void channels(Context c){
        NotificationManager m=c.getSystemService(NotificationManager.class);
        for(int i=0;i<4;i++)m.createNotificationChannel(new NotificationChannel("tmd"+i,LABEL[i]+" updates",NotificationManager.IMPORTANCE_DEFAULT));
    }
    static boolean hasWidget(Context c,Class<?> target){
        return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,target)).length>0;
    }
    static int mask(Context c){return permitted(c)?pref(c).getInt("flags",0):0;}
    static void schedule(Context c){
        SharedPreferences p=pref(c);
        JobScheduler js=c.getSystemService(JobScheduler.class);
        boolean alerts=mask(c)!=0;
        boolean enabled=p.contains("key")&&(alerts||hasWidget(c,WeatherWidget.class)||hasWidget(c,StormWidget.class));
        if(!enabled){js.cancel(JOB);return;}
        long period=(alerts?15:30)*MIN;
        JobInfo old=js.getPendingJob(JOB);
        if(old!=null&&old.getIntervalMillis()==period)return;
        try{
            JobInfo job=new JobInfo.Builder(JOB,new ComponentName(c,WeatherJob.class)).setPersisted(true)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(period).build();
            js.schedule(job);
        }catch(RuntimeException ignored){}
    }
    static boolean scheduled(Context c){return c.getSystemService(JobScheduler.class).getPendingJob(JOB)!=null;}
    static void flags(Context c,int value){
        channels(c);pref(c).edit().putInt("flags",value&15).apply();
        for(int i=0;i<4;i++)if((value&(1<<i))==0)c.getSystemService(NotificationManager.class).cancel(400+i);
        schedule(c);
    }
    static void select(Context c,String s){
        try{
            JSONObject a=new JSONObject(s);double lat=a.getDouble("lat"),lon=a.getDouble("lon");
            if(!(Math.abs(lat)<=90&&Math.abs(lon)<=180))return;
            String key=Scan.key(lat,lon);
            SharedPreferences p=pref(c);SharedPreferences.Editor e=p.edit();
            if(!key.equals(p.getString("key",""))){
                int flags=p.getInt("flags",0);e.clear().putInt("flags",flags);
                for(int i=0;i<4;i++)c.getSystemService(NotificationManager.class).cancel(400+i);
            }
            e.putString("key",key).putString("loc",a.optString("name","Selected place"))
                .putString("lat",Scan.param(lat)).putString("lon",Scan.param(lon))
                .putString("zone",a.optString("tz","UTC")).apply();
            update(c);schedule(c);
        }catch(Exception ignored){}
    }
    static PendingIntent tap(Context c,boolean storm){
        Intent i=new Intent(c,Main.class).putExtra("page",storm?"storm":"now")
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c,storm?570:569,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static String clock(SharedPreferences p,long at){
        SimpleDateFormat d=new SimpleDateFormat("d MMM · h:mm a",Locale.US);
        d.setTimeZone(TimeZone.getTimeZone(p.getString("zone","UTC")));
        return d.format(new Date(at));
    }
    static void update(Context c){render(c,false);render(c,true);}
    static void render(Context c,boolean storm){
        Class<?> type=storm?StormWidget.class:WeatherWidget.class;
        if(!hasWidget(c,type))return;
        SharedPreferences p=pref(c);
        RemoteViews r=new RemoteViews(c.getPackageName(),storm?R.layout.storm:R.layout.weather);
        String place=p.getString("loc","Select location");
        r.setTextViewText(R.id.location,(storm?"SWD STORM  ·  ":"SWD  ·  ")+place);
        String prefix=storm?"s":"w";long at=p.getLong(prefix+"at",0);
        if(at>0){
            boolean fresh=Scan.recent(System.currentTimeMillis(),at,storm?65:100);
            r.setTextViewText(R.id.reading,fresh?p.getString(prefix+"value","Unavailable"):"Refresh needed");
            r.setTextViewText(R.id.details,fresh?p.getString(prefix+"detail",""):"Tap to check the latest data");
            r.setTextViewText(R.id.stamp,(fresh?"":"Last · ")+clock(p,at));
        }else if(p.contains("key")){
            r.setTextViewText(R.id.reading,"Waiting for data");
            r.setTextViewText(R.id.details,"Tap to refresh");
        }
        r.setOnClickPendingIntent(R.id.widget,tap(c,storm));
        AppWidgetManager.getInstance(c).updateAppWidget(new ComponentName(c,type),r);
    }
    static void alert(Context c,int kind,String message){
        SharedPreferences p=pref(c);
        if((mask(c)&1<<kind)==0)return;
        long now=System.currentTimeMillis(),last=p.getLong("alert"+kind,0);
        if(now>=last&&now-last<(kind==1?30:90)*MIN)return;
        try{
            NotificationManager m=c.getSystemService(NotificationManager.class);
            String channel="tmd"+kind;
            if(m.getNotificationChannel(channel)==null)channels(c);
            if(m.getNotificationChannel(channel).getImportance()==NotificationManager.IMPORTANCE_NONE)return;
            Notification n=new Notification.Builder(c,channel).setSmallIcon(R.drawable.notify)
              .setContentTitle(p.getString("loc","SWD")+" · "+LABEL[kind]).setContentText(message)
              .setStyle(new Notification.BigTextStyle().bigText(message)).setTimeoutAfter((kind==1?25:75)*MIN)
              .setAutoCancel(true).setContentIntent(tap(c,kind<=1)).build();
            m.notify(400+kind,n);p.edit().putLong("alert"+kind,now).apply();
        }catch(RuntimeException ignored){}
    }
    static boolean same(SharedPreferences p,String key){return key.equals(p.getString("key",""));}
    static long unit(JSONObject x){return x.optLong("time",0)*1000L;}
    static String value(double x,String suffix){return Double.isFinite(x)?Math.round(x)+suffix:"—";}
    static void conditions(Context c,String key,JSONObject wx,JSONObject air){
        SharedPreferences p=pref(c);
        if(!same(p,key)||wx==null)return;
        long at=unit(wx),now=System.currentTimeMillis();
        if(!Scan.recent(now,at,70)||at<p.getLong("wat",0))return;
        double temp=wx.optDouble("temperature_2m",Double.NaN),wind=wx.optDouble("wind_speed_10m",Double.NaN);
        double gust=wx.optDouble("wind_gusts_10m",Double.NaN),rh=wx.optDouble("relative_humidity_2m",Double.NaN);
        if(!Double.isFinite(temp))return;
        String summary=Scan.recent(now,p.getLong("forecastAt",0),90)?p.getString("headline",""):"";
        if(summary.isEmpty())summary="Humidity "+value(rh,"%")+" · Gusts "+value(gust," km/h");
        p.edit().putLong("wat",at).putString("wvalue",value(temp,"°C")+"  ·  "+value(wind," km/h"))
                .putString("wdetail",summary).apply();
        if(gust>=60||wind>=45)alert(c,2,"Model wind "+value(wind," km/h")+" · Gusts "+value(gust," km/h")+". Check local warnings.");
        if(air!=null&&Scan.recent(now,unit(air),100)&&air.optDouble("dust",Double.NaN)>=100&&gust>=45)
            alert(c,3,"Elevated modelled dust and strong gusts. Blowing dust is possible.");
        update(c);
    }
    static void observed(Context c,String key,JSONObject report){
        SharedPreferences p=pref(c);
        if(report==null||!same(p,key))return;
        long now=System.currentTimeMillis(),at=report.optLong("at",0);
        JSONObject l=report.optJSONObject("light");JSONArray a=report.optJSONArray("tracks");
        JSONObject first=a==null?null:a.optJSONObject(0);
        String info=report.optString("provider","Scan unavailable");
        boolean flash=l!=null&&l.has("km")&&Scan.recent(now,l.optLong("detected"),35);
        if(flash){
            info=l.optInt("km")<3?"Flash area within 3 km":"Flash area ~"+l.optInt("km")+" km "+l.optString("side");
            if(l.optInt("km")<=30&&Scan.recent(now,l.optLong("detected"),25))
                alert(c,1,info+" · "+clock(p,l.optLong("detected"))+". Satellite estimate, strike point unknown.");
        }
        if(Scan.recent(now,at,60)&&at>=p.getLong("sat",0)){
            if(first!=null){
                if(!flash)info=first.optInt("km")<3?"Echo within 3 km":"Echo ~"+first.optInt("km")+" km "+first.optString("side");
                long start=first.optLong("start",0);
                if("Over the area".equals(first.optString("state"))||start>=now&&start<=now+60*MIN)
                    alert(c,0,"Rain signal "+("Over the area".equals(first.optString("state"))?"projected over the area":"may arrive within an hour")+". Scan "+clock(p,at)+".");
            }
            p.edit().putLong("sat",at).putString("svalue",report.optString("state")).putString("sdetail",info).apply();
        }else if(flash)p.edit().putLong("sat",l.optLong("detected")).putString("svalue","Lightning detected").putString("sdetail",info).apply();
        update(c);
    }
    static void snapshot(Context c,String payload){
        try{
            JSONObject data=new JSONObject(payload);String key=Scan.key(data.getDouble("lat"),data.getDouble("lon"));
            SharedPreferences p=pref(c);if(!same(p,key))return;
            long stamp=data.optLong("forecastAt",0);
            if(Scan.recent(System.currentTimeMillis(),stamp,60)){
                p.edit().putLong("forecastAt",stamp).putString("headline",data.optString("headline"))
                    .putString("zone",data.optString("zone","UTC")).apply();
                if(data.optBoolean("dust"))alert(c,3,"TJ Rain 5.6 flags dry, gusty conditions in this three-hour window. Airborne dust is unconfirmed.");
                if(data.optBoolean("wind"))alert(c,2,"TJ Rain 5.6 signals gusts of 60 km/h or more in this three-hour window.");
                if(data.optBoolean("rain"))alert(c,0,"TJ Rain 5.6 favours rain in this three-hour window. Timing can change.");
            }
            conditions(c,key,data.optJSONObject("wx"),data.optJSONObject("air"));
            observed(c,key,data.optJSONObject("scan"));
        }catch(Exception ignored){}
    }
}
