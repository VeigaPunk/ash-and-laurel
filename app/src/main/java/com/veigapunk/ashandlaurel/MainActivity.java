package com.veigapunk.ashandlaurel;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

import java.util.Locale;

/**
 * The whole native side of the game: one full-screen WebView showing the
 * bundled page. The page calls {@link AndroidBridge}; this class calls the
 * page's window.AshLaurel for back, pause, resume and safe-area insets.
 */
public class MainActivity extends Activity {
    private static final String PAGE = "file:///android_asset/www/index.html";

    private WebView web;
    private AndroidBridge bridge;
    private boolean ready;
    private float top, right, bottom, left;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setUpWindow();
        bridge = new AndroidBridge(this);
        createWebView();
        if (Build.VERSION.SDK_INT >= 33) {
            // Apps targeting Android 16 no longer receive onBackPressed().
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::sendBack);
        }
    }

    private void setUpWindow() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = window.getAttributes();
            p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(p);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false);
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void createWebView() {
        ready = false;
        web = new WebView(this);
        web.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.setBackgroundColor(getColor(R.color.night));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(v -> true);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false); // no pinch zoom; system text size scales text up to 1.3x
        s.setBuiltInZoomControls(false);
        s.setTextZoom(textZoom());
        s.setAllowFileAccess(false); // android_asset stays readable without it
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(true);
        s.setGeolocationEnabled(false);

        web.addJavascriptInterface(bridge, "AndroidBridge");
        web.setWebViewClient(new Client());
        web.setOnApplyWindowInsetsListener((v, insets) -> {
            readInsets(insets);
            return insets;
        });
        setContentView(web);
        web.loadUrl(PAGE);
        hideBars();
    }

    /** Runs the page's own hook; harmless before the page has loaded. */
    private void call(String expression) {
        if (web != null) {
            web.evaluateJavascript("window.AshLaurel&&AshLaurel." + expression, null);
        }
    }

    private void sendBack() {
        if (ready) {
            call("back()");
        } else {
            finish();
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        sendBack(); // Android 12 and older
    }

    @SuppressWarnings("deprecation")
    private void readInsets(WindowInsets insets) {
        float density = getResources().getDisplayMetrics().density;
        int t = 0, r = 0, b = 0, l = 0;
        if (Build.VERSION.SDK_INT >= 30) {
            // The bars are hidden, but their gesture zones still swallow touches.
            Insets cut = insets.getInsets(WindowInsets.Type.displayCutout());
            Insets gesture = insets.getInsets(WindowInsets.Type.mandatorySystemGestures());
            Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
            t = Math.max(cut.top, bars.top);
            b = Math.max(cut.bottom, Math.max(bars.bottom, Math.min(gesture.bottom, Math.round(24 * density))));
            l = Math.max(cut.left, bars.left);
            r = Math.max(cut.right, bars.right);
        } else if (Build.VERSION.SDK_INT >= 28) {
            DisplayCutout cut = insets.getDisplayCutout();
            if (cut != null) {
                t = cut.getSafeInsetTop();
                r = cut.getSafeInsetRight();
                b = cut.getSafeInsetBottom();
                l = cut.getSafeInsetLeft();
            }
            if (Build.VERSION.SDK_INT >= 29) {
                Insets gesture = insets.getMandatorySystemGestureInsets();
                b = Math.max(b, Math.min(gesture.bottom, Math.round(24 * density)));
            }
        }
        top = t / density;
        right = r / density;
        bottom = b / density;
        left = l / density;
        pushInsets();
    }

    private float textScale() {
        return Math.min(1.3f, getResources().getConfiguration().fontScale);
    }

    private int textZoom() {
        return Math.round(textScale() * 100);
    }

    private void pushInsets() {
        call(String.format(Locale.US, "insets(%.1f,%.1f,%.1f,%.1f)", top, right, bottom, left));
    }

    private void pushTextScale() {
        call(String.format(Locale.US, "textScale(%.3f)", textScale()));
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        if (web != null) {
            web.getSettings().setTextZoom(textZoom());
            hideBars();
        }
        pushTextScale();
        pushInsets();
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getDecorView().getWindowInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) {
            hideBars();
        }
    }

    @Override
    protected void onPause() {
        call("pause()"); // stops the loop, silences audio, saves
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        call("resume()");
        hideBars();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.removeJavascriptInterface("AndroidBridge");
            if (web.getParent() instanceof ViewGroup) {
                ((ViewGroup) web.getParent()).removeView(web);
            }
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    private final class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return true; // the game never leaves its own page
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            ready = true;
            pushInsets();
            pushTextScale();
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // The renderer was killed (usually for memory). The story is saved natively, so start afresh.
            if (view == web) {
                ViewGroup parent = (ViewGroup) view.getParent();
                if (parent != null) {
                    parent.removeView(view);
                }
                view.destroy();
                createWebView();
            }
            return true;
        }
    }
}
