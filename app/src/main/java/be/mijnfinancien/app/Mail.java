package be.mijnfinancien.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Date;
import java.util.Properties;
import java.util.regex.Pattern;

import javax.mail.BodyPart;
import javax.mail.Folder;
import javax.mail.Message;
import javax.mail.Multipart;
import javax.mail.Part;
import javax.mail.Session;
import javax.mail.Store;
import javax.mail.internet.InternetAddress;
import javax.mail.search.ComparisonTerm;
import javax.mail.search.ReceivedDateTerm;

/** Mailbox alleen lezen via IMAP met een app-wachtwoord. Geeft per mail afzender, onderwerp, datum en een stuk tekst. */
public class Mail extends BroadcastReceiver {
    static final Pattern KEEP = Pattern.compile("bestel|order|factuur|invoice|rekening|ontvangstbewijs|receipt|betaling|verzonden|onderweg|geleverd|bezorgd|levering|pakket|track|douane|invoerrecht|loterij|lotto|euromillions|vinted|doccle", Pattern.CASE_INSENSITIVE);

    static SharedPreferences keys(Context c) { return c.getSharedPreferences("keys", Context.MODE_PRIVATE); }

    static boolean has(Context c) { return !keys(c).getString("mail_user", "").isEmpty() && !keys(c).getString("mail_pass", "").isEmpty(); }

    static String text(Part p, int depth) throws Exception {
        if (depth > 6) return "";
        if (p.isMimeType("text/plain")) return String.valueOf(p.getContent());
        if (p.isMimeType("text/html")) {
            String h = String.valueOf(p.getContent());
            h = h.replaceAll("(?is)<(script|style)[^>]*>.*?</\\1>", " ").replaceAll("(?i)<br\\s*/?>|</p>|</tr>|</div>|</li>|</h\\d>", "\n").replaceAll("<[^>]+>", " ")
                    .replace("&nbsp;", " ").replace("&euro;", "€").replace("&amp;", "&").replace("&#8364;", "€").replaceAll("[ \\t\\x0B\\f\\r]+", " ").replaceAll("\\n\\s*\\n+", "\n");
            return h;
        }
        if (p.isMimeType("multipart/*")) {
            Multipart mp = (Multipart) p.getContent();
            String plain = null, html = null;
            for (int i = 0; i < mp.getCount(); i++) {
                BodyPart b = mp.getBodyPart(i);
                if (Part.ATTACHMENT.equalsIgnoreCase(b.getDisposition())) continue;
                String t = text(b, depth + 1);
                if (t == null || t.isEmpty()) continue;
                if (b.isMimeType("text/plain") && plain == null) plain = t;
                else if (html == null) html = t;
            }
            if (plain != null && plain.trim().length() > 40) return plain;
            return html != null ? html : (plain != null ? plain : "");
        }
        return "";
    }

    static JSONArray fetch(Context c, int days) throws Exception {
        SharedPreferences k = keys(c);
        String user = k.getString("mail_user", ""), pass = k.getString("mail_pass", ""), host = k.getString("mail_host", "imap.gmail.com");
        if (user.isEmpty() || pass.isEmpty()) throw new Exception("geen mailaccount gekoppeld");
        Properties p = new Properties();
        p.put("mail.store.protocol", "imaps");
        p.put("mail.imaps.ssl.enable", "true");
        p.put("mail.imaps.ssl.checkserveridentity", "true");
        p.put("mail.imaps.connectiontimeout", "15000");
        p.put("mail.imaps.timeout", "30000");
        Store st = Session.getInstance(p).getStore("imaps");
        st.connect(host, 993, user, pass);
        JSONArray out = new JSONArray();
        try {
            Folder f = st.getFolder("INBOX");
            f.open(Folder.READ_ONLY);
            Date since = new Date(System.currentTimeMillis() - Math.max(1, Math.min(days, 365)) * 86400000L);
            Message[] ms = f.search(new ReceivedDateTerm(ComparisonTerm.GE, since));
            int from = Math.max(0, ms.length - 600);
            for (int i = ms.length - 1; i >= from && out.length() < 250; i--) {
                Message m = ms[i];
                String subj = m.getSubject() == null ? "" : m.getSubject();
                String fr = "";
                if (m.getFrom() != null && m.getFrom().length > 0) {
                    InternetAddress a = (InternetAddress) m.getFrom()[0];
                    fr = (a.getPersonal() != null ? a.getPersonal() + " " : "") + "<" + a.getAddress() + ">";
                }
                if (!KEEP.matcher(subj + " " + fr).find()) continue;
                String body = "";
                try { body = text(m, 0); } catch (Exception ignored) { }
                if (body.length() > 12000) body = body.substring(0, 12000);
                Date d = m.getReceivedDate() != null ? m.getReceivedDate() : m.getSentDate();
                String[] mid = m.getHeader("Message-ID");
                JSONObject o = new JSONObject();
                o.put("id", mid != null && mid.length > 0 ? mid[0] : fr + "|" + subj + "|" + (d != null ? d.getTime() : 0));
                o.put("from", fr);
                o.put("subj", subj);
                o.put("date", d != null ? new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.ROOT).format(d) : "");
                o.put("text", body);
                out.put(o);
            }
            f.close(false);
        } finally {
            st.close();
        }
        return out;
    }

    /** Dagelijkse controle op de achtergrond. */
    static void schedule(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, 77001, new Intent(c, Mail.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (am == null) return;
        am.cancel(pi);
        if (has(c)) am.setInexactRepeating(AlarmManager.RTC, System.currentTimeMillis() + AlarmManager.INTERVAL_HOUR, AlarmManager.INTERVAL_DAY, pi);
    }

    static final Pattern NOTE = Pattern.compile("factuur|invoice|douane|invoerrecht|te betalen|betaalverzoek", Pattern.CASE_INSENSITIVE);

    @Override
    public void onReceive(Context c, Intent intent) {
        if (!has(c)) return;
        final PendingResult pr = goAsync();
        new Thread(() -> {
            try {
                JSONArray got = fetch(c, 3);
                SharedPreferences sp = c.getSharedPreferences("mail", Context.MODE_PRIVATE);
                JSONArray pend = new JSONArray(sp.getString("pending", "[]"));
                java.util.HashSet<String> seen = new java.util.HashSet<>();
                for (int i = 0; i < pend.length(); i++) seen.add(pend.getJSONObject(i).optString("id"));
                String known = sp.getString("notified", "");
                int nw = 0;
                StringBuilder nk = new StringBuilder(known);
                for (int i = 0; i < got.length(); i++) {
                    JSONObject o = got.getJSONObject(i);
                    String id = o.optString("id");
                    if (seen.contains(id)) continue;
                    if (pend.length() < 300) pend.put(o);
                    String h = Integer.toHexString(id.hashCode());
                    if (NOTE.matcher(o.optString("subj")).find() && !known.contains(h)) { nw++; nk.append(h).append(','); }
                }
                String nks = nk.toString();
                if (nks.length() > 6000) nks = nks.substring(nks.length() - 5000);
                sp.edit().putString("pending", pend.toString()).putString("notified", nks).apply();
                if (nw > 0) NotifReceiver.show(c, 77002, nw == 1 ? "Nieuwe factuur in je mail" : nw + " nieuwe facturen in je mail", "Open Mijn financiën om ze te bekijken.");
            } catch (Exception ignored) {
            } finally {
                pr.finish();
            }
        }).start();
    }
}
