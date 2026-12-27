package be.mijnfinancien.app;

import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Iterator;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** Saldo's ophalen bij beurzen met alleen-lezen API-sleutels. Geeft een JSON-object {munt: aantal}. */
final class Exchanges {
    private Exchanges() { }

    /** Fout met de HTTP-code erbij: een geweigerde sleutel is iets anders dan een tijdelijke storing. */
    static final class HttpErr extends Exception {
        final int code;
        HttpErr(int code, String m) { super(m); this.code = code; }
    }

    static boolean known(String n) { return "kucoin".equals(n) || "bitvavo".equals(n) || "kraken".equals(n) || "revolutx".equals(n); }

    static byte[] hmac(String alg, byte[] key, byte[] data) throws Exception {
        Mac m = Mac.getInstance(alg);
        m.init(new SecretKeySpec(key, alg));
        return m.doFinal(data);
    }

    static String hex(byte[] b) {
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02x", x));
        return s.toString();
    }

    static String http(String method, String url, String[] headers, String body) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setRequestMethod(method);
        c.setConnectTimeout(15000);
        c.setReadTimeout(15000);
        c.setRequestProperty("User-Agent", "MijnFinancien");
        for (int i = 0; i + 1 < headers.length; i += 2) c.setRequestProperty(headers[i], headers[i + 1]);
        if (body != null) {
            c.setDoOutput(true);
            try (OutputStream os = c.getOutputStream()) { os.write(body.getBytes(StandardCharsets.UTF_8)); }
        }
        int code = c.getResponseCode();
        InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        if (in != null) {
            byte[] buf = new byte[16384];
            int r;
            while ((r = in.read(buf)) > 0) bo.write(buf, 0, r);
            in.close();
        }
        c.disconnect();
        String s = bo.toString("UTF-8");
        if (code >= 400) throw new HttpErr(code, "HTTP " + code + ": " + (s.length() > 160 ? s.substring(0, 160) : s));
        return s;
    }

    static void add(JSONObject out, String cur, double q) throws Exception {
        if (q <= 0 || cur == null || cur.isEmpty()) return;
        out.put(cur, out.optDouble(cur, 0) + q);
    }

    static JSONObject kucoin(String key, String secret, String pass) throws Exception {
        String ts = String.valueOf(System.currentTimeMillis());
        String ep = "/api/v1/accounts";
        String sign = Base64.encodeToString(hmac("HmacSHA256", secret.getBytes(StandardCharsets.UTF_8), (ts + "GET" + ep).getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP);
        String pp = Base64.encodeToString(hmac("HmacSHA256", secret.getBytes(StandardCharsets.UTF_8), pass.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP);
        JSONObject r = new JSONObject(http("GET", "https://api.kucoin.com" + ep, new String[]{"KC-API-KEY", key, "KC-API-SIGN", sign, "KC-API-TIMESTAMP", ts, "KC-API-PASSPHRASE", pp, "KC-API-KEY-VERSION", "2"}, null));
        if (!"200000".equals(r.optString("code"))) throw new Exception(r.optString("msg", "KuCoin weigerde"));
        JSONArray d = r.optJSONArray("data");
        JSONObject out = new JSONObject();
        for (int i = 0; d != null && i < d.length(); i++) {
            JSONObject a = d.getJSONObject(i);
            add(out, a.optString("currency").toUpperCase(), a.optDouble("balance", 0));
        }
        return out;
    }

    static String BV = "https://api.bitvavo.com";

    static String bvGet(String key, String secret, String path) throws Exception {
        String ts = String.valueOf(System.currentTimeMillis());
        String sign = hex(hmac("HmacSHA256", secret.getBytes(StandardCharsets.UTF_8), (ts + "GET" + path).getBytes(StandardCharsets.UTF_8)));
        return http("GET", BV + path, new String[]{"Bitvavo-Access-Key", key, "Bitvavo-Access-Signature", sign, "Bitvavo-Access-Timestamp", ts, "Bitvavo-Access-Window", "10000"}, null);
    }

    static JSONObject bitvavo(String key, String secret) throws Exception {
        JSONArray d = new JSONArray(bvGet(key, secret, "/v2/balance"));
        JSONObject out = new JSONObject();
        for (int i = 0; i < d.length(); i++) {
            JSONObject a = d.getJSONObject(i);
            add(out, a.optString("symbol").toUpperCase(), a.optDouble("available", 0) + a.optDouble("inOrder", 0));
        }
        return out;
    }

    static String krakenCode(String k) {
        String c = k.toUpperCase();
        int dot = c.indexOf('.');
        if (dot > 0) c = c.substring(0, dot);
        if (c.length() == 4 && (c.startsWith("X") || c.startsWith("Z"))) c = c.substring(1);
        if (c.equals("XBT")) c = "BTC";
        if (c.equals("XDG")) c = "DOGE";
        return c;
    }

    static JSONObject kraken(String key, String secret) throws Exception {
        String path = "/0/private/Balance";
        String nonce = String.valueOf(System.currentTimeMillis() * 1000);
        String post = "nonce=" + nonce;
        byte[] sha = MessageDigest.getInstance("SHA-256").digest((nonce + post).getBytes(StandardCharsets.UTF_8));
        byte[] msg = new byte[path.length() + sha.length];
        System.arraycopy(path.getBytes(StandardCharsets.UTF_8), 0, msg, 0, path.length());
        System.arraycopy(sha, 0, msg, path.length(), sha.length);
        String sign = Base64.encodeToString(hmac("HmacSHA512", Base64.decode(secret, Base64.DEFAULT), msg), Base64.NO_WRAP);
        JSONObject r = new JSONObject(http("POST", "https://api.kraken.com" + path, new String[]{"API-Key", key, "API-Sign", sign, "Content-Type", "application/x-www-form-urlencoded"}, post));
        JSONArray err = r.optJSONArray("error");
        if (err != null && err.length() > 0) throw new Exception(err.optString(0));
        JSONObject res = r.optJSONObject("result");
        JSONObject out = new JSONObject();
        if (res != null) {
            Iterator<String> it = res.keys();
            while (it.hasNext()) { String k = it.next(); add(out, krakenCode(k), res.optDouble(k, 0)); }
        }
        return out;
    }

    /* Revolut X: Ed25519-ondertekende verzoeken (alleen lezen: saldo en eigen trades). */
    static String RX = "https://revx.revolut.com";

    static byte[] rxSeed(String pem) {
        String b = pem.replaceAll("-----[A-Z ]+-----", "").replaceAll("\\s", "");
        byte[] der = Base64.decode(b, Base64.DEFAULT);
        if (der.length <= 32) return der;
        byte[] seed = new byte[32];
        System.arraycopy(der, der.length - 32, seed, 0, 32);
        return seed;
    }

    static String rxGet(String key, String pem, String path, String query) throws Exception {
        String ts = String.valueOf(System.currentTimeMillis());
        byte[] msg = (ts + "GET" + path + query).getBytes(StandardCharsets.UTF_8);
        org.bouncycastle.crypto.signers.Ed25519Signer sg = new org.bouncycastle.crypto.signers.Ed25519Signer();
        sg.init(true, new org.bouncycastle.crypto.params.Ed25519PrivateKeyParameters(rxSeed(pem), 0));
        sg.update(msg, 0, msg.length);
        String sig = Base64.encodeToString(sg.generateSignature(), Base64.NO_WRAP);
        return http("GET", RX + path + (query.isEmpty() ? "" : "?" + query), new String[]{"X-Revx-API-Key", key, "X-Revx-Timestamp", ts, "X-Revx-Signature", sig, "Accept", "application/json"}, null);
    }

    /** Zoals rxGet, maar probeert een tijdelijke storing nog twee keer. */
    static String rxTry(String key, String pem, String path, String query) throws Exception {
        for (int i = 0; ; i++) {
            try { return rxGet(key, pem, path, query); }
            catch (HttpErr e) { if (i >= 2 || !(e.code == 408 || e.code == 429 || e.code >= 500)) throw e; }
            catch (java.io.IOException e) { if (i >= 2) throw e; }
            Thread.sleep(i == 0 ? 1000 : 4000);
        }
    }

    /**
     * Saldi en eigen trades. De trades zijn alles of niets: valt er één pagina weg, dan geeft dit geen trades terug maar _trErr,
     * en blijft de startdatum staan (_next ontbreekt). De volgende keer wordt dezelfde periode opnieuw gelezen.
     */
    static JSONObject revolutx(String key, String pem, long since, JSONArray coins) throws Exception {
        String raw = rxTry(key, pem, "/api/1.0/balances", "");
        JSONArray d = raw.trim().startsWith("[") ? new JSONArray(raw) : new JSONObject(raw).optJSONArray("data");
        JSONObject out = new JSONObject();
        long now = System.currentTimeMillis();
        if (since <= 0) since = now - 365L * 86400000L;
        /* ook munten die je vroeger had en intussen volledig verkocht */
        java.util.TreeSet<String> all = new java.util.TreeSet<>();
        for (int i = 0; coins != null && i < coins.length(); i++) all.add(coins.optString(i));
        for (int i = 0; d != null && i < d.length(); i++) {
            JSONObject a = d.getJSONObject(i);
            String cur = a.optString("currency").toUpperCase();
            double tot = a.has("total") ? a.optDouble("total", 0) : a.optDouble("available", 0) + a.optDouble("reserved", 0);
            add(out, cur, tot);
            if (tot > 0) all.add(cur);
        }
        all.remove("EUR");
        all.remove("");
        try {
            JSONArray tr = new JSONArray(), skip = new JSONArray();
            for (String cur : all) if (!rxTrades(key, pem, cur, since, now, tr) && !"USD GBP CHF USDC USDT".contains(cur)) skip.put(cur);
            out.put("_tr", tr);
            if (skip.length() > 0) out.put("_skip", skip);
            out.put("_next", new JSONObject().put("since", now - 2L * 86400000L).put("coins", new JSONArray(all)));
        } catch (Exception e) {
            out.put("_trErr", e instanceof java.io.IOException ? "de verbinding viel weg" : String.valueOf(e.getMessage()));
        }
        return out;
    }

    /** false als de beurs dit muntpaar tegen euro niet kent. */
    static boolean rxTrades(String key, String pem, String cur, long since, long now, JSONArray tr) throws Exception {
        for (long s = since; s < now; s += 30L * 86400000L) {
            long e = Math.min(now, s + 30L * 86400000L - 1);
            String cursor = "";
            for (int page = 0; ; page++) {
                if (page >= 200) throw new Exception("te veel trades in één maand voor " + cur);
                String q = "start_date=" + s + "&end_date=" + e + "&limit=100" + (cursor.isEmpty() ? "" : "&cursor=" + java.net.URLEncoder.encode(cursor, "UTF-8"));
                JSONObject r;
                try { r = new JSONObject(rxTry(key, pem, "/api/1.0/trades/private/" + cur + "-EUR", q)); }
                catch (HttpErr x) {
                    /* dit muntpaar bestaat niet tegen euro: er zijn dus geen trades om te missen */
                    if (page == 0 && s == since && (x.code == 400 || x.code == 404 || x.code == 422)) return false;
                    throw x;
                }
                JSONArray t = r.optJSONArray("data");
                for (int j = 0; t != null && j < t.length(); j++) {
                    JSONObject x = t.getJSONObject(j);
                    tr.put(new JSONObject().put("c", cur).put("id", x.optString("tid")).put("t", x.optLong("tdt")).put("p", x.optString("p")).put("q", x.optString("q")).put("s", x.optString("s")));
                }
                JSONObject md = r.optJSONObject("metadata");
                cursor = md != null ? md.optString("next_cursor", "") : "";
                if (cursor.isEmpty() || cursor.equals("null") || t == null || t.length() == 0) break;
            }
        }
        return true;
    }

    /** Volledige geschiedenis van Bitvavo, voor de kostprijs. Alles of niets. */
    static JSONArray bitvavoHist(String key, String secret) throws Exception {
        JSONArray out = new JSONArray();
        for (int page = 1; page <= 500; page++) {
            JSONObject r = new JSONObject(bvGet(key, secret, "/v2/account/history?page=" + page + "&maxItems=100"));
            JSONArray L = r.optJSONArray("items");
            for (int i = 0; L != null && i < L.length(); i++) {
                JSONObject x = L.getJSONObject(i), o = new JSONObject();
                for (String f : new String[]{"transactionId", "executedAt", "type", "priceCurrency", "priceAmount", "sentCurrency", "sentAmount", "receivedCurrency", "receivedAmount", "feesCurrency", "feesAmount"}) o.put(f, x.optString(f));
                out.put(o);
            }
            if (L == null || L.length() == 0 || page >= r.optLong("totalPages", 1)) return out;
        }
        throw new Exception("te veel verrichtingen");
    }

    /** Ophalen met de bewaarde sleutel; geeft altijd een antwoord, ook bij een fout. */
    static JSONObject result(android.content.Context c, String name, boolean full) {
        JSONObject res = new JSONObject();
        try {
            res.put("n", name);
            if (full) res.put("full", true);
            if (!known(name) || !Vault.has(c, name)) throw new Exception("niet gekoppeld");
            JSONObject k = new JSONObject(Vault.read(c, name));
            if (full) { k.remove("since"); k.put("full", true); }
            JSONObject bal = fetch(name, k);
            for (String[] m : new String[][]{{"_next", "next"}, {"_trErr", "trErr"}, {"_skip", "skip"}, {"_hist", "hist"}}) if (bal.has(m[0])) { res.put(m[1], bal.get(m[0])); bal.remove(m[0]); }
            res.put("bal", bal);
            res.put("ok", true);
        } catch (Exception e) {
            try {
                boolean bad = "SLEUTEL_ONLEESBAAR".equals(e.getMessage());
                res.put("ok", false);
                if (e instanceof HttpErr) res.put("code", ((HttpErr) e).code);
                if (bad) res.put("code", 401);
                res.put("err", bad ? "de sleutel op dit toestel is niet meer leesbaar, koppel opnieuw" : e instanceof java.io.IOException ? "geen verbinding met de beurs" : String.valueOf(e.getMessage()));
            } catch (Exception ignored) { }
        }
        return res;
    }

    static JSONObject fetch(String name, JSONObject k) throws Exception {
        switch (name) {
            case "revolutx": return revolutx(k.optString("key"), k.optString("secret"), k.optLong("since", 0), k.optJSONArray("coins"));
            case "kucoin": return kucoin(k.optString("key"), k.optString("secret"), k.optString("pass"));
            case "bitvavo": {
                JSONObject b = bitvavo(k.optString("key"), k.optString("secret"));
                if (k.has("full")) b.put("_hist", bitvavoHist(k.optString("key"), k.optString("secret")));
                return b;
            }
            case "kraken": return kraken(k.optString("key"), k.optString("secret"));
            default: throw new Exception("Onbekende beurs");
        }
    }
}
