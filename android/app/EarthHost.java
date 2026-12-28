package pk.tmd.weather;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The globe is a separate browser below the trusted TMD panel. Only the local
 * browser owns Device. The site receives ordinary touches in its own viewport.
 */
final class EarthHost extends FrameLayout {
    private static final String ROOT="https://earth.nullschool.net/";
    private static final Pattern HASH=Pattern.compile("[a-zA-Z0-9_./=,:+%-]{1,450}");
    private static final String VIEW_STATE=
        "[window.innerWidth,window.innerHeight,Array.prototype.some.call(document.querySelectorAll('[aria-expanded=\"true\"]'),function(n){return n.getClientRects().length>0}),"+
        "!!document.querySelector('canvas'),window.location.hash.slice(0,512)]";
    private final Activity activity;
    private final WebView local;
    private WebView globe;
    private int session, left, top, width, height;
    private boolean ready, paused, blocked, routing, moving;
    private float startX,startY;
    private String last="";
    private long activeUntil;

    EarthHost(Activity context,WebView panel) {
        super(context);
        activity=context;
        local=panel;
        addView(local,new LayoutParams(LayoutParams.MATCH_PARENT,LayoutParams.MATCH_PARENT));
        local.setBackgroundColor(Color.TRANSPARENT);
    }
    private static boolean valid(String path) {
        return path!=null && HASH.matcher(path).matches() && !path.contains("..");
    }
    private static boolean allowed(Uri u) {
        return u!=null && "https".equals(u.getScheme()) && "earth.nullschool.net".equals(u.getAuthority())
            && "/".equals(u.getPath()) && u.getQuery()==null;
    }
    private boolean gone() { return activity.isFinishing() || activity.isDestroyed(); }
    void external(String path) {
        if(!valid(path)||gone())return;
        try {activity.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(ROOT+"#"+path)));}
        catch(RuntimeException ex){Toast.makeText(activity,"No browser available",Toast.LENGTH_SHORT).show();}
    }
    private void tell(String type, String state) {
        if(gone()||session==0)return;
        local.evaluateJavascript("window.earthState&&window.earthState("+session+","
            +JSONObject.quote(type)+","+state+")",null);
    }
    private final Runnable poll = this::read;
    private final Runnable deadline = this::failed;
    private void failed() {
        if(globe==null)return;
        tell("error","null");dispose();
    }
    private void schedule(long delay) {
        removeCallbacks(poll);
        if(globe!=null&&!paused&&ready)postDelayed(poll,delay);
    }
    private void quick() {
        activeUntil=android.os.SystemClock.uptimeMillis()+2400;
        schedule(75);
    }
    private void read() {
        final WebView v=globe;
        if(v==null||paused||!ready||gone())return;
        if(moving){schedule(200);return;}
        String at=v.getUrl();
        if(at==null||!allowed(Uri.parse(at))) {failed();return;}
        // Fixed, read-only geometry, menu state and public map fragment.
        // No site text or executable expressions are forwarded to TMD.
        v.evaluateJavascript(VIEW_STATE, raw->{
            if(v!=globe||paused||!ready||gone())return;
            try {
                JSONArray a=new JSONArray(raw);
                int w=a.getInt(0),h=a.getInt(1);
                if(w>0&&w<=20000&&h>0&&h<=20000&&a.getBoolean(3)&&!moving) {
                    String hash=a.getString(4);
                    if(hash.startsWith("#"))hash=hash.substring(1);
                    if(!valid(hash))hash="";
                    String payload=new JSONArray().put(w).put(h).put(a.getBoolean(2)).put(hash).toString();
                    if(!payload.equals(last)) {last=payload;tell("view",payload);}
                    removeCallbacks(deadline);
                }
            } catch(Exception ignored) { /* During load or navigation. */ }
            schedule(android.os.SystemClock.uptimeMillis()<activeUntil?145:950);
        });
    }
    @SuppressWarnings("deprecation")
    private void make() {
        WebView web=globe=new WebView(activity);
        web.setBackgroundColor(0xff081723);
        web.setHorizontalScrollBarEnabled(false);
        web.setVerticalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        WebSettings s=web.getSettings();
        s.setUseWideViewPort(true);
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setGeolocationEnabled(false);
        s.setSupportZoom(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r) {
                return !r.isForMainFrame() || !allowed(r.getUrl());
            }
            @Override public void onPageFinished(WebView v,String url) {
                if(v!=globe||!allowed(Uri.parse(url)))return;
                ready=true;last="";quick();
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError error) {
                if(v==globe&&r.isForMainFrame())failed();
            }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse result) {
                if(v==globe&&r.isForMainFrame()&&result.getStatusCode()>=400)failed();
            }
            @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail detail) {
                if(v==globe)failed();return true;
            }
        });
        addView(web,0,params());
        if(paused)web.onPause();
    }
    private LayoutParams params() {
        LayoutParams p=new LayoutParams(width,height,Gravity.TOP|Gravity.LEFT);
        p.leftMargin=left;p.topMargin=top;return p;
    }
    void frame(int id,double viewport,double x,double y,double w,double h,boolean cover) {
        if(id<=0||gone()||!(viewport>=100&&viewport<=20000&&x>=-1&&y>=-1&&w>0&&h>0
           &&w<=viewport+1&&h<=20000&&x<=viewport&&y<=20000))return;
        if(id!=session){dispose();session=id;}
        blocked=cover;
        double scale=local.getWidth()/viewport;
        if(!(scale>0))return;
        int l=Math.max(0,(int)Math.round(x*scale)),t=Math.max(0,(int)Math.round(y*scale));
        int dx=Math.min(getWidth()-l,(int)Math.round(w*scale)),dy=Math.min(getHeight()-t,(int)Math.round(h*scale));
        if(dx<=0||dy<=0)return;
        if(l!=left||t!=top||width!=dx||height!=dy) {
            left=l;top=t;width=dx;height=dy;
            if(globe!=null){globe.setLayoutParams(params());last="";quick();}
        }
    }
    void show(int id,String path,boolean reload) {
        if(gone()||id<=0||id!=session||!valid(path)||width<=0||height<=0)return;
        if(reload)drop();
        if(globe==null)make();
        last="";removeCallbacks(deadline);postDelayed(deadline,30000);
        globe.loadUrl(ROOT+"#"+path);
        quick();
    }
    @Override public boolean dispatchTouchEvent(MotionEvent ev) {
        int act=ev.getActionMasked();
        if(act==MotionEvent.ACTION_DOWN) {
            startX=ev.getX();startY=ev.getY();
            routing=globe!=null&&ready&&!blocked&&!paused&&startX>=left&&startX<left+width&&startY>=top&&startY<top+height;
        }
        if(!routing)return super.dispatchTouchEvent(ev);
        if(globe!=null) {
            if(!moving&&(ev.getPointerCount()>1||Math.hypot(ev.getX()-startX,ev.getY()-startY)>6*getResources().getDisplayMetrics().density)){
                moving=true;tell("moving","null");
            }
            MotionEvent event=MotionEvent.obtain(ev);
            event.offsetLocation(-left,-top);
            try{globe.dispatchTouchEvent(event);}finally{event.recycle();}
        }
        if(act==MotionEvent.ACTION_UP||act==MotionEvent.ACTION_CANCEL){
            routing=false;
            if(moving) {moving=false;tell("settle","null");}
            last="";quick();
        }
        return true;
    }
    void pause() {
        paused=true;removeCallbacks(poll);removeCallbacks(deadline);
        if(globe!=null)globe.onPause();
    }
    void resume() {
        paused=false;
        if(globe!=null){globe.onResume();last="";removeCallbacks(deadline);postDelayed(deadline,30000);quick();}
    }
    void close(int id) { if(session==id)dispose(); }
    private void drop() {
        removeCallbacks(poll);removeCallbacks(deadline);
        WebView old=globe;globe=null;
        last="";routing=moving=ready=false;
        if(old!=null){removeView(old);old.destroy();}
    }
    void dispose() {
        drop();session=left=top=width=height=0;blocked=false;
    }
}

