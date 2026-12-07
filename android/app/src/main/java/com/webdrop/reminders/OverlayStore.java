package com.webdrop.reminders;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationManagerCompat;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Keeps the upcoming reminders, arms an exact alarm for each one, and queues
 *  Done / Snooze taps made on the overlay until the app is opened again. */
final class OverlayStore {
    static final String ACTION_FIRE = "com.webdrop.reminders.OVERLAY_FIRE";
    static final int MAX = 60, BASE = 7000, TEST_CODE = 7998, SNOOZE_CODE = 7999;
    private static final String PREFS = "wd_overlay";

    private OverlayStore() {}

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static synchronized void save(Context c, String items, String payload) {
        prefs(c).edit().putString("items", items).putString("payload", payload).apply();
        arm(c);
    }

    static synchronized void savePayload(Context c, String payload) { prefs(c).edit().putString("payload", payload).apply(); }

    static JSONObject payload(Context c) {
        try { return new JSONObject(prefs(c).getString("payload", "{}")); } catch (JSONException e) { return new JSONObject(); }
    }

    /** (re)arm one alarm per upcoming reminder, plus a pending overlay snooze */
    static synchronized void arm(Context c) {
        for (int i = 0; i < MAX; i++) cancel(c, BASE + i);
        long now = System.currentTimeMillis();
        try {
            JSONArray items = new JSONArray(prefs(c).getString("items", "[]"));
            for (int i = 0; i < items.length() && i < MAX; i++) {
                JSONObject it = items.getJSONObject(i);
                long at = it.optLong("at", 0);
                if (at > now) set(c, BASE + i, at, it);
            }
            String sn = prefs(c).getString("snooze", null);
            if (sn != null) {
                JSONObject it = new JSONObject(sn);
                if (it.optLong("at", 0) > now) set(c, SNOOZE_CODE, it.optLong("at"), it);
                else prefs(c).edit().remove("snooze").apply();
            }
        } catch (JSONException ignored) { }
    }

    private static Intent intent(Context c, int code) {
        return new Intent(c, OverlayReceiver.class).setAction(ACTION_FIRE).putExtra("code", code);
    }

    static void set(Context c, int code, long at, JSONObject item) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = PendingIntent.getBroadcast(c, code, intent(c, code).putExtra("item", item.toString()),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    }

    static void cancel(Context c, int code) {
        PendingIntent pi = PendingIntent.getBroadcast(c, code, intent(c, code), PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (pi == null) return;
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(pi);
        pi.cancel();
    }

    static synchronized void snoozeFired(Context c) { prefs(c).edit().remove("snooze").apply(); }

    /** Done / Snooze tapped on the overlay */
    static synchronized void record(Context c, String action, JSONObject item) {
        if (!"done".equals(action) && !"snooze".equals(action)) return;
        try {
            long now = System.currentTimeMillis();
            JSONObject e = new JSONObject().put("action", action).put("item", item).put("t", now);
            if ("snooze".equals(action) && !item.optString("key").startsWith("test@")) {
                int mins = payload(c).optJSONObject("settings") != null ? payload(c).optJSONObject("settings").optInt("snooze", 10) : 10;
                long at = now + Math.max(1, Math.min(240, mins)) * 60000L;
                e.put("snoozeAt", at);
                JSONObject again = new JSONObject(item.toString()).put("at", at).put("key", "snz@" + at);
                again.remove("nid");
                prefs(c).edit().putString("snooze", again.toString()).apply();
                set(c, SNOOZE_CODE, at, again);
            }
            JSONArray q = new JSONArray(prefs(c).getString("actions", "[]"));
            q.put(e);
            while (q.length() > 100) q.remove(0);
            prefs(c).edit().putString("actions", q.toString()).apply();
            int nid = item.optInt("nid", 0);   // the matching phone notification is no longer needed
            if (nid > 0) NotificationManagerCompat.from(c).cancel(nid);
        } catch (JSONException ignored) { }
    }

    /** hand the queued taps to the app; from now on the app owns any snooze */
    static synchronized JSONArray drain(Context c) {
        JSONArray q;
        try { q = new JSONArray(prefs(c).getString("actions", "[]")); } catch (JSONException e) { q = new JSONArray(); }
        prefs(c).edit().remove("actions").remove("snooze").apply();
        cancel(c, SNOOZE_CODE);
        return q;
    }
}
