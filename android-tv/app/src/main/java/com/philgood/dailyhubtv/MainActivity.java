package com.philgood.dailyhubtv;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Handler;
import android.os.Build;
import android.view.WindowInsets;
import android.content.pm.PackageManager;
import android.content.Intent;
import android.net.Uri;
import android.view.Gravity;
import android.view.KeyEvent;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

public final class MainActivity extends Activity {
    private static final String BASE_URL = "https://89philgood.github.io/meteo/";
    private WebView webView;
    private FrameLayout root;
    private LinearLayout errorPanel;
    private UpdateManager updateManager;
    private final Handler mainHandler = new Handler();
    private boolean isAndroidTv;
    private boolean pageLoaded;
    private boolean mainFrameHttpError;
    private boolean webBackPending;
    private OnBackInvokedCallback platformBackCallback;
    private final Runnable loadTimeout = () -> { if (!pageLoaded) showLoadError(); };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        isAndroidTv = getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK)
                || getPackageManager().hasSystemFeature(PackageManager.FEATURE_TELEVISION);
        if (isAndroidTv) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            setRequestedOrientation(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);
            enterImmersiveMode();
        } else {
            setRequestedOrientation(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR);
            getWindow().setStatusBarColor(Color.rgb(9, 13, 20));
            getWindow().setNavigationBarColor(Color.rgb(9, 13, 20));
        }

        root = new FrameLayout(this);
        if (!isAndroidTv) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                if (Build.VERSION.SDK_INT >= 30) {
                    android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
                    view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                } else {
                    view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                            insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
                }
                return insets;
            });
        }
        webView = createWebView();
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        errorPanel = createErrorPanel();
        root.addView(errorPanel, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        errorPanel.setVisibility(View.GONE);
        setContentView(root);
        updateManager = new UpdateManager(this);
        updateManager.start();

        if (state == null) loadHome();
        else {
            if (webView.restoreState(state) == null) loadHome();
        }
        webView.requestFocus();
        if (Build.VERSION.SDK_INT >= 33) {
            platformBackCallback = this::handleBack;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, platformBackCallback);
        }
    }

    private WebView createWebView() {
        WebView view = new WebView(this);
        view.setFocusable(true);
        view.setFocusableInTouchMode(true);
        view.setBackgroundColor(Color.rgb(9, 13, 20));

        WebSettings settings = view.getSettings();
        // The operating system's TV feature detection is authoritative even
        // on generic Android WebViews which report a touch API or handset UA.
        // Never tag phone/tablet wrappers, and keep the legacy ?tv=1 URL.
        if (isAndroidTv) {
            settings.setUserAgentString(settings.getUserAgentString() + " DailyHubAndroidTV/1");
        }

        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                return handleNavigation(request.getUrl().toString());
            }

            @SuppressWarnings("deprecation")
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return handleNavigation(url);
            }

            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap favicon) {
                errorPanel.setVisibility(View.GONE);
                pageLoaded = false;
                mainFrameHttpError = false;
                mainHandler.removeCallbacks(loadTimeout);
                mainHandler.postDelayed(loadTimeout, 30000);
            }

            @Override public void onPageFinished(WebView v, String url) {
                if (mainFrameHttpError) { showLoadError(); return; }
                errorPanel.setVisibility(View.GONE);
                pageLoaded = true;
                mainHandler.removeCallbacks(loadTimeout);
                v.requestFocus();
                if (isAndroidTv) v.evaluateJavascript("(function(){window.dispatchEvent(new Event('dailyhub-tv-focus-request'));})();", null);
            }

            @Override public void onReceivedError(WebView v, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) { mainFrameHttpError = true; showLoadError(); }
            }

            @Override public void onReceivedHttpError(WebView v, WebResourceRequest request,
                                                       android.webkit.WebResourceResponse response) {
                if (request.isForMainFrame() && response.getStatusCode() >= 400) {
                    mainFrameHttpError = true;
                    showLoadError();
                }
            }
        });
        view.setWebChromeClient(new WebChromeClient());
        return view;
    }

    private LinearLayout createErrorPanel() {
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        panel.setPadding(64, 48, 64, 48);
        panel.setBackgroundColor(Color.rgb(9, 13, 20));

        TextView title = new TextView(this);
        title.setText("DailyHub временно недоступен");
        title.setTextColor(Color.WHITE);
        title.setTextSize(28);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        title.setGravity(Gravity.CENTER);
        panel.addView(title, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        TextView detail = new TextView(this);
        detail.setText("Проверьте подключение к интернету и повторите загрузку.");
        detail.setTextColor(Color.LTGRAY);
        detail.setTextSize(18);
        detail.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams detailParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        detailParams.topMargin = 18;
        panel.addView(detail, detailParams);

        Button retry = new Button(this);
        retry.setText("Повторить");
        retry.setTextSize(18);
        retry.setFocusable(true);
        retry.setOnClickListener(v -> {
            errorPanel.setVisibility(View.GONE);
            loadHome();
            webView.requestFocus();
        });
        LinearLayout.LayoutParams buttonParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        buttonParams.topMargin = 28;
        panel.addView(retry, buttonParams);
        return panel;
    }

    private boolean handleNavigation(String rawUrl) {
        if (rawUrl == null) return true;
        NavigationPolicy.Decision decision = NavigationPolicy.classify(rawUrl);
        if (decision == NavigationPolicy.Decision.INTERNAL) return false;
        if (decision == NavigationPolicy.Decision.BLOCKED) return true;

        Uri uri;
        try { uri = Uri.parse(rawUrl); }
        catch (Exception ignored) { return true; }
        try {
            Intent external = new Intent(Intent.ACTION_VIEW, uri);
            startActivity(external);
        } catch (Exception error) {
            android.widget.Toast.makeText(this, "Не удалось открыть внешнюю ссылку", android.widget.Toast.LENGTH_SHORT).show();
        }
        return true;
    }

    private String homeUrl() {
        return BASE_URL + (isAndroidTv ? "?tv=1" : "?app=android");
    }

    private void loadHome() {
        pageLoaded = false;
        mainHandler.removeCallbacks(loadTimeout);
        mainHandler.postDelayed(loadTimeout, 30000);
        webView.loadUrl(homeUrl());
    }

    private void showLoadError() {
        pageLoaded = false;
        mainHandler.removeCallbacks(loadTimeout);
        if (errorPanel != null) errorPanel.setVisibility(View.VISIBLE);
        if (errorPanel != null && errorPanel.getChildCount() > 2) errorPanel.getChildAt(2).requestFocus();
    }

    private void enterImmersiveMode() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && isAndroidTv) enterImmersiveMode();
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getAction() == KeyEvent.ACTION_DOWN && event.getKeyCode() == KeyEvent.KEYCODE_MENU) {
            if (webView != null) { pageLoaded = false; webView.reload(); }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override protected void onResume() {
        super.onResume();
        if (updateManager != null) updateManager.onResume();
    }

    @Override protected void onSaveInstanceState(Bundle outState) {
        if (webView != null) webView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override public void onBackPressed() {
        handleBack(); // Android 6–12; newer releases use the platform callback.
    }

    private void handleBack() {
        if (errorPanel != null && errorPanel.getVisibility() == View.VISIBLE) {
            errorPanel.setVisibility(View.GONE);
            if (webView != null) webView.requestFocus();
            return;
        }
        if (webView != null && pageLoaded) {
            if (webBackPending) return;
            webBackPending = true;
            webView.evaluateJavascript(
                    "(function(){return !!(window.dailyhubHandleBack && window.dailyhubHandleBack());})();",
                    result -> {
                        webBackPending = false;
                        if (isFinishing() || isDestroyed()) return;
                        if (!"true".equals(result)) navigateBackOrExit();
                    });
        } else {
            navigateBackOrExit();
        }
    }

    private void navigateBackOrExit() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else if (Build.VERSION.SDK_INT >= 33) {
            // Match the normal launcher-root Back behavior without recursively
            // invoking the Android 13+ dispatcher.
            if (!isTaskRoot() || !moveTaskToBack(false)) finish();
        } else {
            super.onBackPressed();
        }
    }

    @Override protected void onDestroy() {
        if (Build.VERSION.SDK_INT >= 33 && platformBackCallback != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(platformBackCallback);
            platformBackCallback = null;
        }
        if (updateManager != null) { updateManager.destroy(); updateManager = null; }
        mainHandler.removeCallbacks(loadTimeout);
        if (webView != null) { webView.destroy(); webView = null; }
        super.onDestroy();
    }
}
