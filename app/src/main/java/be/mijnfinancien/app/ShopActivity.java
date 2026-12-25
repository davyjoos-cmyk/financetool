package be.mijnfinancien.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * delhaize.be in een eigen venster. Je meldt je zelf aan op de website; het script leest alleen op delhaize.be mee met
 * antwoorden waar tickets in zitten. De gegevens en functies van de app zijn vanaf deze pagina niet bereikbaar.
 */
public class ShopActivity extends Activity {
    static volatile String script = "";
    private static final String START = "https://www.delhaize.be/nl";
    private static final Set<String> ORIGINS = new HashSet<>(Arrays.asList("https://delhaize.be", "https://*.delhaize.be"));
    private static final int MAX = 24_000_000;

    private final JSONArray got = new JSONArray();
    private final Handler h = new Handler(Looper.getMainLooper());
    private final Runnable stil = this::finishOk;
    private int size = 0;
    private int seen = 0;
    private boolean vol = false;
    private boolean dead = false;
    private boolean ok = false;
    private int empty = 0;
    private final java.util.LinkedHashSet<String> have = new java.util.LinkedHashSet<>();
    private boolean busy = false;
    private WebView w;
    private TextView info;
    private Button go;

    private static File file(Context c) { return new File(c.getNoBackupFilesDir(), "tickets.json"); }

    private static SharedPreferences tries(Context c) { return c.getSharedPreferences("tickets", MODE_PRIVATE); }

    static void done(Context c) {
        file(c).delete();
        tries(c).edit().clear().apply();
    }

    /** Geeft de opgevangen antwoorden door. Ze blijven staan tot done(), zodat het lezen na een herstart verder kan. */
    static String take(Context c) {
        File f = file(c);
        if (!f.isFile()) return "";
        /* nooit eindeloos opnieuw proberen als het lezen telkens misloopt */
        int n = tries(c).getInt("n", 0);
        if (n >= 6) { done(c); return ""; }
        tries(c).edit().putInt("n", n + 1).commit();
        try (InputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] b = new byte[65536];
            int r;
            while ((r = in.read(b)) > 0) bo.write(b, 0, r);
            return bo.toString("UTF-8");
        } catch (Exception e) {
            return "";
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (script.isEmpty() || !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
                || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            if (!script.isEmpty()) Toast.makeText(this, "Werk eerst ‘Android System WebView’ bij in de Play Store", Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        int p = Math.round(8 * getResources().getDisplayMetrics().density);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFF0A2540);
        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(p, p / 2, p, p / 2);
        Button close = new Button(this);
        close.setText("Sluiten");
        close.setAllCaps(false);
        close.setOnClickListener(v -> finish());
        info = new TextView(this);
        info.setTextColor(0xFFFFFFFF);
        info.setTextSize(14);
        info.setPadding(p * 2, 0, p * 2, p);
        info.setText("Meld je aan en tik op Mijn tickets");
        go = new Button(this);
        go.setText("Ophalen");
        go.setAllCaps(false);
        go.setOnClickListener(v -> collect());
        bar.addView(close);
        bar.addView(new android.view.View(this), new LinearLayout.LayoutParams(0, 1, 1));
        Button mine = new Button(this);
        mine.setText("Mijn tickets");
        mine.setAllCaps(false);
        mine.setOnClickListener(v -> w.evaluateJavascript("(function(){return window.__mfVang?window.__mfVang.naar():0})()", r -> {
            if (!"1".equals(r)) Toast.makeText(this, "Ga eerst naar de startpagina of open je account op de website", Toast.LENGTH_LONG).show();
        }));
        bar.addView(mine);
        bar.addView(go);
        root.addView(bar);
        root.addView(info);

        /* de pagina denkt dat ze zichtbaar blijft, anders vertraagt Android haar zodra je naar een andere app gaat */
        w = new WebView(this) {
            @Override
            protected void onWindowVisibilityChanged(int visibility) {
                super.onWindowVisibilityChanged(busy ? android.view.View.VISIBLE : visibility);
            }
        };
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        w.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !"https".equals(req.getUrl().getScheme());
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (busy) h.postDelayed(ShopActivity.this::resume, 2500);
            }

            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                /* Android stopte de pagina: wat al opgehaald is, toch lezen */
                dead = true;
                if (busy && got.length() > 0) finishOk(); else finish();
                return true;
            }
        });
        WebViewCompat.addWebMessageListener(w, "mfVang", ORIGINS, (view, msg, origin, main, reply) -> message(msg.getData(), origin));
        WebViewCompat.addDocumentStartJavaScript(w, script, ORIGINS);
        root.addView(w, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);
        w.loadUrl(START);
    }

    private void message(String data, Uri origin) {
        if (data == null || isFinishing()) return;
        try {
            JSONObject o = new JSONObject(data);
            String t = o.optString("t");
            if (busy) wait20();
            if ("r".equals(t) || "pdf".equals(t) || "img".equals(t) || "k".equals(t)) {
                if (size + data.length() > MAX) {
                    vol = true;
                    if (busy) finishOk();
                    return;
                }
                size += data.length();
                got.put(o);
                JSONObject m = o.optJSONObject("m");
                if (m != null && m.optInt("r") == 1) have.add(m.optString("d") + "|" + String.format(java.util.Locale.ROOT, "%.2f", m.optDouble("t")));
                if (o.optInt("z") == 1) {
                    seen++;
                    if (!busy) info.setText("Zie je je lijst met tickets? Tik dan op Ophalen");
                }
            } else if ("p".equals(t)) {
                String s = "Ticket " + o.optInt("n") + " van " + o.optInt("m") + " ophalen…";
                info.setText(s);
                if (busy) TicketService.show(this, s);
            } else if ("s".equals(t)) {
                info.setText(o.optString("v"));
            } else if ("leeg".equals(t) && busy && got.length() > 0 && have.size() > 0 && empty < 8) {
                /* de pagina werd herladen: even wachten op de lijst, en zo nodig terug naar Mijn tickets */
                empty++;
                if (empty == 4) w.evaluateJavascript("window.__mfVang&&window.__mfVang.naar()", null);
                else h.postDelayed(this::resume, 2500);
            } else if ("leeg".equals(t) && busy && have.size() > 0) {
                finishOk();
            } else if ("leeg".equals(t) && busy) {
                TicketService.stop(this);
                busy = false;
                h.removeCallbacks(stil);
                go.setEnabled(true);
                info.setText("Nog geen tickets te zien. Meld je aan en tik op Mijn tickets");
            } else if ("klaar".equals(t) && busy) {
                finishOk();
            }
        } catch (Exception ignored) { }
    }

    private void wait20() { h.removeCallbacks(stil); h.postDelayed(stil, 60000); }

    /** Na het herladen van de pagina verdergaan, zonder de tickets die er al zijn. */
    private void resume() {
        if (!busy || isFinishing() || dead) return;
        wait20();
        w.evaluateJavascript("(function(){var v=window.__mfVang;if(!v||v.bezig())return 0;v.ken(" + new JSONArray(have) + ");v.klaar();return 1})()", null);
    }

    private void collect() {
        if (busy) return;
        busy = true;
        go.setEnabled(false);
        empty = 0;
        info.setText("Tickets ophalen…");
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        TicketService.show(this, "Tickets ophalen…");
        wait20();
        w.evaluateJavascript("(function(){if(!window.__mfVang)return 0;window.__mfVang.klaar();return 1})()", r -> { if (!"1".equals(r)) finishOk(); });
    }

    private void finishOk() {
        h.removeCallbacks(stil);
        if (isFinishing() || ok) return;
        if (save()) {
            ok = true;
            setResult(RESULT_OK);
            MainActivity.shopReady();
        } else Toast.makeText(this, "Bewaren lukte niet", Toast.LENGTH_LONG).show();
        finish();
    }

    private boolean save() {
        File f = file(this), tmp = new File(f.getPath() + ".tmp");
        try (FileOutputStream os = new FileOutputStream(tmp)) {
            /* stuk voor stuk wegschrijven: met afbeeldingen erbij kan dit groot zijn */
            os.write(("{\"app\":\"mf-tickets\",\"v\":1,\"vol\":" + vol + ",\"R\":[").getBytes(StandardCharsets.UTF_8));
            for (int i = 0; i < got.length(); i++) {
                if (i > 0) os.write(',');
                os.write(got.getJSONObject(i).toString().getBytes(StandardCharsets.UTF_8));
            }
            os.write("]}".getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            tmp.delete();
            return false;
        }
        tries(this).edit().clear().commit();
        return tmp.renameTo(f);
    }

    /** Ga je weg tijdens het ophalen, dan is alvast bewaard wat er is, voor als Android de app afsluit. */
    @Override
    protected void onStop() {
        super.onStop();
        if (busy && !ok && !isFinishing() && have.size() > 0) save();
    }

    @Override
    public void onBackPressed() {
        if (w != null && w.canGoBack()) w.goBack(); else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        h.removeCallbacksAndMessages(null);
        if (busy && !ok) TicketService.stop(this);
        if (w != null) { ((android.view.ViewGroup) w.getParent()).removeView(w); w.destroy(); }
        super.onDestroy();
    }
}
