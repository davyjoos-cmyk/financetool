package be.mijnfinancien.app;

import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/**
 * Het jaarbestand met documenten: een gewone zip, ook op een computer te openen.
 * Elk document heet "nummer_naam"; het eerste onderdeel zegt van welke app en welk jaar het bestand is.
 * Alles gaat van bestand naar bestand, zodat de grootte geen rol speelt voor het geheugen. Bevat geen Android-code, zodat het los te testen is.
 */
final class DocZip {
    static final int EMPTY = 0, OK = 1, DAMAGED = 2, FOREIGN = 3, OTHER_YEAR = 4;
    static final String MARK = "LEES MIJ - Mijn financien.txt";

    static final class Info {
        int state;
        final List<String[]> docs = new ArrayList<>();
    }

    private DocZip() { }

    static boolean goodId(String s) { return s != null && s.matches("[A-Za-z0-9]{2,40}"); }

    static String idOf(String entry) {
        int i = entry == null ? -1 : entry.indexOf('_');
        String id = i > 0 ? entry.substring(0, i) : "";
        return goodId(id) ? id : "";
    }

    static String safeName(String id, String name) {
        String n = (name == null ? "" : name).replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").trim();
        if (n.length() > 100) n = n.substring(n.length() - 100);
        return id + "_" + (n.isEmpty() ? "document" : n);
    }

    private static String mark(String year) {
        return "Documenten uit de app Mijn financien.\r\njaar: " + year + "\r\nWijzig dit bestand niet zelf: je gsm en tablet houden het bij.\r\n";
    }

    private static String text(InputStream is) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] q = new byte[2048];
        int n;
        while (b.size() < 8192 && (n = is.read(q)) > 0) b.write(q, 0, n);
        return new String(b.toByteArray(), StandardCharsets.UTF_8);
    }

    static void copy(InputStream is, OutputStream os) throws IOException {
        byte[] b = new byte[65536];
        int n;
        while ((n = is.read(b)) > 0) os.write(b, 0, n);
    }

    static Info check(File f, String year) {
        Info r = new Info();
        if (f == null || f.length() == 0) { r.state = EMPTY; return r; }
        try (InputStream is = new FileInputStream(f)) {
            if (is.read() != 'P' || is.read() != 'K') { r.state = FOREIGN; return r; }
        } catch (IOException e) { r.state = DAMAGED; return r; }
        try (ZipFile z = new ZipFile(f)) {
            ZipEntry m = z.getEntry(MARK);
            if (m == null) { r.state = FOREIGN; return r; }
            try (InputStream is = z.getInputStream(m)) {
                if (!text(is).contains("jaar: " + year)) { r.state = OTHER_YEAR; return r; }
            }
            for (Enumeration<? extends ZipEntry> e = z.entries(); e.hasMoreElements(); ) {
                ZipEntry x = e.nextElement();
                String id = idOf(x.getName());
                if (!id.isEmpty()) r.docs.add(new String[]{id, x.getName().substring(id.length() + 1), String.valueOf(x.getSize())});
            }
            r.state = OK;
        } catch (IOException e) {
            /* afgebroken bestand: het eerste onderdeel zegt nog altijd of het van ons is */
            r.docs.clear();
            r.state = DAMAGED;
            try (ZipInputStream z = new ZipInputStream(new FileInputStream(f))) {
                ZipEntry m = z.getNextEntry();
                if (m == null || !MARK.equals(m.getName())) r.state = FOREIGN;
                else if (!text(z).contains("jaar: " + year)) r.state = OTHER_YEAR;
            } catch (IOException ignored) { }
        }
        return r;
    }

    /** Haalt uit een beschadigd bestand elk document dat nog volledig is; ze komen als losse bestanden in dir. */
    static int salvage(File f, File dir) {
        int n = 0;
        dir.mkdirs();
        File part = new File(dir, "deel.tmp");
        try (ZipInputStream z = new ZipInputStream(new FileInputStream(f))) {
            ZipEntry x;
            while ((x = z.getNextEntry()) != null) {
                String id = idOf(x.getName());
                if (id.isEmpty()) continue;
                try (OutputStream os = new FileOutputStream(part)) { copy(z, os); }
                if (part.renameTo(new File(dir, safeName(id, x.getName().substring(id.length() + 1))))) n++;
            }
        } catch (IOException ignored) { }
        part.delete();
        return n;
    }

    /** Oud bestand (mag ontbreken) + losse documenten uit dir - drop = nieuw bestand. */
    static Info build(File old, File dir, Set<String> drop, String year, File out) throws IOException {
        Set<String> seen = new HashSet<>(drop);
        try (ZipOutputStream z = new ZipOutputStream(new BufferedOutputStream(new FileOutputStream(out), 65536), StandardCharsets.UTF_8)) {
            z.setLevel(1);
            z.putNextEntry(new ZipEntry(MARK));
            z.write(mark(year).getBytes(StandardCharsets.UTF_8));
            z.closeEntry();
            File[] add = dir == null ? null : dir.listFiles();
            if (add != null) for (File f : add) {
                String id = idOf(f.getName());
                if (id.isEmpty() || !seen.add(id)) continue;
                z.putNextEntry(new ZipEntry(f.getName()));
                try (InputStream is = new FileInputStream(f)) { copy(is, z); }
                z.closeEntry();
            }
            if (old != null && old.length() > 0) try (ZipFile o = new ZipFile(old)) {
                for (Enumeration<? extends ZipEntry> e = o.entries(); e.hasMoreElements(); ) {
                    ZipEntry x = e.nextElement();
                    String id = idOf(x.getName());
                    if (id.isEmpty() || !seen.add(id)) continue;
                    ZipEntry c = new ZipEntry(x.getName());
                    c.setTime(x.getTime());
                    z.putNextEntry(c);
                    try (InputStream is = o.getInputStream(x)) { copy(is, z); }
                    z.closeEntry();
                }
            }
        }
        Info r = check(out, year);
        if (r.state != OK) throw new IOException("nieuw bestand is niet leesbaar");
        return r;
    }

    static boolean extract(File zip, String id, File to) throws IOException {
        try (ZipFile z = new ZipFile(zip)) {
            for (Enumeration<? extends ZipEntry> e = z.entries(); e.hasMoreElements(); ) {
                ZipEntry x = e.nextElement();
                if (!id.equals(idOf(x.getName()))) continue;
                try (InputStream is = z.getInputStream(x); OutputStream os = new FileOutputStream(to)) { copy(is, os); }
                return true;
            }
        }
        return false;
    }

    static void wipe(File f) {
        File[] l = f.listFiles();
        if (l != null) for (File x : l) wipe(x);
        f.delete();
    }
}
