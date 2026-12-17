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
        if (code >= 400) throw new Exception("HTTP " + code + ": " + (s.length() > 160 ? s.substring(0, 160) : s));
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

    static JSONObject bitvavo(String key, String secret) throws Exception {
        String ts = String.valueOf(System.currentTimeMillis());
        String path = "/v2/balance";
        String sign = hex(hmac("HmacSHA256", secret.getBytes(StandardCharsets.UTF_8), (ts + "GET" + path).getBytes(StandardCharsets.UTF_8)));
        JSONArray d = new JSONArray(http("GET", "https://api.bitvavo.com" + path, new String[]{"Bitvavo-Access-Key", key, "Bitvavo-Access-Signature", sign, "Bitvavo-Access-Timestamp", ts, "Bitvavo-Access-Window", "10000"}, null));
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

    static JSONObject fetch(String name, JSONObject k) throws Exception {
        switch (name) {
            case "kucoin": return kucoin(k.optString("key"), k.optString("secret"), k.optString("pass"));
            case "bitvavo": return bitvavo(k.optString("key"), k.optString("secret"));
            case "kraken": return kraken(k.optString("key"), k.optString("secret"));
            default: throw new Exception("Onbekende beurs");
        }
    }
}
