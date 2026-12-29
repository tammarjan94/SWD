package pk.swd.weather;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

public final class WindActivity extends Activity {
    // The external renderer always runs in its own WebView, without Home's message port.
    private static final String URL = "https://earth.nullschool.net/#current/wind/surface/level/orthographic=-290.00,17.92,783";
    private static final int INK = 0xff071827, MINT = 0xff7ef8da;
    private static final int MATCH = ViewGroup.LayoutParams.MATCH_PARENT;
    private static final int WRAP = ViewGroup.LayoutParams.WRAP_CONTENT;
    private FrameLayout root;
    private WebView map;
    private LinearLayout screen;
    private TextView title, message;
    private Button retry;
    private ProgressBar spinner;
    private String controls, atlas;
    private String lastMap = URL;
    private boolean failed;
    private final Runnable timedOut = new Runnable() {
        @Override public void run() {
            if (screen.getVisibility() == View.VISIBLE && !failed) {
                message.setText("Map abhi load ho raha hai. Connection check karein ya dobara koshish karein.");
                retry.setVisibility(View.VISIBLE);
            }
        }
    };
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(INK);
        if (Build.VERSION.SDK_INT >= 30) {
            if (Build.VERSION.SDK_INT < 35) getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets wi) {
                    Insets edges = wi.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                    v.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                    return WindowInsets.CONSUMED;
                }
            });
        }
        setContentView(root);
        if (state != null && isMap(state.getString("url"))) lastMap = state.getString("url");
        createScreen();
        controls = readAsset("site/wind.js");
        atlas = readAsset("site/wind-atlas.json");
        load();
    }
    private static boolean isMap(String address) {
        if (address == null) return false;
        Uri u = Uri.parse(address);
        String path = u.getPath();
        return "https".equals(u.getScheme()) && "earth.nullschool.net".equals(u.getEncodedAuthority())
            && path != null && path.matches("/([a-zA-Z-]{2,12}/)?(index\\.html)?");
    }
    private String readAsset(String name) {
        try (InputStream in = getAssets().open(name); ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            byte[] data = new byte[4096];
            for (int n; (n = in.read(data)) != -1;) bytes.write(data, 0, n);
            return bytes.toString("UTF-8");
        } catch (IOException e) {
            return "";
        }
    }
    private int dp(int d) {
        return Math.round(d * getResources().getDisplayMetrics().density);
    }
    private TextView text(String value, int size, int color) {
        TextView label = new TextView(this);
        label.setText(value); label.setTextColor(color); label.setTextSize(size);
        label.setGravity(Gravity.CENTER);
        label.setMaxWidth(dp(324));
        return label;
    }
    private Button button(String label) {
        Button b = new Button(this);
        b.setText(label); b.setAllCaps(false); b.setTextColor(INK);
        b.setTextSize(15); b.setMinWidth(dp(180)); b.setMinHeight(dp(48));
        b.setPadding(dp(18), 0, dp(18), 0);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(MINT); bg.setCornerRadius(dp(24));
        b.setBackground(bg); return b;
    }
    private void createScreen() {
        screen = new LinearLayout(this);
        screen.setBackgroundColor(INK);
        screen.setOrientation(LinearLayout.VERTICAL);
        screen.setGravity(Gravity.CENTER);
        screen.setPadding(dp(20), 0, dp(20), 0);
        screen.setClickable(true);
        ImageView symbol = new ImageView(this);
        symbol.setImageResource(R.drawable.stream);
        screen.addView(symbol, dp(88), dp(88));
        title = text("SWD Wind 1.3", 25, 0xfff1f8ff);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        screen.addView(title, WRAP, WRAP);
        message = text("", 14, 0xffb3cdda);
        message.setPadding(0, dp(8), 0, dp(20));
        screen.addView(message, WRAP, WRAP);
        spinner = new ProgressBar(this);
        screen.addView(spinner, dp(32), dp(32));
        retry = button("Retry");
        retry.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { load(); }
        });
        screen.addView(retry, WRAP, WRAP);
        Button fallback = button("Back to SWD");
        fallback.setOnClickListener(v -> finish());
        screen.addView(fallback, WRAP, WRAP);
        ((LinearLayout.LayoutParams)fallback.getLayoutParams()).topMargin=dp(12);
        root.addView(screen, MATCH, MATCH);
    }
    private void loading() {
        failed = false;
        screen.setVisibility(View.VISIBLE);
        spinner.setVisibility(View.VISIBLE);
        retry.setVisibility(View.GONE);
        title.setText("SWD Wind 1.3");
        message.setText("Loading wind map…");
        root.removeCallbacks(timedOut);
        root.postDelayed(timedOut, 20000);
    }
    private void problem(String reason) {
        root.removeCallbacks(timedOut);
        failed = true;
        screen.setVisibility(View.VISIBLE);
        title.setText("Map load nahi hua");
        message.setText(reason);
        spinner.setVisibility(View.GONE);
        retry.setVisibility(View.VISIBLE);
    }
    private void openBrowser(Uri uri) {
        if (!"https".equals(uri.getScheme())) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "Browser available nahi hai.", Toast.LENGTH_SHORT).show();
        }
    }
    private void load() {
        loading();
        if (map == null) {
            try {
                map = new WebView(this);
                root.addView(map,0,new FrameLayout.LayoutParams(MATCH,MATCH));
                map.setBackgroundColor(INK);
                WebSettings s = map.getSettings();
                s.setJavaScriptEnabled(true);
                s.setDomStorageEnabled(true);
                s.setAllowFileAccess(false);
                s.setAllowContentAccess(false);
                s.setGeolocationEnabled(false);
                s.setSupportZoom(false); // Touch zoom belongs to the globe, not the page.
                s.setBuiltInZoomControls(false);
                s.setDisplayZoomControls(false);
                s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
                s.setTextZoom(100);
                map.setOverScrollMode(View.OVER_SCROLL_NEVER);
                map.setWebViewClient(new Client());
            } catch (RuntimeException e) {
                if (map != null) { root.removeView(map); map.destroy(); map = null; }
                problem("Android System WebView update karke dobara koshish karein.");
                return;
            }
        }
        map.loadUrl(lastMap);
    }
    private final class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            if (!req.isForMainFrame()) return false;
            Uri u=req.getUrl();
            if (isMap(u.toString())) return false;
            if (req.hasGesture()) openBrowser(u);
            return true;
        }
        @Override public void onPageStarted(WebView view, String url, Bitmap icon) {
            if (!isMap(url)) { view.stopLoading(); problem("Earth map dobara kholein."); return; }
            lastMap = url;
            loading();
        }
        @Override public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
            if (req.isForMainFrame()) problem("Internet connection check karein aur dobara koshish karein.");
        }
        @Override public void onReceivedHttpError(WebView view, WebResourceRequest req, WebResourceResponse res) {
            if (req.isForMainFrame()) problem("Earth server ne jawab diya (" + res.getStatusCode() + "). Thori dair baad retry karein.");
        }
        @Override public void onPageFinished(WebView view, String url) {
            if (view != map || failed || !isMap(view.getUrl())) return;
            root.removeCallbacks(timedOut);
            // Keep the loading view up until the SWD interface is in place.
            view.evaluateJavascript(controls, result -> {
                if (view != map || isFinishing() || failed || !isMap(view.getUrl())) return;
                if ("1".equals(result)) {
                    // Stream the packaged geography in small messages, with no native JS bridge.
                    for (int offset = 0; offset < atlas.length(); offset += 60000) {
                        int end = Math.min(atlas.length(), offset + 60000);
                        String part = org.json.JSONObject.quote(atlas.substring(offset, end));
                        view.evaluateJavascript("window.swdAtlasPart && window.swdAtlasPart(" +
                                part + "," + (end == atlas.length()) + ")", null);
                    }
                } else if (!"2".equals(result)) {
                    problem("SWD controls load nahi hue. Android System WebView update karein aur retry karein.");
                    return;
                }
                screen.setVisibility(View.GONE);
            });
        }
        @Override public void doUpdateVisitedHistory(WebView view, String url, boolean reload) {
            if (isMap(url)) lastMap=url;
        }
        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail why) {
            if (view == map) map=null;
            root.removeView(view);
            view.destroy();
            problem("Map band ho gaya. Retry karein.");
            return true;
        }
    }
    @Override public void onBackPressed() {
        if (map == null || screen.getVisibility()==View.VISIBLE) { finish(); return; }
        map.evaluateJavascript("Boolean(window.windDeckBack && window.windDeckBack())", value -> {
            if (!"true".equals(value) && !isFinishing()) finish();
        });
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putString("url",lastMap);
    }
    @Override protected void onResume() {
        super.onResume();if (map!=null) map.onResume();
    }
    @Override protected void onPause() {
        if (map!=null) map.onPause();super.onPause();
    }
    @Override protected void onDestroy() {
        root.removeCallbacks(timedOut);
        if(map!=null){root.removeView(map);map.destroy();map=null;}
        super.onDestroy();
    }
}
