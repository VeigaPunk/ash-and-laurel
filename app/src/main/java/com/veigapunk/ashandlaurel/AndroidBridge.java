package com.veigapunk.ashandlaurel;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;

/**
 * What the page can ask of the phone, as window.AndroidBridge.
 * Methods arrive on WebView's own thread, not the UI thread.
 */
final class AndroidBridge {
    private final Activity activity;
    private final SharedPreferences store;
    private final Vibrator vibrator;

    @SuppressWarnings("deprecation")
    AndroidBridge(Activity activity) {
        this.activity = activity;
        store = activity.getSharedPreferences("story", Context.MODE_PRIVATE);
        Vibrator v;
        if (Build.VERSION.SDK_INT >= 31) {
            VibratorManager m = (VibratorManager) activity.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            v = m == null ? null : m.getDefaultVibrator();
        } else {
            v = (Vibrator) activity.getSystemService(Context.VIBRATOR_SERVICE);
        }
        vibrator = v != null && v.hasVibrator() ? v : null;
    }

    @JavascriptInterface
    public String load(String key) {
        return store.getString(key, "");
    }

    /** Written straight to disk: we are off the UI thread and a story is small. */
    @JavascriptInterface
    @android.annotation.SuppressLint("ApplySharedPref")
    public boolean save(String key, String value) {
        return store.edit().putString(key, value).commit();
    }

    @JavascriptInterface
    public void haptic(String kind) {
        if (vibrator == null || kind == null) {
            return;
        }
        switch (kind) {
            case "tick":
                buzz(12, 70);
                break;
            case "medium":
                buzz(26, 140);
                break;
            case "heavy":
                buzz(55, 255);
                break;
            case "victory":
                pattern(new long[]{0, 30, 70, 30, 70, 90});
                break;
            case "defeat":
                pattern(new long[]{0, 120, 90, 60});
                break;
            default:
        }
    }

    @SuppressWarnings("deprecation")
    private void buzz(long ms, int strength) {
        if (Build.VERSION.SDK_INT >= 26) {
            vibrator.vibrate(VibrationEffect.createOneShot(ms,
                    vibrator.hasAmplitudeControl() ? strength : VibrationEffect.DEFAULT_AMPLITUDE));
        } else {
            vibrator.vibrate(ms);
        }
    }

    @SuppressWarnings("deprecation")
    private void pattern(long[] timings) {
        if (Build.VERSION.SDK_INT >= 26) {
            vibrator.vibrate(VibrationEffect.createWaveform(timings, -1));
        } else {
            vibrator.vibrate(timings, -1);
        }
    }

    @JavascriptInterface
    public void keepScreenOn(final boolean on) {
        activity.runOnUiThread(() -> {
            if (on) {
                activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
        });
    }

    @JavascriptInterface
    public String version() {
        try {
            return activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "";
        }
    }

    @JavascriptInterface
    public void exit() {
        activity.runOnUiThread(activity::finish);
    }
}
