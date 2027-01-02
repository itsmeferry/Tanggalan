package com.tanggalan.fsw;

import android.content.Intent;
import android.os.Bundle;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;
import com.tanggalan.fsw.widgets.WidgetPrefs;

public class MainActivity extends BridgeActivity {
    private volatile String pendingWidgetAction = null;
    private volatile String pendingWidgetDate = null;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TanggalanUpdatePlugin.class);
        registerPlugin(TanggalanCalendarPlugin.class);
        super.onCreate(savedInstanceState);
        // Default tema terang: ikon status bar gelap agar terbaca.
        // Tema gelap mengubahnya lewat TanggalanUpdate.setStatusBarStyle.
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
                .setAppearanceLightStatusBars(true);
        captureWidgetIntent(getIntent());
        DynamicDateIconManager.sync(this);
        DynamicDateIconManager.applyTaskDescription(this);
        DateIconMidnightWorker.scheduleNextMidnight(this);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureWidgetIntent(intent);
        dispatchWidgetActionIfReady();
    }

    @Override
    public void onResume() {
        super.onResume();
        DynamicDateIconManager.sync(this);
        DynamicDateIconManager.applyTaskDescription(this);
        dispatchWidgetActionIfReady();
    }

    private void captureWidgetIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getStringExtra(WidgetPrefs.EXTRA_WIDGET_ACTION);
        if (action == null || action.trim().isEmpty()) return;
        pendingWidgetAction = action.trim();
        String date = intent.getStringExtra(WidgetPrefs.EXTRA_WIDGET_DATE);
        pendingWidgetDate = date != null ? date.trim() : "";
        // Clear extras so activity recreation does not replay the action.
        intent.removeExtra(WidgetPrefs.EXTRA_WIDGET_ACTION);
        intent.removeExtra(WidgetPrefs.EXTRA_WIDGET_DATE);
    }

    private void dispatchWidgetActionIfReady() {
        if (pendingWidgetAction == null || getBridge() == null || getBridge().getWebView() == null) {
            return;
        }
        final String safeAction = pendingWidgetAction.replaceAll("[^a-zA-Z0-9_-]", "");
        final String safeDate = (pendingWidgetDate != null ? pendingWidgetDate : "")
                .replaceAll("[^0-9-]", "");
        final String js = "window.dispatchEvent(new CustomEvent('tanggalan:widget-action',{detail:{action:'"
                + safeAction + "',date:'" + safeDate + "'}}));";
        getBridge().getWebView().post(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(js, null);
            }
        });
    }

    /** Called by TanggalanUpdatePlugin.consumePendingWidgetAction() on WebView boot. */
    public String[] consumePendingWidgetAction() {
        String action = pendingWidgetAction;
        if (action == null) return null;
        String date = pendingWidgetDate != null ? pendingWidgetDate : "";
        pendingWidgetAction = null;
        pendingWidgetDate = null;
        return new String[]{action, date};
    }
}
