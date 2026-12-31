package com.tanggalan.fsw

import android.os.Bundle
import com.getcapacitor.BridgeActivity

/**
 * Capacitor MainActivity with automatic live daily launcher icon sync.
 */
class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        DynamicDateIconManager.sync(this)
        DateIconMidnightWorker.scheduleNextMidnight(this)
    }

    override fun onResume() {
        super.onResume()
        DynamicDateIconManager.sync(this)
    }
}
