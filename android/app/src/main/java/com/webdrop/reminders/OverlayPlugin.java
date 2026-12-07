package com.webdrop.reminders;

import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

/** JS side: window.Capacitor.Plugins.Overlay — "show the character over other apps" on Android. */
@CapacitorPlugin(name = "Overlay")
public class OverlayPlugin extends Plugin {

    @PluginMethod
    public void status(PluginCall call) {
        Context c = getContext();
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        JSObject r = new JSObject();
        r.put("granted", Settings.canDrawOverlays(c));
        r.put("exact", Build.VERSION.SDK_INT < 31 || (am != null && am.canScheduleExactAlarms()));
        call.resolve(r);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Context c = getContext();
        Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + c.getPackageName()))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { c.startActivity(i); call.resolve(); } catch (Exception e) { call.reject("Could not open settings"); }
    }

    @PluginMethod
    public void sync(PluginCall call) {
        JSArray items = call.getArray("items", new JSArray());
        JSObject payload = call.getObject("payload", new JSObject());
        OverlayStore.save(getContext(), items.toString(), payload.toString());
        call.resolve();
    }

    /** show a sample reminder over other apps in a few seconds */
    @PluginMethod
    public void test(PluginCall call) {
        JSObject item = call.getObject("item");
        JSObject payload = call.getObject("payload");
        if (item == null || payload == null) { call.reject("item and payload are needed"); return; }
        try {
            long at = System.currentTimeMillis() + call.getInt("delay", 5) * 1000L;
            JSONObject it = new JSONObject(item.toString()).put("at", at).put("key", "test@" + at);
            OverlayStore.savePayload(getContext(), payload.toString());
            OverlayStore.set(getContext(), OverlayStore.TEST_CODE, at, it);
            call.resolve();
        } catch (Exception e) { call.reject("Could not schedule the test"); }
    }

    @PluginMethod
    public void drain(PluginCall call) {
        JSONArray q = OverlayStore.drain(getContext());
        JSObject r = new JSObject();
        try { r.put("actions", new JSArray(q.toString())); } catch (Exception e) { r.put("actions", new JSArray()); }
        call.resolve(r);
    }
}
