package be.mijnfinancien.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.HashMap;
import java.util.Map;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Versleutelde opslag voor API-sleutels en het mailwachtwoord. De sleutel zelf zit in de sleutelopslag van Android
 * en verlaat het toestel nooit. Oude, onversleutelde waarden worden pas vervangen als de nieuwe goed leesbaar is.
 */
final class Vault {
    private Vault() { }

    private static final String ALIAS = "mf_vault", PRE = "mfv1:";
    private static final Map<String, String[]> CACHE = new HashMap<>();

    private static SharedPreferences sp(Context c) { return c.getSharedPreferences("keys", Context.MODE_PRIVATE); }

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        KeyStore.Entry e = ks.getEntry(ALIAS, null);
        if (e instanceof KeyStore.SecretKeyEntry) return ((KeyStore.SecretKeyEntry) e).getSecretKey();
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return g.generateKey();
    }

    /* de naam hoort bij de versleuteling: een waarde kan niet stil naar een andere bron verplaatst worden */
    private static String enc(String name, String v) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key());
        c.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        byte[] ct = c.doFinal(v.getBytes(StandardCharsets.UTF_8)), iv = c.getIV(), out = new byte[1 + iv.length + ct.length];
        out[0] = (byte) iv.length;
        System.arraycopy(iv, 0, out, 1, iv.length);
        System.arraycopy(ct, 0, out, 1 + iv.length, ct.length);
        return PRE + Base64.encodeToString(out, Base64.NO_WRAP);
    }

    private static String dec(String name, String raw) throws Exception {
        byte[] b = Base64.decode(raw.substring(PRE.length()), Base64.NO_WRAP);
        int n = b[0];
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, b, 1, n));
        c.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        return new String(c.doFinal(b, 1 + n, b.length - 1 - n), StandardCharsets.UTF_8);
    }

    /** Tekst voor een bestand versleutelen en weer openen; zonder werkende sleutelopslag wordt er niets weggeschreven. */
    static synchronized String seal(String name, String v) throws Exception { return enc(name, v); }

    static synchronized String open(String name, String raw) throws Exception { return dec(name, raw); }

    static synchronized boolean has(Context c, String name) { return !sp(c).getString(name, "").isEmpty(); }

    /** De waarde, "" als er niets staat. Gooit een fout als ze niet meer te ontcijferen is. */
    static synchronized String read(Context c, String name) throws Exception {
        String raw = sp(c).getString(name, "");
        if (raw.isEmpty()) return "";
        if (!raw.startsWith(PRE)) { put(c, name, raw); return raw; }
        String[] hit = CACHE.get(name);
        if (hit != null && hit[0].equals(raw)) return hit[1];
        String v;
        try { v = dec(name, raw); } catch (Exception e) { throw new Exception("SLEUTEL_ONLEESBAAR"); }
        CACHE.put(name, new String[]{raw, v});
        return v;
    }

    static String get(Context c, String name) { try { return read(c, name); } catch (Exception e) { return ""; } }

    /** Bewaart versleuteld. Lukt dat op dit toestel niet, dan blijft de waarde leesbaar in de afgeschermde opslag staan. */
    static synchronized boolean put(Context c, String name, String v) {
        CACHE.remove(name);
        if (v == null || v.isEmpty()) { sp(c).edit().remove(name).commit(); return true; }
        String s = v;
        boolean ok = false;
        try {
            String e = enc(name, v);
            if (v.equals(dec(name, e))) { s = e; ok = true; }
        } catch (Exception ignored) { }
        sp(c).edit().putString(name, s).commit();
        return ok;
    }

    static synchronized void del(Context c, String... names) {
        SharedPreferences.Editor e = sp(c).edit();
        for (String n : names) { e.remove(n); CACHE.remove(n); }
        e.commit();
    }

    /** Zet oude, onversleutelde waarden om. */
    static synchronized void migrate(Context c) {
        for (Map.Entry<String, ?> x : new HashMap<>(sp(c).getAll()).entrySet())
            if (x.getValue() instanceof String && !((String) x.getValue()).isEmpty() && !((String) x.getValue()).startsWith(PRE)) put(c, x.getKey(), (String) x.getValue());
    }

    /** true als er geen enkele onversleutelde waarde meer staat. */
    static synchronized boolean safe(Context c) {
        for (Object o : sp(c).getAll().values()) if (o instanceof String && !((String) o).isEmpty() && !((String) o).startsWith(PRE)) return false;
        return true;
    }
}
