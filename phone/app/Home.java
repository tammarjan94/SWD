package pk.swd.weather;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.net.*;
import android.os.*;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.JSONObject;

public final class Home extends Activity {
    static final String TAG="SWDWeather", CHANNEL="swd.weather", PATH="/SWD/";
    static final int GPS=71, ALERTS=72, EXPORT=73;
    static final ExecutorService UPDATES=Executors.newSingleThreadExecutor();
    static final Handler UI=new Handler(Looper.getMainLooper());
    static final Set<String> EXTERNAL=new HashSet<>(Arrays.asList("wa.me","earth.nullschool.net","map.blitzortung.org",
        "open-meteo.com","weather.gov.pk","rsmcnewdelhi.imd.gov.in","www.metoc.navy.mil"));
    WebView web;
    SharedPreferences prefs;
    File base,pending,prior;
    volatile File active;
    String seed,mode="checking";
    WebMessagePort port;
    boolean foreground,checking,connected,trial,started,dead;
    long lastAttempt;
    byte[] export;
    GeolocationPermissions.Callback geo;
    String geoOrigin;
    final Handler clock=new Handler(Looper.getMainLooper());
    final Runnable periodic=new Runnable(){public void run(){
        if(!dead&&foreground){check(false);clock.postDelayed(this,15*60*1000L);}
    }};
    final ConnectivityManager.NetworkCallback connectivity=new ConnectivityManager.NetworkCallback(){
        @Override public void onAvailable(Network n){UI.post(()->{
            if(!dead&&foreground&&("offline".equals(mode)||SystemClock.elapsedRealtime()-lastAttempt>60000))check(false);
        });}
    };
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        prefs=getSharedPreferences("releases",MODE_PRIVATE);
        base=new File(getNoBackupFilesDir(),"swd");
        base.mkdirs();
        try{seed=new JSONObject(WebRelease.text(getAssets().open("release.json"),4096)).getString("sha256");}
        catch(Exception e){throw new IllegalStateException("Missing packaged release",e);}
        if(!seed.equals(prefs.getString("seed","")))prefs.edit().clear().putString("seed",seed).apply();
        String id=prefs.getString("active","");
        if(WebRelease.id(id)&&WebRelease.valid(new File(base,id)))active=new File(base,id);
        final File keep=active;
        UPDATES.execute(()->{
            File[] children=base.listFiles();
            if(children!=null)for(File f:children)if(!f.equals(keep))WebRelease.remove(f);
        });
        NotificationManager mgr=getSystemService(NotificationManager.class);
        mgr.createNotificationChannel(new NotificationChannel(CHANNEL,"SWD weather alerts",NotificationManager.IMPORTANCE_DEFAULT));
        web=new WebView(this);
        web.setBackgroundColor(0xfff4f8fb);
        WebSettings cfg=web.getSettings();
        cfg.setJavaScriptEnabled(true);cfg.setDomStorageEnabled(true);cfg.setGeolocationEnabled(true);
        cfg.setAllowFileAccess(false);cfg.setAllowContentAccess(false);
        cfg.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        cfg.setJavaScriptCanOpenWindowsAutomatically(false);
        cfg.setSupportMultipleWindows(false);
        cfg.setSafeBrowsingEnabled(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        cfg.setUserAgentString(cfg.getUserAgentString()+" SWDAndroid/3.0");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        setContentView(web);
        web.loadUrl(WebRelease.ROOT);
        getSystemService(ConnectivityManager.class).registerDefaultNetworkCallback(connectivity);
        Log.i(TAG,"Opening "+current().substring(0,12));
    }
    String current(){return active==null?seed:active.getName();}
    static boolean local(Uri u){
        return u!=null&&"https".equals(u.getScheme())&&"tammarjan94.github.io".equals(u.getEncodedAuthority())&&
            u.getEncodedPath()!=null&&u.getEncodedPath().startsWith(PATH);
    }
    boolean top(String url){return url!=null&&local(Uri.parse(url))&&PATH.equals(Uri.parse(url).getEncodedPath());}
    void toast(String s){if(!dead)Toast.makeText(this,s,Toast.LENGTH_SHORT).show();}
    void open(Uri uri){
        if(!"https".equals(uri.getScheme())||!EXTERNAL.contains(uri.getEncodedAuthority()))return;
        try{startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE));}
        catch(ActivityNotFoundException e){toast("No app can open this link.");}
    }
    static String mime(String name){
        switch(name.substring(name.lastIndexOf('.')+1)){
            case "js": return "application/javascript";
            case "html": return "text/html";
            case "css": return "text/css";
            case "json": return "application/json";
            case "png": return "image/png";
            case "svg": return "image/svg+xml";
            case "csv": return "text/csv";
            case "pdf": return "application/pdf";
            default:return "text/plain";
        }
    }
    static WebResourceResponse missing(){return new WebResourceResponse("text/plain","UTF-8",404,"Missing",
        Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
    final class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
            if(req.isForMainFrame()&&top(req.getUrl().toString()))return false;
            if(req.isForMainFrame()&&req.hasGesture())open(req.getUrl());
            return true;
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
            Uri u=req.getUrl();
            if(!local(u))return req.isForMainFrame()?missing():null;
            String name=u.getEncodedPath().substring(PATH.length());
            if(name.isEmpty())name="index.html";
            if(!"GET".equals(req.getMethod()))return missing();
            // Public data stays live. No navigation or scripts are served by the bulletin.
            if(!req.isForMainFrame()&&(name.equals("bulletin.json")||name.equals("bulletin-status.json")||
                name.matches("data/[A-Za-z0-9_.-]+\\.(nc|txt|json)")))return null;
            if(!WebRelease.name(name))return missing();
            File folder=active;
            try{
                InputStream data=folder==null?getAssets().open("site/"+name):new FileInputStream(new File(folder,name));
                Map<String,String> headers=new HashMap<>();
                headers.put("Cache-Control","no-store");headers.put("X-Content-Type-Options","nosniff");
                if(name.equals("index.html"))headers.put("Content-Security-Policy",
                    "default-src 'none'; frame-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "+
                    "img-src 'self' data: blob:; connect-src 'self' https://*.open-meteo.com https://view.eumetsat.int "+
                    "https://gibs.earthdata.nasa.gov https://api.rainviewer.com https://tilecache.rainviewer.com "+
                    "https://www.ncei.noaa.gov https://www.metoc.navy.mil https://dss.imd.gov.in; base-uri 'none'; form-action 'none'");
                return new WebResourceResponse(mime(name),name.endsWith(".png")?null:"UTF-8",200,"OK",headers,data);
            }catch(IOException e){return missing();}
        }
        @Override public void onPageStarted(WebView w,String url,Bitmap icon){
            resetPort();
            clock.removeCallbacks(watchdog);
            clock.postDelayed(watchdog,18000);
        }
        @Override public void onPageFinished(WebView w,String url){
            if(dead||!top(url)||!top(w.getUrl())||port!=null)return;
            WebMessagePort[] pair=w.createWebMessageChannel();
            port=pair[0];
            port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
                @Override public void onMessage(WebMessagePort p,WebMessage m){
                    if(!dead&&p==port&&top(web.getUrl()))receive(m.getData());
                }
            });
            w.postWebMessage(new WebMessage("SWD_CHANNEL_1",new WebMessagePort[]{pair[1]}),Uri.parse(WebRelease.ORIGIN));
        }
    }
    void resetPort(){
        connected=false;
        if(port!=null){try{port.close();}catch(Exception ignored){}port=null;}
    }
    final Runnable watchdog=()->{
        if(!dead&&!connected&&active!=null){
            Log.w(TAG,"Restoring previous working interface");
            active=trial?prior:null;trial=false;pending=null;mode="failed";
            prefs.edit().putString("active",current()).apply();
            web.loadUrl(WebRelease.ROOT);
        }
    };
    void post(JSONObject obj){
        if(connected&&port!=null)try{port.postMessage(new WebMessage(obj.toString()));}catch(Exception ignored){}
    }
    void state(String state,boolean manual){
        mode=state;
        try{post(new JSONObject().put("state",mode).put("manual",manual));}catch(Exception ignored){}
    }
    void permission(){
        try{post(new JSONObject().put("wind",true).put("permission",getSystemService(NotificationManager.class).areNotificationsEnabled()));}
        catch(Exception ignored){}
    }
    void receive(String text){
        if(text==null||text.length()>8500000)return;
        try{
            JSONObject o=new JSONObject(text);
            switch(o.getString("type")){
                case "ready":
                    if(connected)return;
                    web.evaluateJavascript("Boolean(window.SWDPhone&&window.Device&&document.querySelector('nav [aria-current=page]'))",v->{
                        if(dead||!"true".equals(v))return;
                        connected=true;clock.removeCallbacks(watchdog);
                        if(trial){prefs.edit().putString("active",current()).apply();trial=false;prior=null;mode="applied";}
                        Log.i(TAG,"Ready "+current().substring(0,12));
                        permission();state(mode,false);applyIfSafe();
                    });
                    break;
                case "check": if(connected)check(true);break;
                case "request":
                    if(!connected)break;
                    if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},ALERTS);
                    else permission();
                    break;
                case "settings":
                    if(connected)startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));
                    break;
                case "notify": if(connected&&foreground)notifyWeather(o);break;
                case "wind":
                    if(connected && foreground)startActivity(new Intent(this,WindActivity.class));
                    break;
                case "open": if(connected&&foreground)open(Uri.parse(o.getString("url")));break;
                case "save": if(connected&&foreground)save(o);break;
            }
        }catch(Exception e){toast("Unable to complete this action.");}
    }
    void check(boolean manual){
        if(dead||trial||checking)return;
        if(pending!=null){applyIfSafe();return;}
        checking=true;lastAttempt=SystemClock.elapsedRealtime();state("checking",false);
        final String before=current();
        UPDATES.execute(()->{
            try{
                WebRelease release=WebRelease.latest(base);
                if(before.equals(release.sha)){
                    UI.post(()->{if(!dead){checking=false;state("current",manual);Log.i(TAG,"Current "+before.substring(0,12));}});
                    return;
                }
                UI.post(()->{if(!dead)state("downloading",false);});
                File next=release.download();
                UI.post(()->{
                    if(dead)return;checking=false;pending=next;state("waiting",false);applyIfSafe();
                });
            }catch(Exception e){
                Log.i(TAG,"Retaining saved interface: "+e.getClass().getSimpleName());
                UI.post(()->{if(!dead){checking=false;state(e instanceof IOException?"offline":"failed",manual);}});
            }
        });
    }
    void applyIfSafe(){
        if(!foreground||dead||!connected||pending==null||trial)return;
        web.evaluateJavascript("Boolean(window.SWDPhone&&SWDPhone.ready())",result->{
            if(dead||!foreground||pending==null||trial)return;
            if(!"true".equals(result)){clock.postDelayed(this::applyIfSafe,4000);return;}
            prior=active;active=pending;pending=null;trial=true;resetPort();
            Log.i(TAG,"Applying "+current().substring(0,12));
            web.reload();
        });
    }
    final class Chrome extends WebChromeClient{
        @Override public boolean onConsoleMessage(ConsoleMessage m){
            if(m.messageLevel()==ConsoleMessage.MessageLevel.ERROR)Log.w(TAG,"Script error at line "+m.lineNumber());
            return true;
        }
        @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback callback){
            if(!WebRelease.ORIGIN.equals(origin)||!top(web.getUrl())||geo!=null){
                callback.invoke(origin,false,false);return;
            }
            if(locationGranted()){callback.invoke(origin,true,false);return;}
            geo=callback;geoOrigin=origin;
            requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION,Manifest.permission.ACCESS_FINE_LOCATION},GPS);
        }
    }
    boolean locationGranted(){return checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED||
        checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED;}
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] results){
        super.onRequestPermissionsResult(code,names,results);
        if(code==GPS&&geo!=null){geo.invoke(geoOrigin,locationGranted(),false);geo=null;}
        if(code==ALERTS)permission();
    }
    void notifyWeather(JSONObject msg)throws Exception{
        int kind=msg.getInt("kind");
        String title=msg.getString("title"),body=msg.getString("body");
        if(kind<0||kind>3||!title.startsWith("SWD")||title.length()>180||body.length()>400)return;
        PendingIntent tap=PendingIntent.getActivity(this,kind,new Intent(this,Home.class).putExtra("storm",kind<2),
            PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification n=new Notification.Builder(this,CHANNEL).setContentTitle(title).setContentText(body)
            .setSmallIcon(R.drawable.notify).setStyle(new Notification.BigTextStyle().bigText(body))
            .setContentIntent(tap).setAutoCancel(true).build();
        getSystemService(NotificationManager.class).notify(100+kind,n);
    }
    void save(JSONObject msg)throws Exception{
        String name=msg.getString("name");
        if(export!=null||!name.matches("[A-Za-z0-9 _.-]{1,110}\\.(pdf|png|csv|html)")||name.contains(".."))return;
        byte[] b=Base64.decode(msg.getString("content"),Base64.DEFAULT);
        if(b.length==0||b.length>6*WebRelease.MB)return;
        Intent choose=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime(name)).putExtra(Intent.EXTRA_TITLE,name);
        startActivityForResult(choose,EXPORT);export=b;
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code!=EXPORT)return;
        final byte[] b=export;export=null;
        if(b==null||result!=RESULT_OK||data==null||data.getData()==null)return;
        Uri uri=data.getData();
        if(!"content".equals(uri.getScheme()))return;
        new Thread(()->{
            try(OutputStream stream=getContentResolver().openOutputStream(uri,"wt")){
                stream.write(b);UI.post(()->toast("File saved."));
            }catch(Exception e){UI.post(()->toast("Could not save this file."));}
        }).start();
    }
    @Override public void onBackPressed(){
        web.evaluateJavascript("Boolean(window.goBack&&window.goBack())",value->{if(!dead&&!"true".equals(value))finish();});
    }
    @Override protected void onNewIntent(Intent i){
        super.onNewIntent(i);
        if(i.getBooleanExtra("storm",false))web.evaluateJavascript("document.querySelector('[data-tab=storm]').click()",null);
    }
    @Override protected void onResume(){
        super.onResume();foreground=true;web.onResume();permission();applyIfSafe();
        if(!started||SystemClock.elapsedRealtime()-lastAttempt>=30000){started=true;check(false);}
        clock.removeCallbacks(periodic);clock.postDelayed(periodic,15*60*1000L);
    }
    @Override protected void onPause(){
        foreground=false;clock.removeCallbacks(periodic);web.onPause();super.onPause();
    }
    @Override protected void onDestroy(){
        dead=true;clock.removeCallbacksAndMessages(null);resetPort();
        try{getSystemService(ConnectivityManager.class).unregisterNetworkCallback(connectivity);}catch(Exception ignored){}
        ((ViewGroup)web.getParent()).removeView(web);web.destroy();super.onDestroy();
    }
}
