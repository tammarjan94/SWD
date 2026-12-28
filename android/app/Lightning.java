package pk.tmd.weather;

import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.view.Gravity;
import android.widget.*;
import android.webkit.*;
import java.util.Locale;

// Isolated, opt-in network map. No app bridge, shared forecast origin or geolocation access.
public final class Lightning extends Activity {
    private WebView map;
    private boolean error;
    private int dp(int n){return Math.round(getResources().getDisplayMetrics().density*n);}
    public void onCreate(Bundle state){
        super.onCreate(state);
        double lat=getIntent().getDoubleExtra("lat",0),lon=getIntent().getDoubleExtra("lon",0);
        LinearLayout screen=new LinearLayout(this);screen.setOrientation(LinearLayout.VERTICAL);
        LinearLayout bar=new LinearLayout(this);bar.setGravity(Gravity.CENTER_VERTICAL);bar.setPadding(dp(8),dp(4),dp(8),dp(4));
        Button close=new Button(this);close.setText("Back");close.setOnClickListener(v->finish());bar.addView(close);
        TextView title=new TextView(this);title.setText("   Lightning");title.setTextSize(18);title.setTextColor(Color.WHITE);
        bar.addView(title,new LinearLayout.LayoutParams(0,-2,1f));
        Button reload=new Button(this);reload.setText("Retry");bar.addView(reload);
        screen.addView(bar);
        final TextView hint=new TextView(this);hint.setTextColor(0xffadccda);hint.setTextSize(13);hint.setPadding(dp(16),dp(6),dp(16),dp(12));
        screen.addView(hint);
        map=new WebView(this);map.setBackgroundColor(0xff0b2132);
        screen.addView(map,new LinearLayout.LayoutParams(-1,0,1f));
        setContentView(screen);
        WebSettings s=map.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setGeolocationEnabled(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        map.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
                return !"https".equals(req.getUrl().getScheme())||!"map.blitzortung.org".equals(req.getUrl().getHost());
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError e){
                if(req.isForMainFrame()){error=true;hint.setText("The strike network is unavailable. Try again later.");}
            }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest req,WebResourceResponse r){
                if(req.isForMainFrame()){error=true;hint.setText("The lightning map did not load. Try again later.");}
            }
            @Override public void onPageFinished(WebView v,String u){
                if(!error)hint.setText("Blitzortung.org  ·  Network detections only. Coverage varies. An empty map does not rule out lightning.");
            }
        });
        String url=String.format(Locale.US,"https://map.blitzortung.org/index.php?interactive=1&Cookies=0&FullScreenControl=0&InfoDiv=0&ScaleControl=1#6/%.3f/%.3f",lat,lon);
        reload.setOnClickListener(v->{error=false;hint.setText("Opening Blitzortung.org…");map.loadUrl(url);});
        reload.performClick();
    }
    @Override protected void onDestroy(){map.destroy();super.onDestroy();}
}
