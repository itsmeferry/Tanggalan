package com.tanggalan.fsw;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TanggalanUpdatePlugin.class);
        super.onCreate(savedInstanceState);
        DynamicDateIconManager.sync(this);
        DateIconMidnightWorker.scheduleNextMidnight(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        DynamicDateIconManager.sync(this);
    }
}
