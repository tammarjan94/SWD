package pk.tmd.weather;

import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.ResultReceiver;

/** The existing launcher can load the full regional archive independently of WebView. */
public final class Main extends Regional {
    private static final int WEATHER = 508;
    private boolean opening;
    private SharedPreferences options(){return getSharedPreferences("regional",0);}

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        if(state==null)route(getIntent(),true);
    }
    @Override protected void onNewIntent(Intent i){
        super.onNewIntent(i);
        setIntent(i);
        route(i,false);
    }
    private void route(Intent i,boolean startup){
        String page=i.getStringExtra("page");
        if("storm".equals(page)||"now".equals(page)||"points".equals(page)){
            startForecast(page);
        }else if(startup){
            // A failed attempt must not trigger another automatic launch.
            if(options().getBoolean("pendingWeather",false))recover();
            else startForecast(options().getBoolean("weatherFirst",false)?"now":"points");
        }
    }
    void startForecast(String page){
        if(opening||!active())return;
        opening=true;
        base.setVisibility(android.view.View.INVISIBLE);
        options().edit().putBoolean("pendingWeather",true).commit();
        ResultReceiver ready=new ResultReceiver(new Handler(Looper.getMainLooper())){
            @Override protected void onReceiveResult(int code,Bundle data){
                if(opening && code==RESULT_OK)options().edit().remove("pendingWeather").apply();
            }
        };
        try{
            startActivityForResult(new Intent(this,Forecast.class)
                    .putExtra("page",page).putExtra("ready",ready),WEATHER);
        }catch(RuntimeException e){recover();}
    }
    private void recover(){
        opening=false;
        base.setVisibility(android.view.View.VISIBLE);
        options().edit().remove("pendingWeather").putBoolean("weatherFirst",false).apply();
        if(active())dialog("Weather could not open",
                "Check Android System WebView for updates and try again. Your regional forecasts and historical comparisons are available offline.");
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request!=WEATHER)return;
        opening=false;
        base.setVisibility(android.view.View.VISIBLE);
        if(result!=RESULT_OK)recover();
        else {options().edit().remove("pendingWeather").apply();finish();}
    }
}
