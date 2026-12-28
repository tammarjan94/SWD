package pk.tmd.weather;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.SystemClock;
import android.webkit.*;
import java.io.IOException;
import org.json.JSONObject;

public final class Forecast extends Activity {
    private WebView view;
    private boolean inRegional, retired;
    private void openRegional(){
        if(isFinishing()||isDestroyed()||inRegional)return;
        inRegional=true;
        startActivityForResult(new Intent(this,Regional.class),407);
    }
    private void offline(){
        retired=true;
        if(earth!=null)earth.dispose();
        if(view!=null){
            if(earth!=null)earth.removeView(view);
            view.destroy();
            view=null;
        }
        setResult(RESULT_CANCELED);
        if(!inRegional)finish();
    }
    private final Climate climate=new Climate(this);
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==406)climate.save(result,data);
        if(request==407){
            inRegional=false;
            if(retired){finish();return;}
            if(result==RESULT_OK&&view!=null)view.evaluateJavascript("window.tmdPointTools && window.tmdPointTools()",null);
        }
    }
    private EarthHost earth;
    private final Handler timer=new Handler(android.os.Looper.getMainLooper());
    private int pending, pendingFlags;
    private volatile String launchPage="";
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        launchPage="storm".equals(intent.getStringExtra("page"))?"storm":"now";
        if(view!=null)view.evaluateJavascript("window.tmdOpen && window.tmdOpen()",null);
    }
    private void notifyPage(){if(view!=null)view.evaluateJavascript("window.tmdAlerts && window.tmdAlerts()",null);}
    private LocationManager manager;
    private final Runnable timeout=()->finishLocation(null,"No recent location fix. Try outside or search for a place.");
    private final LocationListener listener=new LocationListener(){
        public void onLocationChanged(Location p){if(pending>0 && recent(p)) finishLocation(p,null);}
        public void onProviderDisabled(String provider){}
        public void onProviderEnabled(String provider){}
        public void onStatusChanged(String p,int s,Bundle b){}
    };
    public void onCreate(Bundle saved){
        super.onCreate(saved);
        String entry=getIntent().getStringExtra("page");
        launchPage="storm".equals(entry)?"storm":"points".equals(entry)?"points":"now";
        setResult(RESULT_OK);
        try { view=new WebView(this); }
        catch(RuntimeException e){offline();return;}
        earth=new EarthHost(this,view);
        earth.setBackgroundColor(0xff081723);
        setContentView(earth);
        WebSettings s=view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        view.setWebViewClient(new WebViewClient(){
            @SuppressWarnings("deprecation") // API 26–32 support
            @Override public void onPageFinished(WebView v,String url){
                if(!retired && "https://tmd.invalid/index.html".equals(url)){
                    android.os.ResultReceiver ready=getIntent().getParcelableExtra("ready");
                    if(ready!=null)ready.send(RESULT_OK,null);
                }
            }
            @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail d) {
                if(view==v)offline();
                return true;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri uri=r.getUrl();
                if(!"https".equals(uri.getScheme()) || !"tmd.invalid".equals(uri.getAuthority()) || !"GET".equals(r.getMethod())) return Network.failure();
                String path=uri.getPath();
                if(path==null) return Network.failure();
                if(path.matches("/net/[a-z]+") && !r.isForMainFrame()) return Network.load(uri);
                if(!path.matches("/[a-z]+[.](html|css|js|json|svg|png)")) return Network.failure();
                try{
                    String type=path.endsWith(".png")?"image/png":path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":path.endsWith(".json")?"application/json":path.endsWith(".svg")?"image/svg+xml":"text/html";
                    return Network.reply(200,type,getAssets().open(path.substring(1)));
                } catch (IOException e) {return Network.failure();}
            }
        });
        view.addJavascriptInterface(new Device(),"Device");
        view.loadUrl("https://tmd.invalid/index.html");
    }
    public final class Device {
        @JavascriptInterface public void shareLink(){
            runOnUiThread(()->{
                Uri link=Uri.parse("https://wa.me/?text="+Uri.encode(Climate.SITE));
                try {startActivity(new Intent(Intent.ACTION_VIEW,link));}
                catch(android.content.ActivityNotFoundException ex){climate.note("No sharing app or browser is available.");}
            });
        }
        @JavascriptInterface public void regional(){runOnUiThread(()->openRegional());}
        @JavascriptInterface public void exportSeason(String png,boolean pdf,String name){runOnUiThread(()->climate.export(png,pdf,name));}
        @JavascriptInterface public void copySeason(String text){
            if(text!=null && text.length()<12000)runOnUiThread(()->{
                android.content.ClipboardManager clip=(android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE);
                clip.setPrimaryClip(android.content.ClipData.newPlainText("SWD Seasonal Forecast",text));
                climate.note("Outlook copied.");
            });
        }
        @JavascriptInterface public String page(){String v=launchPage;launchPage="";return v;}
        @JavascriptInterface public void select(String json){
            if(json!=null&&json.length()<2000)runOnUiThread(()->Monitor.select(Forecast.this,json));
        }
        @JavascriptInterface public void snapshot(String json){
            if(json!=null&&json.length()<32000)runOnUiThread(()->Monitor.snapshot(Forecast.this,json));
        }
        @JavascriptInterface public int status(){
            return Monitor.mask(Forecast.this)|(Monitor.permitted(Forecast.this)?16:0)|(Monitor.scheduled(Forecast.this)?32:0);
        }
        @JavascriptInterface public void alerts(int bits){
            runOnUiThread(()->{
                if(isDestroyed()||isFinishing())return;
                int mask=bits&15;
                if(mask!=0&&android.os.Build.VERSION.SDK_INT>=33&&!allowed("android.permission.POST_NOTIFICATIONS")){
                    pendingFlags=mask;requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},28);return;
                }
                Monitor.flags(Forecast.this,mask);notifyPage();
            });
        }
        @JavascriptInterface public void settings(){
            runOnUiThread(()->{
                try{startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                     .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName()));}catch(Exception ignored){}
            });
        }
        @JavascriptInterface public boolean pin(boolean storm){
            try{
                android.appwidget.AppWidgetManager w=android.appwidget.AppWidgetManager.getInstance(Forecast.this);
                return w.isRequestPinAppWidgetSupported()&&w.requestPinAppWidget(new android.content.ComponentName(Forecast.this,storm?StormWidget.class:WeatherWidget.class),null,null);
            }catch(Exception ignored){return false;}
        }
        @JavascriptInterface public boolean systemLight(){
            int state=getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
            return state==android.content.res.Configuration.UI_MODE_NIGHT_NO;
        }
        @SuppressWarnings("deprecation")
        @JavascriptInterface public void theme(boolean light){
            runOnUiThread(()->{
                if(isDestroyed()||isFinishing())return;
                if(android.os.Build.VERSION.SDK_INT>=30){
                    android.view.WindowInsetsController bars=getWindow().getInsetsController();
                    int mode=android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                           | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    if(bars!=null)bars.setSystemBarsAppearance(light?mode:0,mode);
                }else{
                    int mode=light?android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR:0;
                    getWindow().getDecorView().setSystemUiVisibility(mode);
                }
                getWindow().setStatusBarColor(light?0xfff4f8fb:0xff0d2334);
                getWindow().setNavigationBarColor(light?0xfff4f8fb:0xff0b1e2b);
                earth.setBackgroundColor(light?0xfff2f6f9:0xff081723);
            });
        }
        @JavascriptInterface public void locate(int ticket){
            runOnUiThread(()->{
                if(ticket<=0||isFinishing()||isDestroyed())return;
                clearLocation(); pending=ticket;
                if(!allowed(Manifest.permission.ACCESS_COARSE_LOCATION) && !allowed(Manifest.permission.ACCESS_FINE_LOCATION))
                    requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION,Manifest.permission.ACCESS_FINE_LOCATION},27);
                else seek();
            });
        }
        @JavascriptInterface public void cancel(){
            runOnUiThread(()->clearLocation());
        }
        @JavascriptInterface public void advisory(String agency){
            final String target="pmd".equals(agency)?"https://weather.gov.pk/":
                "imd".equals(agency)?"https://rsmcnewdelhi.imd.gov.in/":
                "jtwc".equals(agency)?"https://www.metoc.navy.mil/jtwc/jtwc.html":null;
            if(target==null)return;
            runOnUiThread(()->{
                if(isFinishing()||isDestroyed())return;
                try{ startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(target))); }
                catch(RuntimeException ex){ android.widget.Toast.makeText(Forecast.this,"No browser available",android.widget.Toast.LENGTH_SHORT).show(); }
            });
        }
        @JavascriptInterface public void earthFrame(int id,double viewport,double x,double y,double w,double h,boolean cover){
            runOnUiThread(()->earth.frame(id,viewport,x,y,w,h,cover));
        }
        @JavascriptInterface public void earthMap(int id,String path,boolean reload){
            runOnUiThread(()->earth.show(id,path,reload));
        }
        @JavascriptInterface public void earthClose(int id){runOnUiThread(()->earth.close(id));}
        @JavascriptInterface public void earthBrowser(String path){runOnUiThread(()->earth.external(path));}
        @JavascriptInterface public void lightning(double lat,double lon){
            if(!(Math.abs(lat)<=90&&Math.abs(lon)<=180))return;
            runOnUiThread(()->{
                if(isDestroyed()||isFinishing())return;
                startActivity(new Intent(Forecast.this,Lightning.class).putExtra("lat",lat).putExtra("lon",lon));
            });
        }
    }
    private boolean allowed(String perm){return checkSelfPermission(perm)==PackageManager.PERMISSION_GRANTED;}
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] grants){
        super.onRequestPermissionsResult(code,names,grants);
        if(code==27&&pending!=0)seek();
        if(code==28){Monitor.flags(this,Monitor.permitted(this)?pendingFlags:0);pendingFlags=0;notifyPage();}
    }
    private boolean recent(Location p){
        if(p==null) return false;
        long age=SystemClock.elapsedRealtimeNanos()-p.getElapsedRealtimeNanos();
        return age>=0 && age<120000000000L && p.hasAccuracy() && p.getAccuracy()<=15000;
    }
    private void seek(){
        if(!allowed(Manifest.permission.ACCESS_FINE_LOCATION)&&!allowed(Manifest.permission.ACCESS_COARSE_LOCATION)){
            finishLocation(null,"Location permission is off. You can still search.");return;
        }
        manager=(LocationManager)getSystemService(LOCATION_SERVICE);
        int available=0;
        Location best=null;
        for(String provider:new String[]{"network","fused","gps"}){
            try{
                if(!manager.isProviderEnabled(provider))continue;
                Location p=manager.getLastKnownLocation(provider);
                if(recent(p)&&(best==null||p.getAccuracy()<best.getAccuracy()))best=p;
                manager.requestLocationUpdates(provider,1000,0,listener); available++;
            }catch(SecurityException|IllegalArgumentException ignored){}
        }
        if(best!=null)finishLocation(best,null);
        else if(available==0)finishLocation(null,"Turn on device location or search by name.");
        else timer.postDelayed(timeout,24000);
    }
    private void finishLocation(Location p,String problem){
        int ticket=pending;clearLocation();
        if(ticket==0||isFinishing()||isDestroyed())return;
        String data=p==null?"null":"["+p.getLatitude()+","+p.getLongitude()+","+Math.round(p.getAccuracy())+"]";
        if(view!=null)view.evaluateJavascript("window.gpsReply("+ticket+","+data+","+JSONObject.quote(problem==null?"":problem)+")",null);
    }
    private void clearLocation(){
        timer.removeCallbacks(timeout);
        pending=0;
        if(manager!=null)try{manager.removeUpdates(listener);}catch(Exception ignored){}
    }
    @Override protected void onStop(){
        if(pending>0)finishLocation(null,"Location request paused. Try again.");
        super.onStop();
    }
    @Override public void onBackPressed(){
        if(view==null){finish();return;}
        view.evaluateJavascript("!!(window.goBack && window.goBack())",answer->{if(!"true".equals(answer))finish();});
    }
    @Override protected void onResume(){super.onResume();if(view!=null){view.onResume();earth.resume();notifyPage();}}
    @Override protected void onPause(){if(view!=null){earth.pause();view.onPause();}super.onPause();}
    @Override protected void onDestroy(){clearLocation();if(earth!=null)earth.dispose();if(view!=null){if(earth!=null)earth.removeView(view);view.removeJavascriptInterface("Device");view.destroy();}super.onDestroy();}
}
