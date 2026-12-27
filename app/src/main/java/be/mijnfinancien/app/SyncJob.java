package be.mijnfinancien.app;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;

/**
 * Eén keer per dag beurzen en bank ophalen, ook als de app dicht is. Verwerkt zelf niets: het antwoord wacht tot je de app opent.
 * Uit te schakelen in de Data Hub; dan is er geen taak meer ingepland.
 */
public class SyncJob extends JobService {
    static final int ID = 77010;
    private volatile Thread run;

    private static SharedPreferences sp(Context c) { return c.getSharedPreferences("hub", MODE_PRIVATE); }

    static File file(Context c) { return new File(c.getFilesDir(), "hub_wacht.json"); }

    static JSONObject conf(Context c) { try { return new JSONObject(sp(c).getString("bg", "{}")); } catch (Exception e) { return new JSONObject(); } }

    static boolean on(Context c) { return conf(c).optBoolean("on", false); }

    /** Bewaart wat er opgehaald mag worden en plant de dagelijkse taak in, of schrapt ze. */
    static void set(Context c, String json) {
        sp(c).edit().putString("bg", json).apply();
        try {
            JobScheduler js = c.getSystemService(JobScheduler.class);
            if (js == null) return;
            JSONObject o = new JSONObject(json);
            boolean want = o.optBoolean("on") && (len(o, "ex") > 0 || len(o, "eb") > 0);
            if (!want) { js.cancel(ID); return; }
            if (js.getPendingJob(ID) != null) return;
            js.schedule(new JobInfo.Builder(ID, new ComponentName(c, SyncJob.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setRequiresBatteryNotLow(true).setPersisted(true)
                    .setPeriodic(24 * 3600_000L, 6 * 3600_000L).build());
        } catch (Exception ignored) { }
    }

    private static int len(JSONObject o, String k) { JSONArray a = o.optJSONArray(k); return a == null ? 0 : a.length(); }

    @Override
    public boolean onStartJob(JobParameters p) {
        final JSONObject o = conf(this);
        if (!o.optBoolean("on")) return false;
        run = new Thread(() -> {
            try { work(getApplicationContext(), o); } catch (Exception ignored) { }
            jobFinished(p, false);
        });
        run.start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) { Thread t = run; if (t != null) t.interrupt(); return false; }

    static void work(Context c, JSONObject o) throws Exception {
        JSONObject out = read(c), ex = out.optJSONObject("ex"), eb = out.optJSONObject("eb");
        if (ex == null) ex = new JSONObject();
        if (eb == null) eb = new JSONObject();
        JSONArray X = o.optJSONArray("ex"), B = o.optJSONArray("eb"), S = o.optJSONArray("seen");
        for (int i = 0; X != null && i < X.length() && !Thread.interrupted(); i++) {
            JSONObject r = Exchanges.result(c, X.optString(i), false);
            if (r.optBoolean("ok")) ex.put(X.optString(i), r.put("at", System.currentTimeMillis()));
        }
        HashSet<String> seen = new HashSet<>();
        for (int i = 0; S != null && i < S.length(); i++) seen.add(S.optString(i));
        int nw = 0;
        String from = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.ROOT).format(new java.util.Date(System.currentTimeMillis() - 10L * 86400000L));
        for (int i = 0; B != null && i < B.length() && !Thread.interrupted(); i++) {
            JSONObject a = B.getJSONObject(i);
            try {
                JSONObject r = bank(c, a.optString("u"), from);
                JSONArray tx = r.getJSONArray("tx");
                for (int j = 0; j < tx.length(); j++) if (booked(tx.getJSONObject(j)) && seen.add(a.optString("h") + "|" + key(tx.getJSONObject(j)))) nw++;
                eb.put(a.optString("h"), r.put("at", System.currentTimeMillis()));
            } catch (Exception e) { if (e.getMessage() != null && e.getMessage().startsWith("429")) break; }
        }
        write(c, new JSONObject().put("ex", ex).put("eb", eb));
        if (nw > 0 && nw != sp(c).getInt("bgN", 0)) NotifReceiver.show(c, 77011, nw == 1 ? "1 nieuwe verrichting bij je bank" : nw + " nieuwe verrichtingen bij je bank", "Open de wachtlijst in de Data Hub.");
        sp(c).edit().putInt("bgN", nw).apply();
    }

    static boolean booked(JSONObject t) { String s = t.optString("status", ""); return s.isEmpty() || "BOOK".equals(s); }

    static String key(JSONObject t) {
        String r = t.optString("entry_reference", "");
        if (!r.isEmpty() && !"null".equals(r)) return r;
        JSONObject m = t.optJSONObject("transaction_amount");
        return t.optString("booking_date", "") + "|" + (m == null ? "" : m.optString("amount")) + "|" + t.optString("credit_debit_indicator", "");
    }

    static JSONObject bank(Context c, String u, String from) throws Exception {
        JSONArray all = new JSONArray();
        String ck = "";
        for (int page = 0; page < 40; page++) {
            JSONObject j = get(c, "/accounts/" + u + "/transactions?date_from=" + from + (ck.isEmpty() ? "" : "&continuation_key=" + java.net.URLEncoder.encode(ck, "UTF-8")));
            JSONArray t = j.optJSONArray("transactions");
            for (int i = 0; t != null && i < t.length(); i++) all.put(t.getJSONObject(i));
            ck = j.optString("continuation_key", "");
            if (ck.isEmpty() || "null".equals(ck)) {
                JSONObject r = new JSONObject().put("tx", all);
                try { r.put("bal", get(c, "/accounts/" + u + "/balances").optJSONArray("balances")); } catch (Exception ignored) { }
                return r;
            }
        }
        throw new Exception("te veel pagina's");
    }

    private static JSONObject get(Context c, String path) throws Exception {
        JSONObject r = Bank.call(c, "GET", path, null);
        if (r.optLong("code") != 200) throw new Exception(r.optLong("code") + " " + r.optString("body"));
        return new JSONObject(r.optString("body"));
    }

    /* versleuteld: hier staan verrichtingen in */
    static synchronized JSONObject read(Context c) {
        try (FileInputStream in = new FileInputStream(file(c))) {
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) bo.write(b, 0, n);
            return new JSONObject(Vault.open("hub_wacht", bo.toString("UTF-8")));
        } catch (Exception e) { return new JSONObject(); }
    }

    static synchronized void write(Context c, JSONObject o) throws Exception {
        File f = file(c), t = new File(f.getPath() + ".tmp");
        try (FileOutputStream os = new FileOutputStream(t)) { os.write(Vault.seal("hub_wacht", o.toString()).getBytes(StandardCharsets.UTF_8)); }
        if (!t.renameTo(f)) throw new Exception("bewaren lukte niet");
    }

    static synchronized void clear(Context c) { file(c).delete(); sp(c).edit().putInt("bgN", 0).apply(); }
}
