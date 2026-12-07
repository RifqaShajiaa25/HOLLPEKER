package com.webdrop.reminders;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Settings;
import org.json.JSONObject;

/** Fires at reminder time and puts the character on screen over whatever app is open. */
public class OverlayReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        Context app = context.getApplicationContext();
        String action = intent.getAction();
        if (!OverlayStore.ACTION_FIRE.equals(action)) {   // phone restarted or app updated: alarms are gone, set them again
            OverlayStore.arm(app);
            return;
        }
        int code = intent.getIntExtra("code", 0);
        if (code == OverlayStore.SNOOZE_CODE) OverlayStore.snoozeFired(app);
        try {
            JSONObject item = new JSONObject(intent.getStringExtra("item"));
            boolean test = item.optString("key").startsWith("test@");
            long late = System.currentTimeMillis() - item.optLong("at", 0);
            if (late > 3 * 60000L) return;                      // phone was off: the app lists it under Alerts instead
            if (MainActivity.visible && !test) return;          // WebDrop is open: the app shows the character itself
            if (!Settings.canDrawOverlays(app)) return;         // no permission: the normal notification still arrives
            OverlayWindow.show(app, item);
        } catch (Exception ignored) { }
    }
}
