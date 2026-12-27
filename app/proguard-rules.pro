# Keep the JavaScript bridge: its methods are called by name from the WebView.
-keepclassmembers class com.veigapunk.ashandlaurel.** {
    @android.webkit.JavascriptInterface <methods>;
}
