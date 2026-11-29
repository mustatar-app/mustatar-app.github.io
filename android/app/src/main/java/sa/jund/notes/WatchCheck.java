package sa.jund.notes;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.SystemClock;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/* "Keep looking and tell me": the server checks the web every few hours. Every ~2 hours (when the phone allows) the
   Android app asks the server whether anything new was found, and shows a notification. Nothing is sent but the
   app's own random device number. */
public class WatchCheck extends BroadcastReceiver {
    static final String ACTION = "sa.jund.notes.WATCH_CHECK";
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("mustatar-watch", Context.MODE_PRIVATE); }

    static void set(Context c, String base, String dev) {
        if (base == null || !base.startsWith("https://") || dev == null || !dev.matches("[a-f0-9]{32}")) return;
        prefs(c).edit().putString("base", base.replaceAll("/+$", "")).putString("dev", dev).apply();
        schedule(c);
    }

    static void schedule(Context c) {
        if (prefs(c).getString("dev", null) == null) return;
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, 7401, new Intent(c, WatchCheck.class).setAction(ACTION), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long every = 2 * AlarmManager.INTERVAL_HOUR;
        am.setInexactRepeating(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + 15 * 60_000L, every, pi);
    }

    @Override public void onReceive(Context c, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) { schedule(c); return; }
        final PendingResult done = goAsync();
        new Thread(() -> {
            try { check(c); } catch (Exception ignored) {} finally { done.finish(); }
        }).start();
    }

    private static void check(Context c) throws Exception {
        SharedPreferences p = prefs(c);
        String base = p.getString("base", null), dev = p.getString("dev", null);
        if (base == null || dev == null) return;
        long since = p.getLong("since", System.currentTimeMillis() - 86400_000L);
        HttpURLConnection con = (HttpURLConnection) new URL(base + "/watch/list?dev=" + dev + "&since=" + since).openConnection();
        con.setConnectTimeout(15000); con.setReadTimeout(20000);
        if (con.getResponseCode() != 200) return;
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (InputStream in = con.getInputStream()) { byte[] b = new byte[8192]; int n; while ((n = in.read(b)) > 0) out.write(b, 0, n); }
        JSONObject j = new JSONObject(out.toString("UTF-8"));
        JSONArray found = j.optJSONArray("found");
        if (found == null || found.length() == 0) return;
        long newest = since;
        for (int i = 0; i < found.length(); i++) {
            JSONObject f = found.getJSONObject(i);
            newest = Math.max(newest, f.optLong("at"));
            String head = f.optString("headline", ""), q = f.optString("q", "");
            String title = "🔎 " + (head.isEmpty() ? q : head);
            if (title.length() > 110) title = title.substring(0, 110) + "…";
            String body = f.optString("text", "");
            if (body.length() > 400) body = body.substring(0, 400) + "…";
            ReminderReceiver.notify(c, "watch-" + f.optString("id"), title, body, "watch", "assistant");
        }
        p.edit().putLong("since", newest).apply();
    }
}
