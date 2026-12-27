package be.mijnfinancien.app;

import android.content.Context;
import android.util.Base64;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.spec.PKCS8EncodedKeySpec;
import java.util.regex.Pattern;

/**
 * Rekeninginformatie via Enable Banking, met de eigen sleutel van de gebruiker. Alleen lezen: betaalopdrachten staan niet
 * in de lijst met toegestane adressen en worden dus nooit verstuurd.
 */
final class Bank {
    private Bank() { }

    static String BASE = "https://api.enablebanking.com";
    private static final String ID = "[0-9a-fA-F-]{36}";
    private static final Pattern GET = Pattern.compile("/application|/aspsps\\?country=[A-Z]{2}|/sessions/" + ID + "|/accounts/" + ID + "/(balances|details|transactions(\\?[A-Za-z0-9_=&%.+~-]*)?)");
    private static final Pattern POST = Pattern.compile("/auth|/sessions");
    private static final Pattern DEL = Pattern.compile("/sessions/" + ID);

    static boolean allowed(String method, String path) {
        if (method == null || path == null) return false;
        return ("GET".equals(method) ? GET : "POST".equals(method) ? POST : "DELETE".equals(method) ? DEL : Pattern.compile("(?!)")).matcher(path).matches();
    }

    static PrivateKey key(String pem) throws Exception {
        byte[] der = Base64.decode(pem.replaceAll("-----[A-Z ]+-----", "").replaceAll("\\s", ""), Base64.DEFAULT);
        if (pem.contains("BEGIN RSA PRIVATE KEY"))
            der = new org.bouncycastle.asn1.pkcs.PrivateKeyInfo(new org.bouncycastle.asn1.x509.AlgorithmIdentifier(org.bouncycastle.asn1.pkcs.PKCSObjectIdentifiers.rsaEncryption, org.bouncycastle.asn1.DERNull.INSTANCE),
                    org.bouncycastle.asn1.pkcs.RSAPrivateKey.getInstance(der)).getEncoded();
        return KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(der));
    }

    private static String b64(byte[] b) { return Base64.encodeToString(b, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING); }

    static String jwt(String app, String pem, long now) throws Exception {
        String h = "{\"typ\":\"JWT\",\"alg\":\"RS256\",\"kid\":\"" + app + "\"}";
        String p = "{\"iss\":\"enablebanking.com\",\"aud\":\"api.enablebanking.com\",\"iat\":" + (now - 30) + ",\"exp\":" + (now + 600) + "}";
        String in = b64(h.getBytes(StandardCharsets.UTF_8)) + "." + b64(p.getBytes(StandardCharsets.UTF_8));
        Signature s = Signature.getInstance("SHA256withRSA");
        s.initSign(key(pem));
        s.update(in.getBytes(StandardCharsets.UTF_8));
        return in + "." + b64(s.sign());
    }

    /** Controleert de sleutel voor hij bewaard wordt. */
    static boolean save(Context c, String app, String pem) {
        try {
            if (!app.matches(ID)) return false;
            jwt(app, pem, 0);
            Vault.put(c, "eb", new JSONObject().put("app", app).put("pem", pem).toString());
            return true;
        } catch (Exception e) { return false; }
    }

    /** {code, body}; code 0 = geen verbinding. */
    static JSONObject call(Context c, String method, String path, String body) throws Exception {
        if (!allowed(method, path)) throw new Exception("adres niet toegestaan");
        JSONObject k = new JSONObject(Vault.read(c, "eb"));
        HttpURLConnection h = (HttpURLConnection) new URL(BASE + path).openConnection();
        try {
            h.setRequestMethod(method);
            h.setInstanceFollowRedirects(false);
            h.setConnectTimeout(20000);
            h.setReadTimeout(90000);
            h.setRequestProperty("Authorization", "Bearer " + jwt(k.optString("app"), k.optString("pem"), System.currentTimeMillis() / 1000));
            h.setRequestProperty("Accept", "application/json");
            if (body != null && !body.isEmpty()) {
                h.setDoOutput(true);
                h.setRequestProperty("Content-Type", "application/json");
                try (OutputStream os = h.getOutputStream()) { os.write(body.getBytes(StandardCharsets.UTF_8)); }
            }
            int code = h.getResponseCode();
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            try (InputStream in = code < 400 ? h.getInputStream() : h.getErrorStream()) {
                byte[] buf = new byte[16384];
                int r;
                while (in != null && (r = in.read(buf)) > 0) { bo.write(buf, 0, r); if (bo.size() > 12_000_000) throw new Exception("antwoord te groot"); }
            }
            return new JSONObject().put("code", code).put("body", bo.toString("UTF-8"));
        } finally { h.disconnect(); }
    }
}
