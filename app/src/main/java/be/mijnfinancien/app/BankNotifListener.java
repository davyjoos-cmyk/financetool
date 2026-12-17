package be.mijnfinancien.app;

import android.app.Notification;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.regex.Pattern;

/** Leest meldingen van bankapps (alleen apps die de gebruiker toestaat) en bewaart ze lokaal voor de app. */
public class BankNotifListener extends NotificationListenerService {
    private static final Pattern AMOUNT = Pattern.compile("(€\\s?-?\\d[\\d.\\s]*[,.]\\d{2})|(-?\\d[\\d.\\s]*[,.]\\d{2}\\s?(€|EUR))");
    private static final Pattern BANKISH = Pattern.compile("revolut|easybanking|bnpp|fortis|keytrade|kbc|belfius|argenta|\\bing\\b|ingbank|bunq|n26|wise|crelan|beobank|vdk|axa", Pattern.CASE_INSENSITIVE);

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            String pkg = sbn.getPackageName();
            if (pkg == null || pkg.equals(getPackageName())) return;
            Notification n = sbn.getNotification();
            if (n == null || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
            Bundle ex = n.extras;
            CharSequence t = ex.getCharSequence(Notification.EXTRA_TITLE);
            CharSequence x = ex.getCharSequence(Notification.EXTRA_BIG_TEXT);
            if (x == null) x = ex.getCharSequence(Notification.EXTRA_TEXT);
            String title = t == null ? "" : t.toString();
            String text = x == null ? "" : x.toString();
            if (!AMOUNT.matcher(title + " " + text).find()) return;

            SharedPreferences sp = getSharedPreferences("bankmeld", MODE_PRIVATE);
            JSONObject apps = new JSONObject(sp.getString("apps", "{}"));
            JSONObject a = apps.optJSONObject(pkg);
            if (a == null) {
                a = new JSONObject();
                String label = pkg;
                try {
                    PackageManager pm = getPackageManager();
                    ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
                    label = pm.getApplicationLabel(ai).toString();
                } catch (Exception ignored) { }
                a.put("l", label);
                a.put("on", BANKISH.matcher(pkg + " " + label).find());
                a.put("n", 0);
            }
            a.put("n", a.optInt("n") + 1);
            apps.put(pkg, a);
            SharedPreferences.Editor ed = sp.edit().putString("apps", apps.toString());
            if (a.optBoolean("on")) {
                JSONArray q = new JSONArray(sp.getString("q", "[]"));
                String id = sbn.getKey() + "|" + sbn.getPostTime();
                for (int i = 0; i < q.length(); i++) if (id.equals(q.getJSONObject(i).optString("id"))) { ed.apply(); return; }
                JSONObject o = new JSONObject();
                o.put("id", id);
                o.put("p", pkg);
                o.put("l", a.optString("l"));
                o.put("t", title);
                o.put("x", text);
                o.put("w", sbn.getPostTime());
                q.put(o);
                while (q.length() > 300) q.remove(0);
                ed.putString("q", q.toString());
            }
            ed.apply();
        } catch (Exception ignored) { }
    }
}
