package com.tanggalan.fsw;

import android.os.Bundle;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TanggalanUpdatePlugin.class);
        registerPlugin(TanggalanCalendarPlugin.class);
        super.onCreate(savedInstanceState);
        // Default tema terang: ikon status bar gelap agar terbaca.
        // Tema gelap mengubahnya lewat TanggalanUpdate.setStatusBarStyle.
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
                .setAppearanceLightStatusBars(true);
        DynamicDateIconManager.sync(this);
        DateIconMidnightWorker.scheduleNextMidnight(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        DynamicDateIconManager.sync(this);
    }
}
