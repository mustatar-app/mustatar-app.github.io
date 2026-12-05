package sa.jund.notes;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

public class ReminderReceiver extends BroadcastReceiver {
    private static final String CHANNEL = "mustatar-reminders";
    // prayer times: a gentle vibration and no sound (Junaid: "vibrate gently, no sound")
    private static final String PRAYER = "mustatar-prayer-v1";
    private static final long[] GENTLE = {0, 90, 140, 90};
    private static final String ALARM = "sa.jund.notes.DELIVER_REMINDERS";
    private static final long GRACE = 3 * 60 * 60_000L;

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("mustatar-reminders", Context.MODE_PRIVATE);
    }

    static boolean exact(Context context) {
        return Build.VERSION.SDK_INT < 31 || context.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    static boolean notifications(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 24 && !manager.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    static JSONObject status(Context context) throws org.json.JSONException {
        return new JSONObject().put("notifications", notifications(context)).put("exact", exact(context));
    }

    static void replace(Context context, JSONArray items) {
        if (items.length() > 1000) return;
        preferences(context).edit().putString("items", items.toString()).apply();
        schedule(context);
    }

    static void schedule(Context context) { check(context, false, null); }

    static void test(Context context) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        set(context, alarms, System.currentTimeMillis() + 5000, alarm(context, 1));
    }

    @Override public void onReceive(Context context, Intent intent) {
        if (ALARM.equals(intent.getAction()) && intent.getBooleanExtra("test", false)) {
            notify(context, "test", "Mustatar", "Test reminder · إشعار تجريبي", "", "");
            return;
        }
        java.util.List<String[]> says = new java.util.ArrayList<>();
        check(context, ALARM.equals(intent.getAction()), says);
        if (says.isEmpty()) return;
        // a spoken notice («باقي على أذان العصر عشر دقائق»): the receiver stays alive until it has been said
        PendingResult result = goAsync();
        speak(context, says.get(0)[0], says.get(0)[1], result::finish);
    }

    /** Says a short sentence with the phone's own voice (text-to-speech); done runs once, when finished or after 9 s. */
    static void speak(Context context, String text, String lang, Runnable done) {
        Context app = context.getApplicationContext();
        java.util.concurrent.atomic.AtomicBoolean over = new java.util.concurrent.atomic.AtomicBoolean(false);
        android.speech.tts.TextToSpeech[] holder = new android.speech.tts.TextToSpeech[1];
        Runnable finish = () -> {
            if (!over.compareAndSet(false, true)) return;
            try { if (holder[0] != null) holder[0].shutdown(); } catch (Exception ignored) {}
            if (done != null) done.run();
        };
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(finish, 9000);
        try {
            holder[0] = new android.speech.tts.TextToSpeech(app, status -> {
                android.speech.tts.TextToSpeech t = holder[0];
                if (status != android.speech.tts.TextToSpeech.SUCCESS || t == null) { finish.run(); return; }
                Locale locale = new Locale(lang == null || lang.isEmpty() ? "en" : lang);
                if (t.isLanguageAvailable(locale) < android.speech.tts.TextToSpeech.LANG_AVAILABLE) { finish.run(); return; }   // no voice for it: the notification is enough
                t.setLanguage(locale);
                t.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
                    @Override public void onStart(String id) {}
                    @Override public void onDone(String id) { finish.run(); }
                    @Override public void onError(String id) { finish.run(); }
                });
                android.os.Bundle params = new android.os.Bundle();
                params.putInt(android.speech.tts.TextToSpeech.Engine.KEY_PARAM_STREAM, android.media.AudioManager.STREAM_NOTIFICATION);   // silent mode stays silent
                t.speak(text, android.speech.tts.TextToSpeech.QUEUE_FLUSH, params, "mustatar-say");
            });
        } catch (Exception e) { finish.run(); }
    }

    private static PendingIntent alarm(Context context, int request) {
        Intent i = new Intent(context, ReminderReceiver.class).setAction(ALARM).putExtra("test", request == 1);
        return PendingIntent.getBroadcast(context, request, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void set(Context context, AlarmManager alarms, long at, PendingIntent intent) {
        if (exact(context)) {
            try {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent);
                return;
            } catch (SecurityException ignored) {}
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent);
    }

    private static void check(Context context, boolean deliver, java.util.List<String[]> says) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent pending = alarm(context, 0);
        if (!notifications(context)) { alarms.cancel(pending); return; }
        SharedPreferences prefs = preferences(context);
        long now = System.currentTimeMillis(), next = Long.MAX_VALUE;
        try {
            JSONArray items = new JSONArray(prefs.getString("items", "[]"));
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.optJSONObject(i);
                if (item == null) continue;
                String id = item.optString("id"), title = item.optString("title");
                if (id.isEmpty() || title.isEmpty()) continue;
                String key = "fired:" + id;
                long previous = prefs.getLong(key, 0);
                long due = nextDue(item, now - GRACE, previous);
                if (deliver && due <= now) {
                    // a prayer time that came while the phone was off long ago is not worth a buzz
                    if (!"prayer".equals(item.optString("kind")) || now - due < 20 * 60_000L) {
                        // a reminder chosen to "ring like an alarm": the alarm rings (its own sound, until stopped), not one short sound
                        if (item.optBoolean("alarm") && now - due < 30 * 60_000L) {
                            JSONObject o = item.optJSONObject("o");
                            String body = item.optString("body");
                            AlarmClock.ring(context, body.isEmpty() ? title : title + " · " + body, o == null ? new JSONObject() : o);
                        } else notify(context, id, title, item.optString("body"), item.optString("kind"), item.optString("view"));
                        if (says != null && !item.optString("say").isEmpty() && now - due < 5 * 60_000L) says.add(new String[]{ item.optString("say"), item.optString("lang") });
                    }
                    prefs.edit().putLong(key, due).apply();
                    due = nextDue(item, now - GRACE, due);
                }
                next = Math.min(next, due);
            }
        } catch (org.json.JSONException ignored) {}
        if (next == Long.MAX_VALUE) alarms.cancel(pending);
        else set(context, alarms, Math.max(now + 500, next), pending);
    }

    static long nextDue(JSONObject item, long earliest, long previous) {
        long at = item.optLong("at", 0);
        long after = Math.max(earliest, previous + 1);
        if (at > 0) return at >= after ? at : Long.MAX_VALUE;
        String[] date = item.optString("date").split("-"), time = item.optString("time").split(":");
        if (date.length != 3 || time.length != 2) return Long.MAX_VALUE;
        int every = item.optInt("every"), lead = item.optInt("lead");
        if ((every != 0 && every != 1 && every != 7) || lead < 0 || lead > 10080) return Long.MAX_VALUE;
        Calendar day = Calendar.getInstance();
        try {
            day.clear();
            day.setLenient(false);
            day.set(Integer.parseInt(date[0]), Integer.parseInt(date[1]) - 1, Integer.parseInt(date[2]),
                Integer.parseInt(time[0]), Integer.parseInt(time[1]));
            long due = day.getTimeInMillis() - lead * 60_000L;
            if (every > 0 && due < after) {
                // Jump close to today first, then advance by calendar days to keep the local time across DST.
                long periods = Math.max(0, (after - due) / (every * 86_400_000L) - 1);
                day.add(Calendar.DAY_OF_MONTH, (int) Math.min(Integer.MAX_VALUE, periods * every));
            }
            JSONArray skip = item.optJSONArray("skip");
            int attempts = (skip == null ? 0 : skip.length()) + 4;
            for (int i = 0; i < attempts; i++) {
                due = day.getTimeInMillis() - lead * 60_000L;
                String dateKey = String.format(Locale.ROOT, "%04d-%02d-%02d", day.get(Calendar.YEAR),
                    day.get(Calendar.MONTH) + 1, day.get(Calendar.DAY_OF_MONTH));
                boolean excluded = false;
                if (skip != null) for (int j = 0; j < skip.length(); j++) {
                    if (dateKey.equals(skip.optString(j))) { excluded = true; break; }
                }
                if (!excluded && due >= after) return due;
                if (every == 0) break;
                day.add(Calendar.DAY_OF_MONTH, every);
            }
        } catch (IllegalArgumentException ignored) {}
        return Long.MAX_VALUE;
    }

    static void channels(Context context) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Mustatar reminders", NotificationManager.IMPORTANCE_HIGH));
        NotificationChannel p = new NotificationChannel(PRAYER, "Prayer times (gentle vibration)", NotificationManager.IMPORTANCE_DEFAULT);
        p.setDescription("A soft vibration at each prayer time. No sound.");
        p.setSound(null, null);
        p.enableVibration(true);
        p.setVibrationPattern(GENTLE);
        manager.createNotificationChannel(p);
    }

    static void notify(Context context, String tag, String title, String body, String kind, String view) {
        if (!notifications(context)) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        boolean prayer = "prayer".equals(kind);
        channels(context);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(context, prayer ? PRAYER : CHANNEL) : new Notification.Builder(context);
        // tapping opens the right place: the calendar for reminders, Today for a brief or a prayer
        String where = view != null && view.matches("[a-z]{3,20}") ? view : prayer || "brief".equals(kind) ? "assistant" : "calendar";
        Intent open = new Intent(context, MainActivity.class).setAction(Intent.ACTION_VIEW)
            .setData(Uri.parse("https://mustatar.dawajund.workers.dev/?view=" + where));
        PendingIntent tap = PendingIntent.getActivity(context, Math.abs(tag.hashCode() % 100000), open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        builder.setSmallIcon(R.drawable.ic_stat_mustatar).setContentTitle(title).setContentText(body).setAutoCancel(true).setContentIntent(tap)
            .setStyle(new Notification.BigTextStyle().bigText(body));
        builder.setColor(0xFF1A6FD8).setCategory(prayer ? Notification.CATEGORY_REMINDER : Notification.CATEGORY_EVENT);
        if (prayer && Build.VERSION.SDK_INT >= 26) builder.setTimeoutAfter(30 * 60_000L);
        if (Build.VERSION.SDK_INT < 26) {
            if (prayer) builder.setPriority(Notification.PRIORITY_DEFAULT).setSound(null).setVibrate(GENTLE);
            else builder.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        }
        try { manager.notify(tag, 0, builder.build()); } catch (SecurityException ignored) {}
    }
}
