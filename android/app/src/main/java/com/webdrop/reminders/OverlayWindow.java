package com.webdrop.reminders;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.Handler;
import android.os.Looper;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;
import java.util.ArrayList;
import org.json.JSONObject;

/** A transparent window drawn over other apps that runs the same overlay page as the desktop app
 *  (web/overlay.html), so Kai & Mochi, Pinky and Lia look exactly the same on the phone. */
final class OverlayWindow {
    private static final String URL = "https://appassets.androidplatform.net/public/overlay.html";
    private static final long MAX_ON_SCREEN = 90_000;     // never block the screen longer than this
    private static final Handler main = new Handler(Looper.getMainLooper());
    private static final ArrayList<String> pending = new ArrayList<>();
    private static WebView web;
    private static boolean ready;
    private static final Runnable safety = OverlayWindow::hide;

    private OverlayWindow() {}

    static void show(Context app, JSONObject item) {
        main.post(() -> {
            try {
                JSONObject msg = OverlayStore.payload(app);
                if (!msg.has("character")) return;
                msg.put("item", item);
                if (web == null && !create(app)) return;
                if (ready) deliver(msg.toString()); else pending.add(msg.toString());
                main.removeCallbacks(safety);
                main.postDelayed(safety, MAX_ON_SCREEN);
            } catch (Exception e) { hide(); }
        });
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private static boolean create(Context app) {
        WindowManager wm = (WindowManager) app.getSystemService(Context.WINDOW_SERVICE);
        if (wm == null) return false;
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(app)).build();
        WebView w = new WebView(app);
        w.setBackgroundColor(Color.TRANSPARENT);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        w.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; } // never navigate away
            @Override
            public void onPageFinished(WebView v, String url) {
                if (v != web) return;
                ready = true;
                for (String m : pending) deliver(m);
                pending.clear();
            }
        });
        w.addJavascriptInterface(new Bridge(app), "WDAndroid");
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                        | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
                PixelFormat.TRANSLUCENT);
        try { wm.addView(w, lp); } catch (Exception e) { w.destroy(); return false; }
        web = w;
        ready = false;
        w.loadUrl(URL);
        return true;
    }

    private static void deliver(String msg) {
        if (web != null) web.evaluateJavascript("window.WDAndroidDrop ? WDAndroidDrop(" + JSONObject.quote(msg) + ") : WDAndroid.finished()", null);
    }

    static void hide() {
        main.removeCallbacks(safety);
        pending.clear();
        ready = false;
        WebView w = web;
        web = null;
        if (w == null) return;
        try {
            WindowManager wm = (WindowManager) w.getContext().getSystemService(Context.WINDOW_SERVICE);
            if (wm != null) wm.removeView(w);
        } catch (Exception ignored) { }
        w.destroy();
    }

    /** what the overlay page may call (it only ever loads WebDrop's own overlay.html) */
    private static final class Bridge {
        private final Context app;
        Bridge(Context app) { this.app = app; }

        @JavascriptInterface
        public void action(String action, String item) {
            try { OverlayStore.record(app, action, new JSONObject(item)); } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void finished() { main.post(OverlayWindow::hide); }
    }
}
