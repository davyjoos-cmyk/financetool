package be.mijnfinancien.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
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
    private boolean busy = false;
    private WebView w;
    private TextView info;
    private Button go;

    private static File file(Context c) { return new File(c.getCacheDir(), "tickets.json"); }

    /** Geeft de opgevangen antwoorden één keer door en wist ze. */
    static String take(Context c) {
        File f = file(c);
        if (!f.isFile()) return "";
        try (InputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] b = new byte[65536];
            int r;
            while ((r = in.read(b)) > 0) bo.write(b, 0, r);
            return bo.toString("UTF-8");
        } catch (Exception e) {
            return "";
        } finally {
            f.delete();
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

        w = new WebView(this);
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
                if (o.optInt("z") == 1) {
                    seen++;
                    if (!busy) info.setText("Zie je je lijst met tickets? Tik dan op Ophalen");
                }
            } else if ("p".equals(t)) {
                info.setText("Ticket " + o.optInt("n") + " van " + o.optInt("m") + " ophalen…");
            } else if ("s".equals(t)) {
                info.setText(o.optString("v"));
            } else if ("leeg".equals(t) && busy) {
                busy = false;
                h.removeCallbacks(stil);
                go.setEnabled(true);
                info.setText("Nog geen tickets te zien. Meld je aan en tik op Mijn tickets");
            } else if ("klaar".equals(t) && busy) {
                finishOk();
            }
        } catch (Exception ignored) { }
    }

    private void wait20() { h.removeCallbacks(stil); h.postDelayed(stil, 20000); }

    private void collect() {
        if (busy) return;
        busy = true;
        go.setEnabled(false);
        info.setText("Tickets ophalen…");
        wait20();
        w.evaluateJavascript("(function(){if(!window.__mfVang)return 0;window.__mfVang.klaar();return 1})()", r -> { if (!"1".equals(r)) finishOk(); });
    }

    private void finishOk() {
        h.removeCallbacks(stil);
        if (isFinishing()) return;
        try (FileOutputStream os = new FileOutputStream(file(this))) {
            /* stuk voor stuk wegschrijven: met afbeeldingen erbij kan dit groot zijn */
            os.write(("{\"app\":\"mf-tickets\",\"v\":1,\"vol\":" + vol + ",\"R\":[").getBytes(StandardCharsets.UTF_8));
            for (int i = 0; i < got.length(); i++) {
                if (i > 0) os.write(',');
                os.write(got.getJSONObject(i).toString().getBytes(StandardCharsets.UTF_8));
            }
            os.write("]}".getBytes(StandardCharsets.UTF_8));
            setResult(RESULT_OK);
        } catch (Exception e) {
            Toast.makeText(this, "Bewaren lukte niet", Toast.LENGTH_LONG).show();
        }
        finish();
    }

    @Override
    public void onBackPressed() {
        if (w != null && w.canGoBack()) w.goBack(); else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        h.removeCallbacks(stil);
        if (w != null) { ((android.view.ViewGroup) w.getParent()).removeView(w); w.destroy(); }
        super.onDestroy();
    }
}
