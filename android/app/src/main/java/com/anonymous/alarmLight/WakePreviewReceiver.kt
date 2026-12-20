package com.anonymous.alarmLight

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Fires the test wake screen a few seconds after the settings button is pressed. */
class WakePreviewReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != WakeScreen.ACTION_PREVIEW) return
        WakeScreen.show(context)
    }
}
