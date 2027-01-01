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
import javax.mail.FetchProfile;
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
    /** Mails waarvan de pdf-bijlage zelf het overzicht is (zoals het maandoverzicht van BUX). */
    static final Pattern PDFS = Pattern.compile("\\bbux\\b|transactie ?overzicht", Pattern.CASE_INSENSITIVE);

    /** Eigen sleutelwoorden die je in de app instelde. */
    static Pattern userKw(Context c) {
        try {
            String csv = c.getSharedPreferences("mailkw", Context.MODE_PRIVATE).getString("kw", "");
            StringBuilder b = new StringBuilder();
            for (String w : csv.split(",")) {
                w = w.trim();
                if (w.length() < 2) continue;
                if (b.length() > 0) b.append('|');
                b.append(Pattern.quote(w));
            }
            return b.length() == 0 ? null : Pattern.compile(b.toString(), Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
        } catch (Exception e) { return null; }
    }

    static void pdfs(Part p, JSONArray out, int depth) throws Exception {
        if (depth > 5 || out.length() >= 3) return;
        if (p.isMimeType("multipart/*")) {
            Multipart mp = (Multipart) p.getContent();
            for (int i = 0; i < mp.getCount() && out.length() < 3; i++) pdfs(mp.getBodyPart(i), out, depth + 1);
            return;
        }
        String fn = p.getFileName() == null ? "" : p.getFileName();
        if (!(p.isMimeType("application/pdf") || fn.toLowerCase(java.util.Locale.ROOT).endsWith(".pdf"))) return;
        java.io.InputStream in = p.getInputStream();
        java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) { bo.write(buf, 0, n); if (bo.size() > 6_000_000) { in.close(); return; } }
        in.close();
        JSONObject o = new JSONObject();
        o.put("n", fn.isEmpty() ? "bijlage.pdf" : fn);
        o.put("b", android.util.Base64.encodeToString(bo.toByteArray(), android.util.Base64.NO_WRAP));
        out.put(o);
    }

    /** Alleen de namen van pdf- en xml-bijlagen; de inhoud wordt pas opgehaald als je de mail nakijkt. */
    static void names(Part p, JSONArray out, int depth) throws Exception {
        if (depth > 5 || out.length() >= 6) return;
        if (p.isMimeType("multipart/*")) {
            Multipart mp = (Multipart) p.getContent();
            for (int i = 0; i < mp.getCount() && out.length() < 6; i++) names(mp.getBodyPart(i), out, depth + 1);
            return;
        }
        String fn = p.getFileName() == null ? "" : p.getFileName();
        try { fn = javax.mail.internet.MimeUtility.decodeText(fn); } catch (Exception ignored) { }
        String lo = fn.toLowerCase(java.util.Locale.ROOT);
        if (lo.endsWith(".pdf") || lo.endsWith(".xml") || p.isMimeType("application/pdf")) out.put(fn.isEmpty() ? "bijlage.pdf" : fn);
    }

    /** Eén mail met tekst en bijlagen, gezocht op zijn Message-ID. Alleen lezen; wordt nergens bewaard. */
    static JSONObject doc(Context c, String id) throws Exception {
        Store st = open(c);
        Folder f = null;
        try {
            f = all(st);
            f.open(Folder.READ_ONLY);
            Message[] ms = f.search(new javax.mail.search.MessageIDTerm(id));
            if (ms.length == 0 && !"INBOX".equalsIgnoreCase(f.getFullName())) {
                f.close(false);
                f = st.getFolder("INBOX");
                f.open(Folder.READ_ONLY);
                ms = f.search(new javax.mail.search.MessageIDTerm(id));
            }
            if (ms.length == 0) throw new Exception("deze mail staat niet meer in je mailbox");
            Message m = ms[ms.length - 1];
            String b = text(m, 0);
            JSONObject o = head(m).put("b", b == null ? "" : clip(b, 0, 30000));
            JSONArray xa = new JSONArray(), pa = new JSONArray();
            xmls(m, xa, 0);
            pdfs(m, pa, 0);
            return o.put("xml", xa).put("pdf", pa);
        } finally {
            try { if (f != null && f.isOpen()) f.close(false); } catch (Exception ignored) { }
            try { st.close(); } catch (Exception ignored) { }
        }
    }

    /** Elektronische facturen (UBL) als bijlage. */
    static void xmls(Part p, JSONArray out, int depth) throws Exception {
        if (depth > 5 || out.length() >= 3) return;
        if (p.isMimeType("multipart/*")) {
            Multipart mp = (Multipart) p.getContent();
            for (int i = 0; i < mp.getCount() && out.length() < 3; i++) xmls(mp.getBodyPart(i), out, depth + 1);
            return;
        }
        String fn = p.getFileName() == null ? "" : p.getFileName();
        if (!fn.toLowerCase(java.util.Locale.ROOT).endsWith(".xml") || p.getSize() > 6_000_000) return;
        java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
        try (java.io.InputStream in = p.getInputStream()) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) { bo.write(buf, 0, n); if (bo.size() > 4_000_000) return; }
        }
        out.put(new JSONObject().put("n", fn).put("b", android.util.Base64.encodeToString(bo.toByteArray(), android.util.Base64.NO_WRAP)));
    }

    static final Pattern KEEP = Pattern.compile("bestel|order|factuur|invoice|rekening|ontvangstbewijs|receipt|betaling|verzonden|onderweg|geleverd|bezorgd|levering|pakket|track|douane|invoerrecht|loterij|lotto|euromillions|vinted|doccle|aanrekening|afrekening|voorschot|vervaldag|herinnering|aanmaning|domicili|overschrijving|betaalbevestiging|creditnota|terugbetaling|refund|rembours|facture|paiement|[e\\u00e9]ch[e\\u00e9]ance|rappel|payment|billing|statement|abonnement|subscription|lidmaatschap|verlenging|renewal|proefperiode|trial|prijswijziging|tariefwijziging|indexering|aankoop|purchase|bevestiging|confirmation|besteld|bpost|postnl|dhl|coolblue|amazon|temu|aliexpress|afhaalpunt|pakketautomaat|retour|energie|elektriciteit|meterstand|jaarafrekening|verzekering|polis|premie|schade|belasting|aanslagbiljet|fod financi|myminfin|ziekenfonds|mutualiteit|loonbrief|attest|reservatie|boeking|booking|tankbeurt|laadsessie|parkeren|\\b(?:due|gas|water|gls|dpd|ups|bol|fiche|ticket|4411|bux)\\b", Pattern.CASE_INSENSITIVE);

    static boolean has(Context c) { return Vault.has(c, "mail_user") && Vault.has(c, "mail_pass"); }

    /** Op pauze gezet, of alles op de achtergrond uitgeschakeld. */
    static boolean paused(Context c) { return c.getSharedPreferences("hub", Context.MODE_PRIVATE).getBoolean("mailPause", false) || SyncJob.conf(c).optBoolean("off", false); }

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

    /* ---- rekeningnummers en stortingen op beurzen zoeken: alle mails, alleen lezen, niets verlaat het toestel ---- */
    static final Pattern IBAN = Pattern.compile("\\b[A-Z]{2}\\d{2}(?:[ .\\-\\u00a0]{0,2}[A-Z0-9]){11,30}|\\b\\d{3}-\\d{7}-\\d{2}\\b");
    static final Pattern EXCHANGE = Pattern.compile("kraken|payward|bitvavo|binance|kucoin|coinbase|bitpanda|crypto\\.com|finst|bitonic|robinhood|bitstamp|gate\\.io|\\bokx\\b|bybit|coinmerce|revolut ?x|\\bbux\\b|degiro|bolero|trade ?republic", Pattern.CASE_INSENSITIVE);
    static final Pattern DEPOSIT = Pattern.compile("deposit|storting|gestort|top.?up|funds|einzahlung|d[ée]p[ôo]t|bijgeschreven|credited", Pattern.CASE_INSENSITIVE);
    static volatile boolean stopScan = false;
    static final java.util.concurrent.Semaphore ROOM = new java.util.concurrent.Semaphore(2);

    /** De map met alles (Gmail: "Alle berichten"), anders INBOX. */
    static Folder all(Store st) throws Exception {
        try {
            for (Folder x : st.getDefaultFolder().list("*"))
                if (x instanceof com.sun.mail.imap.IMAPFolder)
                    for (String a : ((com.sun.mail.imap.IMAPFolder) x).getAttributes()) if ("\\All".equalsIgnoreCase(a)) return x;
        } catch (Exception ignored) { }
        return st.getFolder("INBOX");
    }

    static String clip(String s, int from, int to) { return s.substring(Math.max(0, from), Math.min(s.length(), to)); }

    static JSONObject head(Message m) throws Exception {
        String fr = "";
        if (m.getFrom() != null && m.getFrom().length > 0) {
            InternetAddress a = (InternetAddress) m.getFrom()[0];
            fr = (a.getPersonal() != null ? a.getPersonal() + " " : "") + "<" + a.getAddress() + ">";
        }
        Date d = m.getReceivedDate() != null ? m.getReceivedDate() : m.getSentDate();
        return new JSONObject().put("f", fr).put("s", m.getSubject() == null ? "" : m.getSubject())
                .put("d", d != null ? new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.ROOT).format(d) : "");
    }

    /** Doorloopt elke mail en geeft alleen de stukjes tekst rond een mogelijk nummer door, of de tekst van een storting op een beurs. */
    static void scan(Context c, int days, boolean pdf, Progress pr) throws Exception {
        stopScan = false;
        ROOM.drainPermits(); ROOM.release(2);
        String me = Vault.read(c, "mail_user").toLowerCase(java.util.Locale.ROOT);
        int end = -1, tries = 0, found = 0;
        while (true) {
            Store st = null;
            Folder f = null;
            JSONArray part = new JSONArray();
            try {
                st = open(c);
                f = all(st);
                f.open(Folder.READ_ONLY);
                Message[] ms = days <= 0 ? f.getMessages() : f.search(new ReceivedDateTerm(ComparisonTerm.GE, new Date(System.currentTimeMillis() - Math.min(days, 9000) * 86400000L)));
                javax.mail.UIDFolder uf = f instanceof javax.mail.UIDFolder ? (javax.mail.UIDFolder) f : null;
                long val = uf == null ? 0 : uf.getUIDValidity();
                int total = ms.length;
                if (end < 0 || end > total) end = total;
                pr.step(total - end, total, found);
                while (end > 0 && !stopScan) {
                    int beg = Math.max(0, end - 50);
                    Message[] blk = java.util.Arrays.copyOfRange(ms, beg, end);
                    FetchProfile fp = new FetchProfile();
                    fp.add(FetchProfile.Item.ENVELOPE);
                    fp.add(FetchProfile.Item.CONTENT_INFO);
                    fp.add(javax.mail.UIDFolder.FetchProfileItem.UID);
                    f.fetch(blk, fp);
                    for (int i = blk.length - 1; i >= 0 && !stopScan; i--) {
                        Message m = blk[i];
                        try {
                            String body = text(m, 0);
                            if (body == null) body = "";
                            if (body.length() > 80000) body = body.substring(0, 80000);
                            body = body.replaceAll("https?://\\S+", " ");
                            JSONObject o = head(m);
                            String fr = o.optString("f"), subj = o.optString("s"), t = subj + "\n" + body;
                            JSONArray sn = new JSONArray();
                            java.util.regex.Matcher x = IBAN.matcher(t);
                            while (x.find() && sn.length() < 12) sn.put(clip(t, x.start() - 220, x.end() + 160));
                            boolean hit = sn.length() > 0;
                            if (hit) o.put("t", sn);
                            if (EXCHANGE.matcher(fr).find() && DEPOSIT.matcher(clip(t, 0, 6000)).find()) { o.put("x", clip(t, 0, 5000)); hit = true; }
                            if (pdf) {
                                JSONArray pa = new JSONArray();
                                pdfs(m, pa, 0);
                                if (pa.length() > 0) { o.put("p", pa); hit = true; }
                            }
                            if (hit) {
                                if (uf != null) o.put("u", String.valueOf(uf.getUID(m))).put("v", String.valueOf(val));
                                if (!me.isEmpty() && fr.toLowerCase(java.util.Locale.ROOT).contains("<" + me + ">")) o.put("me", 1);
                                found++;
                                if (o.has("p")) {
                                    /* bijlagen zijn groot: wachten tot de app de vorige verwerkt heeft */
                                    ROOM.tryAcquire(40, java.util.concurrent.TimeUnit.SECONDS);
                                    pr.batch(new JSONArray().put(o));
                                } else { part.put(o); if (part.length() >= 15) { pr.batch(part); part = new JSONArray(); } }
                            }
                        } catch (Exception e) { if (isConn(e)) throw e; }
                        if (i % 10 == 0) pr.step(total - beg - i, total, found);
                    }
                    if (!stopScan) end = beg;
                    tries = 0;
                    if (part.length() > 0) { pr.batch(part); part = new JSONArray(); }
                    if (!stopScan) pr.step(total - end, total, found);
                }
                if (part.length() > 0) pr.batch(part);
                return;
            } catch (Exception e) {
                if (part.length() > 0) pr.batch(part);
                if (stopScan) return;
                if (!isConn(e) || ++tries > 5) throw e;
                try { Thread.sleep(3000L * tries); } catch (InterruptedException ignored) { }
            } finally {
                try { if (f != null && f.isOpen()) f.close(false); } catch (Exception ignored) { }
                try { if (st != null) st.close(); } catch (Exception ignored) { }
            }
        }
    }

    /** Eén mail opnieuw ophalen om te tonen; wordt nergens bewaard. */
    static JSONObject one(Context c, String uid, String val) throws Exception {
        Store st = open(c);
        Folder f = null;
        try {
            f = all(st);
            f.open(Folder.READ_ONLY);
            if (!(f instanceof javax.mail.UIDFolder) || !String.valueOf(((javax.mail.UIDFolder) f).getUIDValidity()).equals(val)) throw new Exception("de mail is niet meer terug te vinden, zoek opnieuw");
            Message m = ((javax.mail.UIDFolder) f).getMessageByUID(Long.parseLong(uid));
            if (m == null) throw new Exception("deze mail bestaat niet meer");
            String b = text(m, 0);
            return head(m).put("b", b == null ? "" : clip(b, 0, 60000));
        } finally {
            try { if (f != null && f.isOpen()) f.close(false); } catch (Exception ignored) { }
            try { st.close(); } catch (Exception ignored) { }
        }
    }

    /** Voortgang en tussentijdse resultaten tijdens een lange zoektocht. */
    interface Progress { void step(int done, int total, int found); void batch(JSONArray part); }
    static volatile boolean stop = false;

    static JSONArray fetch(Context c, int days) throws Exception { return fetch(c, days, null); }

    static boolean isConn(Exception e) {
        String m = (e.getClass().getName() + " " + e.getMessage() + " " + (e.getCause() != null ? e.getCause().toString() : "")).toLowerCase(java.util.Locale.ROOT);
        return m.contains("socket") || m.contains("connection") || m.contains("closed") || m.contains("bye") || m.contains("timeout") || m.contains("timed out") || m.contains("reset") || m.contains("eof");
    }

    static Store open(Context c) throws Exception {
        String user, pass, host;
        try { user = Vault.read(c, "mail_user"); pass = Vault.read(c, "mail_pass"); host = Vault.read(c, "mail_host"); }
        catch (Exception e) { throw new Exception("het mailwachtwoord op dit toestel is niet meer leesbaar, koppel je mail opnieuw"); }
        if (host.isEmpty()) host = "imap.gmail.com";
        if (user.isEmpty() || pass.isEmpty()) throw new Exception("geen mailaccount gekoppeld");
        Properties p = new Properties();
        p.put("mail.store.protocol", "imaps");
        p.put("mail.imaps.ssl.enable", "true");
        p.put("mail.imaps.ssl.checkserveridentity", "true");
        p.put("mail.imaps.connectiontimeout", "20000");
        p.put("mail.imaps.timeout", "90000");
        p.put("mail.imaps.fetchsize", "1048576");
        Store st = Session.getInstance(p).getStore("imaps");
        st.connect(host, 993, user, pass);
        return st;
    }

    /** days = 0: alles. Met een Progress worden gevonden mails per 40 doorgegeven; valt de verbinding weg, dan verbindt de app opnieuw en gaat verder waar hij was. */
    static JSONArray fetch(Context c, int days, Progress pr) throws Exception {
        final Pattern ukw = userKw(c);
        stop = false;
        JSONArray out = new JSONArray();
        JSONArray part = new JSONArray();
        java.util.HashSet<String> ids = new java.util.HashSet<>();
        int end = -1, tries = 0, found = 0;
        while (true) {
            Store st = null;
            Folder f = null;
            try {
                st = open(c);
                /* bij Gmail ook gearchiveerde mails: de map met het kenmerk \All ("Alle berichten"), anders INBOX */
                if (pr != null) {
                    try {
                        for (Folder x : st.getDefaultFolder().list("*")) {
                            if (x instanceof com.sun.mail.imap.IMAPFolder) {
                                for (String a : ((com.sun.mail.imap.IMAPFolder) x).getAttributes()) if ("\\All".equalsIgnoreCase(a)) { f = x; break; }
                            }
                            if (f != null) break;
                        }
                    } catch (Exception ignored) { }
                }
                if (f == null) f = st.getFolder("INBOX");
                f.open(Folder.READ_ONLY);
                Message[] ms;
                if (days <= 0) ms = f.getMessages();
                else {
                    Date since = new Date(System.currentTimeMillis() - Math.min(days, 7300) * 86400000L);
                    ms = f.search(new ReceivedDateTerm(ComparisonTerm.GE, since));
                }
                int total = ms.length, maxOut = pr == null ? 250 : Integer.MAX_VALUE;
                int from = pr == null ? Math.max(0, total - 600) : 0;
                if (end < 0 || end > total) end = total;
                /* onderwerpen en afzenders per blok van 200 in één keer ophalen: veel sneller */
                while (end > from && out.length() < maxOut && !stop) {
                    int beg = Math.max(from, end - 200);
                    Message[] blk = java.util.Arrays.copyOfRange(ms, beg, end);
                    FetchProfile fp = new FetchProfile();
                    fp.add(FetchProfile.Item.ENVELOPE);
                    fp.add("Message-ID");
                    f.fetch(blk, fp);
                    for (int i = blk.length - 1; i >= 0 && out.length() < maxOut && !stop; i--) {
                        Message m = blk[i];
                        String subj = m.getSubject() == null ? "" : m.getSubject();
                        String fr = "";
                        if (m.getFrom() != null && m.getFrom().length > 0) {
                            InternetAddress a = (InternetAddress) m.getFrom()[0];
                            fr = (a.getPersonal() != null ? a.getPersonal() + " " : "") + "<" + a.getAddress() + ">";
                        }
                        if (!KEEP.matcher(subj + " " + fr).find() && (ukw == null || !ukw.matcher(subj + " " + fr).find())) continue;
                        Date d = m.getReceivedDate() != null ? m.getReceivedDate() : m.getSentDate();
                        String[] mid = m.getHeader("Message-ID");
                        String id = mid != null && mid.length > 0 ? mid[0] : fr + "|" + subj + "|" + (d != null ? d.getTime() : 0);
                        if (ids.contains(id)) continue;
                        String body = "";
                        try { body = text(m, 0); } catch (Exception e) { if (isConn(e)) throw e; }
                        if (body.length() > 12000) body = body.substring(0, 12000);
                        ids.add(id);
                        JSONObject o = new JSONObject();
                        o.put("id", id);
                        o.put("from", fr);
                        o.put("subj", subj);
                        o.put("date", d != null ? new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.ROOT).format(d) : "");
                        o.put("text", body);
                        try { JSONArray na = new JSONArray(); names(m, na, 0); if (na.length() > 0) o.put("pn", na); } catch (Exception e) { if (isConn(e)) throw e; }
                        try { JSONArray xa = new JSONArray(); xmls(m, xa, 0); if (xa.length() > 0) o.put("xml", xa); } catch (Exception e) { if (isConn(e)) throw e; }
                        if (PDFS.matcher(subj + " " + fr).find()) {
                            try { JSONArray pa = new JSONArray(); pdfs(m, pa, 0); if (pa.length() > 0) o.put("pdf", pa); } catch (Exception e) { if (isConn(e)) throw e; }
                        }
                        found++;
                        if (pr == null) out.put(o);
                        else { part.put(o); if (part.length() >= 40) { pr.batch(part); part = new JSONArray(); } }
                    }
                    end = beg;
                    tries = 0;
                    if (pr != null) pr.step(total - end, total - from, found);
                }
                if (pr != null && part.length() > 0) { pr.batch(part); part = new JSONArray(); }
                break;
            } catch (Exception e) {
                if (pr != null && part.length() > 0) { pr.batch(part); part = new JSONArray(); }
                if (pr == null || stop || !isConn(e) || ++tries > 5) throw e;
                try { Thread.sleep(3000L * tries); } catch (InterruptedException ignored) { }
            } finally {
                try { if (f != null && f.isOpen()) f.close(false); } catch (Exception ignored) { }
                try { if (st != null) st.close(); } catch (Exception ignored) { }
            }
        }
        return out;
    }

    /** Dagelijkse controle op de achtergrond. */
    static void schedule(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, 77001, new Intent(c, Mail.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (am == null) return;
        am.cancel(pi);
        if (has(c) && !paused(c)) am.setInexactRepeating(AlarmManager.RTC, System.currentTimeMillis() + AlarmManager.INTERVAL_HOUR, AlarmManager.INTERVAL_DAY, pi);
    }

    static final Pattern NOTE = Pattern.compile("factuur|invoice|douane|invoerrecht|te betalen|betaalverzoek", Pattern.CASE_INSENSITIVE);

    @Override
    public void onReceive(Context c, Intent intent) {
        if (!has(c) || paused(c)) return;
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
