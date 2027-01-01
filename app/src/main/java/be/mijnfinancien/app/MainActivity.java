package be.mijnfinancien.app;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.app.AlarmManager;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.CancellationSignal;
import org.json.JSONArray;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.provider.Settings;
import android.provider.OpenableColumns;
import android.provider.DocumentsContract;
import android.content.ComponentName;
import android.database.Cursor;
import java.io.ByteArrayOutputStream;
import org.json.JSONObject;
import java.net.HttpURLConnection;
import java.net.URL;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";
    private static final int REQ_FILE = 1;
    private static final int REQ_CAM = 2;

    private static java.lang.ref.WeakReference<MainActivity> self = new java.lang.ref.WeakReference<>(null);

    private static boolean awake = false;
    private boolean front = false;
    private boolean dead = false;
    private static long goneAt = -60_000L;

    /** Tijdens het ophalen en lezen de pagina laten doorwerken, ook achter het Delhaize-venster of op de achtergrond. */
    static void awake(boolean on) {
        boolean was = awake;
        awake = on;
        MainActivity a = self.get();
        if (was == on || a == null || a.web == null || a.dead || a.isDestroyed() || a.front) return;
        if (on) { a.web.onResume(); a.web.dispatchWindowVisibilityChanged(android.view.View.VISIBLE); }
        else { a.web.dispatchWindowVisibilityChanged(android.view.View.GONE); a.web.onPause(); }
    }

    /** Tickets zijn opgehaald: meteen beginnen lezen, ook als de app op de achtergrond staat. */
    static void shopLive() {
        MainActivity a = self.get();
        if (a == null || a.web == null || a.isDestroyed()) return;
        a.runOnUiThread(() -> { if (a.web != null) a.web.evaluateJavascript("window.__shopLive&&window.__shopLive()", null); });
    }

    static void shopReady() {
        MainActivity a = self.get();
        if (a == null || a.web == null || a.isDestroyed()) return;
        a.web.evaluateJavascript("window.__shop&&window.__shop()", null);
    }

    private WebView web;
    private static String pendingNotif = null;

    private boolean takeNotifIntent(Intent i) {
        if (i == null || !i.hasExtra("nid")) return false;
        try {
            JSONObject o = new JSONObject();
            o.put("id", i.getIntExtra("nid", 0)); o.put("t", i.getStringExtra("nt")); o.put("b", i.getStringExtra("nb"));
            pendingNotif = o.toString();
        } catch (Exception ignored) { }
        i.removeExtra("nid");
        return true;
    }
    private ValueCallback<Uri[]> fileCb;
    private Uri camUri;
    private volatile String pendingShare = "";
    private volatile String pendingCam = "";
    private volatile String pendingDiag = "";
    private static final int CAM_MAX = 3000;
    private volatile String pendingFolder = "";
    private static final int REQ_TREE = 9;
    private static final int REQ_BAK = 10;
    private static final int REQ_SHOP = 11;
    private static final int REQ_DOC = 12;
    private static final String ACTION_INSTALL = "be.mijnfinancien.app.INSTALL_STATUS";

    private final BroadcastReceiver installReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            int st = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
                if (confirm != null) {
                    confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    try { startActivity(confirm); } catch (Exception e) { js("error", "Bevestigen lukte niet"); }
                }
            } else if (st != PackageInstaller.STATUS_SUCCESS) {
                String m = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
                js("error", st == PackageInstaller.STATUS_FAILURE_ABORTED ? "Installatie geannuleerd" : (m != null ? m : "Installatie mislukt"));
            }
        }
    };

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        rememberCrash(getApplicationContext());
        new Thread(() -> Vault.migrate(getApplicationContext())).start();
        self = new java.lang.ref.WeakReference<>(this);
        web = new WebView(this) {
            @Override
            protected void onWindowVisibilityChanged(int visibility) {
                super.onWindowVisibilityChanged(awake ? android.view.View.VISIBLE : visibility);
            }
        };
        web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        web.setBackgroundColor(0xFF0A2540);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(true);

        web.addJavascriptInterface(new Bridge(), "Android");
        try { Mail.schedule(this); } catch (Exception ignored) { }

        IntentFilter f = new IntentFilter(ACTION_INSTALL);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(installReceiver, f, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(installReceiver, f);

        web.setWebViewClient(new WebViewClient() {
            /* Android stopte de pagina (te weinig geheugen of gecrasht): opnieuw openen in plaats van een leeg scherm of een gesloten app */
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                long now = android.os.SystemClock.elapsedRealtime();
                if (now - goneAt < 20_000L) return false;
                goneAt = now;
                dead = true;
                getSharedPreferences("diag", MODE_PRIVATE).edit().putString("page", detail.didCrash() ? "De app-pagina crashte" : "Android stopte de app-pagina (te weinig geheugen)").apply();
                android.view.ViewParent p = view.getParent();
                if (p instanceof android.view.ViewGroup) ((android.view.ViewGroup) p).removeView(view);
                view.destroy();
                if (!isFinishing() && !isDestroyed()) recreate();
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String path = u.getPath();
                if (path == null || path.isEmpty() || path.equals("/")) path = "/index.html";
                try {
                    if (path.startsWith("/_blob/")) {
                        File f = new File(blobDir(), clean(path.substring(7)));
                        if (!f.isFile()) return notFound();
                        return new WebResourceResponse(mime(f.getName()), null, new FileInputStream(f));
                    }
                    InputStream in = getAssets().open(path.substring(1));
                    String m = mime(path);
                    return new WebResourceResponse(m, m.startsWith("text/") || m.endsWith("javascript") || m.endsWith("json") ? "UTF-8" : null, in);
                } catch (IOException e) {
                    return notFound();
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) {
                    String p = u.getPath();
                    if (p != null && p.startsWith("/_blob/")) {
                        openBlob(p.substring(7));
                        return true;
                    }
                    return false;
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (ActivityNotFoundException e) {
                    toast("Geen app gevonden om deze link te openen");
                }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                String[] accept = params.getAcceptTypes();
                List<String> mimes = new ArrayList<>();
                boolean onlyImages = true, anyExt = false;
                if (accept != null) {
                    for (String a : accept) {
                        if (a == null) continue;
                        for (String t : a.split(",")) {
                            t = t.trim().toLowerCase(Locale.ROOT);
                            if (t.isEmpty()) continue;
                            if (t.startsWith(".")) { anyExt = true; onlyImages = false; continue; }
                            mimes.add(t);
                            if (!t.startsWith("image/")) onlyImages = false;
                        }
                    }
                }
                if (mimes.isEmpty() && !anyExt) onlyImages = false;

                if (params.isCaptureEnabled() && onlyImages && startCamera()) return true;

                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                if (anyExt || mimes.isEmpty()) {
                    i.setType("*/*");
                } else if (mimes.size() == 1) {
                    i.setType(mimes.get(0));
                } else {
                    i.setType("*/*");
                    i.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toArray(new String[0]));
                }
                try {
                    startActivityForResult(i, REQ_FILE);
                } catch (ActivityNotFoundException e) {
                    fileCb.onReceiveValue(null);
                    fileCb = null;
                    toast("Geen app gevonden om een bestand te kiezen");
                }
                return true;
            }
        });

        handleShare(getIntent());
        takeNotifIntent(getIntent());
        SharedPreferences dg = getSharedPreferences("diag", MODE_PRIVATE);
        readExitReason(!dg.getString("cam", "").isEmpty());
        if (state == null) dg.edit().remove("cam").apply(); /* verse start: er komt geen foto meer terug */
        String page = dg.getString("page", "");
        if (!page.isEmpty()) { pendingDiag = page; dg.edit().remove("page").apply(); }
        /* restoreState geeft null als er niets te herstellen valt: zonder deze controle blijft het scherm dan leeg */
        if (state == null || web.restoreState(state) == null) web.loadUrl(START);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (takeBank(intent)) { web.evaluateJavascript("window.__bank&&window.__bank()", null); return; }
        handleShare(intent);
        if (takeNotifIntent(intent)) web.evaluateJavascript("window.__notifOpen&&window.__notifOpen()", null);
    }

    private volatile String pendingBank = "";

    /** Terug van de bank: mijnfinancien://bank?code=...&state=... */
    private boolean takeBank(Intent intent) {
        Uri u = intent == null ? null : intent.getData();
        if (u == null || !"mijnfinancien".equals(u.getScheme()) || !"bank".equals(u.getHost())) return false;
        pendingBank = u.getEncodedQuery() == null ? "" : u.getEncodedQuery();
        intent.setData(null);
        return true;
    }

    private boolean handleShare(Intent intent) {
        if (takeBank(intent)) return false;
        if (intent == null || intent.getAction() == null) return false;
        java.util.ArrayList<Uri> uris = new java.util.ArrayList<>();
        String act = intent.getAction();
        if (Intent.ACTION_SEND.equals(act)) { Uri u = intent.getParcelableExtra(Intent.EXTRA_STREAM); if (u != null) uris.add(u); }
        else if (Intent.ACTION_SEND_MULTIPLE.equals(act)) { java.util.ArrayList<Uri> l = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (l != null) uris.addAll(l); }
        else if (Intent.ACTION_VIEW.equals(act)) { if (intent.getData() != null) uris.add(intent.getData()); }
        else return false;
        if (uris.isEmpty()) { toast("Deel een bestand (pdf, foto, CSV of zip) met Mijn financiën"); return false; }
        final Intent src = intent;
        /* nooit op de schermdraad lezen: geeft de andere app het bestand traag door, dan zou alles bevriezen */
        shareBusy = true;
        new Thread(() -> readShare(src, uris)).start();
        android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
        h.postDelayed(() -> { if (shareBusy) toast("Bestand ophalen bij de andere app…"); }, 1500);
        return false;
    }

    private volatile boolean shareBusy = false;

    private void readShare(Intent intent, java.util.ArrayList<Uri> uris) {
        try {
            JSONArray arr = new JSONArray();
            long total = 0;
            for (Uri u : uris) {
                if (arr.length() >= 24) break;
                String name = "gedeeld";
                try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                    if (c != null && c.moveToFirst() && c.getString(0) != null) name = c.getString(0);
                } catch (Exception ignored) { }
                String type = getContentResolver().getType(u);
                if (type == null) type = intent.getType();
                if (type == null || type.endsWith("*")) type = mime(name);
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                try (InputStream in = getContentResolver().openInputStream(u)) {
                    if (in == null) continue;
                    byte[] buf = new byte[65536];
                    int r;
                    while ((r = in.read(buf)) > 0) {
                        bo.write(buf, 0, r);
                        if (total + bo.size() > 40_000_000) throw new IOException("te groot");
                    }
                }
                total += bo.size();
                JSONObject o = new JSONObject();
                o.put("name", name);
                o.put("mime", type);
                o.put("b64", Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
                arr.put(o);
            }
            if (arr.length() == 0) { runOnUiThread(() -> toast("Dit bestand kan niet geopend worden")); return; }
            pendingShare = arr.toString();
            runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.__shared&&window.__shared()", null); });
        } catch (Exception e) {
            runOnUiThread(() -> toast("Deze bestanden zijn samen te groot of kunnen niet geopend worden"));
        } finally {
            shareBusy = false;
        }
    }

    private boolean startCamera() {
        try {
            ContentValues cv = new ContentValues();
            cv.put(MediaStore.Images.Media.DISPLAY_NAME, "bon_" + System.currentTimeMillis() + ".jpg");
            cv.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            cv.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Mijn financien");
            camUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
            if (camUri == null) return false;
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            i.putExtra(MediaStore.EXTRA_OUTPUT, camUri);
            i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(i, REQ_CAM);
            getSharedPreferences("diag", MODE_PRIVATE).edit().putString("cam", camUri.toString()).apply();
            return true;
        } catch (Exception e) {
            if (camUri != null) {
                try { getContentResolver().delete(camUri, null, null); } catch (Exception ignored) { }
                camUri = null;
            }
            return false;
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_SHOP) {
            if (res == RESULT_OK) web.evaluateJavascript("window.__shop&&window.__shop()", null);
            return;
        }
        if (req == REQ_BAK) {
            if (res == RESULT_OK && data != null && data.getData() != null) {
                Uri u = data.getData();
                try { getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (Exception ignored) { }
                getSharedPreferences("bak", MODE_PRIVATE).edit().putString("uri", u.toString()).apply();
                js("bakset", "1");
            } else js("bakset", "");
            return;
        }
        if (req == REQ_DOC) {
            android.content.SharedPreferences sp = getSharedPreferences("docs", MODE_PRIVATE);
            String y = sp.getString("wacht", "");
            if (res == RESULT_OK && data != null && data.getData() != null && y.matches("\\d{4}")) {
                Uri u = data.getData();
                try { getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (Exception ignored) { }
                sp.edit().putString("uri" + y, u.toString()).remove("wacht").apply();
                js("docset", y);
            } else js("docset", "");
            return;
        }
        if (req == REQ_TREE) {
            if (res == RESULT_OK && data != null && data.getData() != null) {
                Uri tree = data.getData();
                try { getContentResolver().takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception ignored) { }
                getSharedPreferences("map", MODE_PRIVATE).edit().putString("tree", tree.toString()).putString("done", "{}").apply();
                js("folderset", folderLabel());
            } else js("folderset", "");
            return;
        }
        if (req == REQ_CAM) { camResult(res); return; }
        if (fileCb == null) return;
        Uri[] result = null;
        if (res == RESULT_OK && req == REQ_FILE && data != null) {
            if (data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                result = new Uri[n];
                for (int k = 0; k < n; k++) result[k] = data.getClipData().getItemAt(k).getUri();
            } else if (data.getData() != null) {
                result = new Uri[]{data.getData()};
            }
        }
        fileCb.onReceiveValue(result);
        fileCb = null;
    }

    private void camResult(int res) {
        SharedPreferences sp = getSharedPreferences("diag", MODE_PRIVATE);
        String saved = sp.getString("cam", "");
        final Uri u = camUri != null ? camUri : saved.isEmpty() ? null : Uri.parse(saved);
        final ValueCallback<Uri[]> cb = fileCb;
        camUri = null;
        fileCb = null;
        sp.edit().remove("cam").apply();
        if (res != RESULT_OK || u == null) {
            if (u != null) try { getContentResolver().delete(u, null, null); } catch (Exception ignored) { }
            if (cb != null) cb.onReceiveValue(null);
            return;
        }
        new Thread(() -> {
            shrinkPhoto(u);
            /* geen wachtende knop meer (app herstart): de foto zelf aan de pagina geven */
            String b64 = cb == null ? photoJson(u) : "";
            runOnUiThread(() -> {
                if (cb != null) cb.onReceiveValue(new Uri[]{u});
                else if (!b64.isEmpty()) {
                    pendingCam = b64;
                    if (web != null && !dead) web.evaluateJavascript("window.__cam&&window.__cam()", null);
                }
            });
        }).start();
    }

    /** Een foto van tientallen megapixels vraagt honderden MB om te lezen: eerst verkleinen (en rechtzetten). */
    private void shrinkPhoto(Uri u) {
        try {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            try (InputStream in = getContentResolver().openInputStream(u)) { BitmapFactory.decodeStream(in, null, o); }
            int lang = Math.max(o.outWidth, o.outHeight);
            if (lang <= CAM_MAX) return;
            BitmapFactory.Options d = new BitmapFactory.Options();
            d.inSampleSize = 1;
            while (lang / (d.inSampleSize * 2) >= CAM_MAX) d.inSampleSize *= 2;
            int draai = 0;
            try (InputStream in = getContentResolver().openInputStream(u)) {
                int e = new ExifInterface(in).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
                draai = e == ExifInterface.ORIENTATION_ROTATE_90 ? 90 : e == ExifInterface.ORIENTATION_ROTATE_180 ? 180 : e == ExifInterface.ORIENTATION_ROTATE_270 ? 270 : 0;
            }
            Bitmap b;
            try (InputStream in = getContentResolver().openInputStream(u)) { b = BitmapFactory.decodeStream(in, null, d); }
            if (b == null) return;
            float sc = Math.min(1f, (float) CAM_MAX / Math.max(b.getWidth(), b.getHeight()));
            Matrix m = new Matrix();
            m.postScale(sc, sc);
            m.postRotate(draai);
            Bitmap k = Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true);
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            k.compress(Bitmap.CompressFormat.JPEG, 90, bo);
            if (k != b) k.recycle();
            b.recycle();
            try (OutputStream os = getContentResolver().openOutputStream(u, "wt")) { bo.writeTo(os); }
        } catch (Exception | OutOfMemoryError ignored) { /* dan blijft de foto zoals ze was */ }
    }

    private String photoJson(Uri u) {
        try (InputStream in = getContentResolver().openInputStream(u)) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[65536];
            int r;
            while ((r = in.read(buf)) > 0) {
                bo.write(buf, 0, r);
                if (bo.size() > 30_000_000) return "";
            }
            JSONObject o = new JSONObject();
            o.put("name", "bon.jpg");
            o.put("mime", "image/jpeg");
            o.put("b64", Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
            return o.toString();
        } catch (Exception | OutOfMemoryError e) {
            return "";
        }
    }

    private static boolean crashHook = false;

    /** Bij een crash de plaats in de code bewaren, zodat de volgende start kan tonen wat er misliep. */
    private static synchronized void rememberCrash(Context c) {
        if (crashHook) return;
        crashHook = true;
        final Thread.UncaughtExceptionHandler old = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
            try {
                StringBuilder s = new StringBuilder();
                Throwable x = e;
                for (int k = 0; x != null && k < 3; k++, x = x.getCause()) {
                    if (k > 0) s.append(" < ");
                    String m = x.getMessage();
                    s.append(x.getClass().getSimpleName()).append(m == null ? "" : ": " + m.substring(0, Math.min(160, m.length())));
                    int n = 0;
                    for (StackTraceElement f : x.getStackTrace()) {
                        if (n >= 4) break;
                        if (n > 0 && !f.getClassName().startsWith("be.mijnfinancien")) continue;
                        s.append(" @").append(f.getClassName().replaceFirst("^.*\\.", "")).append(".").append(f.getMethodName()).append(":").append(f.getLineNumber());
                        n++;
                    }
                }
                c.getSharedPreferences("diag", MODE_PRIVATE).edit().putString("trace", s.substring(0, Math.min(900, s.length()))).commit();
            } catch (Throwable ignored) { }
            if (old != null) old.uncaughtException(t, e);
        });
    }

    /** Waarom stopte de app vorige keer? Alleen bij een crash, of als het tijdens de camera gebeurde. */
    private void readExitReason(boolean tijdensCamera) {
        if (Build.VERSION.SDK_INT < 30) return;
        try {
            SharedPreferences sp = getSharedPreferences("diag", MODE_PRIVATE);
            ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
            List<ApplicationExitInfo> l = am.getHistoricalProcessExitReasons(getPackageName(), 0, 1);
            if (l.isEmpty()) return;
            ApplicationExitInfo x = l.get(0);
            if (x.getTimestamp() <= sp.getLong("exitSeen", 0)) return;
            sp.edit().putLong("exitSeen", x.getTimestamp()).apply();
            int r = x.getReason();
            boolean crash = r == ApplicationExitInfo.REASON_CRASH || r == ApplicationExitInfo.REASON_CRASH_NATIVE || r == ApplicationExitInfo.REASON_ANR;
            if (!crash && !tijdensCamera) return;
            pendingDiag = (tijdensCamera ? "Tijdens de camera. " : "") + "Code " + r + (r == ApplicationExitInfo.REASON_LOW_MEMORY ? " (te weinig geheugen)" : crash ? " (crash)" : "")
                    + " · " + (x.getDescription() == null ? "geen omschrijving" : x.getDescription()) + " · geheugen " + (x.getPss() / 1024) + " MB";
            String tr = sp.getString("trace", "");
            if (!tr.isEmpty()) { pendingDiag += " · " + tr; sp.edit().remove("trace").apply(); }
        } catch (Exception ignored) { }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (dead) return;
        /* Android laat de app crashen als deze toestand te groot wordt (veel schermen na elkaar geopend): dan liever niet bewaren, de app opent gewoon opnieuw */
        try {
            Bundle b = new Bundle();
            web.saveState(b);
            android.os.Parcel p = android.os.Parcel.obtain();
            p.writeBundle(b);
            int size = p.dataSize();
            p.recycle();
            if (size < 200_000) out.putAll(b);
        } catch (Exception ignored) { }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.__back&&window.__back())||''", v -> {
            if (v != null && v.contains("ok")) return;
            if (web.canGoBack()) web.goBack();
            else backDefault();
        });
    }

    private void backDefault() { super.onBackPressed(); }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        super.onRequestPermissionsResult(req, perms, res);
        if (req == 7) js("cal", (res.length > 0 && res[0] == android.content.pm.PackageManager.PERMISSION_GRANTED) ? "1" : "0");
        if (req == 5) js("notif", res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED ? "1" : "0");
    }

    @Override
    protected void onDestroy() {
        try { unregisterReceiver(installReceiver); } catch (Exception ignored) { }
        super.onDestroy();
    }

    private String folderLabel() {
        String t = getSharedPreferences("map", MODE_PRIVATE).getString("tree", "");
        if (t.isEmpty()) return "";
        try { String id = DocumentsContract.getTreeDocumentId(Uri.parse(t)); int i = id.indexOf(':'); return i >= 0 ? id.substring(i + 1) : id; } catch (Exception e) { return "gekozen map"; }
    }

    private void scanFolderNow() {
        SharedPreferences sp = getSharedPreferences("map", MODE_PRIVATE);
        String t = sp.getString("tree", "");
        if (t.isEmpty()) { js("folder", "0"); return; }
        try {
            Uri tree = Uri.parse(t);
            String rootId = DocumentsContract.getTreeDocumentId(tree);
            Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(tree, rootId);
            JSONObject done = new JSONObject(sp.getString("done", "{}"));
            JSONArray out = new JSONArray();
            long total = 0;
            try (Cursor c = getContentResolver().query(kids, new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_MIME_TYPE, DocumentsContract.Document.COLUMN_LAST_MODIFIED}, null, null, null)) {
                while (c != null && c.moveToNext() && out.length() < 24) {
                    String id = c.getString(0), name = c.getString(1), mt = c.getString(2);
                    long mod = c.getLong(3);
                    if (name == null) continue;
                    String ln = name.toLowerCase(java.util.Locale.ROOT);
                    if (!(ln.endsWith(".pdf") || ln.endsWith(".csv") || ln.endsWith(".xlsx") || ln.endsWith(".xls") || ln.endsWith(".json") || ln.endsWith(".jpg") || ln.endsWith(".jpeg") || ln.endsWith(".png") || ln.endsWith(".webp") || ln.endsWith(".zip") || ln.endsWith(".xml"))) continue;
                    if (done.optLong(id, -1) == mod) continue;
                    ByteArrayOutputStream bo = new ByteArrayOutputStream();
                    try (InputStream in = getContentResolver().openInputStream(DocumentsContract.buildDocumentUriUsingTree(tree, id))) {
                        if (in == null) continue;
                        byte[] buf = new byte[65536];
                        int r;
                        while ((r = in.read(buf)) > 0) bo.write(buf, 0, r);
                    }
                    if (total + bo.size() > 40_000_000) break;
                    total += bo.size();
                    JSONObject o = new JSONObject();
                    o.put("name", name);
                    o.put("mime", mt == null ? mime(name) : mt);
                    o.put("b64", Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
                    out.put(o);
                    done.put(id, mod);
                }
            }
            sp.edit().putString("done", done.toString()).apply();
            pendingFolder = out.toString();
            js("folder", String.valueOf(out.length()));
        } catch (Exception e) {
            js("folder", "-1");
        }
    }

    private void js(String type, String msg) {
        runOnUiThread(() -> {
            if (web != null) web.evaluateJavascript("window.__upd&&window.__upd(" + JSONObject.quote(type) + "," + JSONObject.quote(msg == null ? "" : msg) + ")", null);
        });
    }

    private void doUpdate(String apiUrl, String token) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(apiUrl).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("Accept", "application/octet-stream");
            c.setRequestProperty("User-Agent", "MijnFinancien");
            if (token != null && !token.isEmpty()) c.setRequestProperty("Authorization", "Bearer " + token);
            int code = c.getResponseCode();
            int hops = 0;
            while (code >= 300 && code < 400 && hops++ < 5) {
                String loc = c.getHeaderField("Location");
                c.disconnect();
                if (loc == null) break;
                c = (HttpURLConnection) new URL(loc).openConnection();
                c.setInstanceFollowRedirects(false);
                c.setRequestProperty("User-Agent", "MijnFinancien");
                code = c.getResponseCode();
            }
            if (code != 200) { js("error", "Downloaden mislukt (HTTP " + code + ")"); return; }
            long total = c.getContentLengthLong();
            File out = new File(getCacheDir(), "update.apk");
            try (InputStream in = c.getInputStream(); FileOutputStream os = new FileOutputStream(out)) {
                byte[] buf = new byte[16384];
                long done = 0; int r, last = -1;
                while ((r = in.read(buf)) > 0) {
                    os.write(buf, 0, r);
                    done += r;
                    if (total > 0) {
                        int pct = (int) (done * 100 / total);
                        if (pct != last) { last = pct; js("progress", String.valueOf(pct)); }
                    }
                }
            }
            installApk(out);
        } catch (Exception e) {
            js("error", "Downloaden mislukt: " + e.getMessage());
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private void installApk(File apk) throws IOException {
        PackageInstaller pi = getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(getPackageName());
        int id = pi.createSession(params);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (OutputStream os = s.openWrite("app", 0, apk.length()); InputStream in = new FileInputStream(apk)) {
                byte[] buf = new byte[65536];
                int r;
                while ((r = in.read(buf)) > 0) os.write(buf, 0, r);
                s.fsync(os);
            }
            Intent i = new Intent(ACTION_INSTALL).setPackage(getPackageName());
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            PendingIntent pend = PendingIntent.getBroadcast(this, id, i, flags);
            s.commit(pend.getIntentSender());
        }
        js("installing", "");
    }

    @Override
    protected void onPause() {
        super.onPause();
        front = false;
        if (!awake && !dead) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        front = true;
        if (dead) return;
        web.onResume();
        /* de pagina bleef 'zichtbaar' tijdens het lezen: zelf melden dat je terug bent, zodat de pincode en meldingen nagekeken worden */
        if (awake) {
            web.evaluateJavascript("document.dispatchEvent(new Event('visibilitychange'))", null);
            /* de pagina weet niet dat ze weg was en tekent dan niet altijd opnieuw: even verbergen en tonen */
            web.setVisibility(android.view.View.INVISIBLE);
            web.post(() -> { if (!dead) { web.setVisibility(android.view.View.VISIBLE); web.invalidate(); } });
        }
    }

    private File blobDir() {
        File d = new File(getFilesDir(), "blobs");
        if (!d.isDirectory()) d.mkdirs();
        return d;
    }

    private static String clean(String id) {
        return id.replaceAll("[^A-Za-z0-9._-]", "");
    }

    private static String mime(String name) {
        String n = name.toLowerCase(Locale.ROOT);
        HashMap<String, String> m = new HashMap<>();
        m.put("html", "text/html"); m.put("js", "application/javascript"); m.put("css", "text/css");
        m.put("json", "application/json"); m.put("svg", "image/svg+xml"); m.put("png", "image/png");
        m.put("jpg", "image/jpeg"); m.put("jpeg", "image/jpeg"); m.put("webp", "image/webp");
        m.put("gif", "image/gif"); m.put("pdf", "application/pdf"); m.put("csv", "text/csv"); m.put("xml", "text/xml");
        m.put("ics", "text/calendar"); m.put("xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        m.put("txt", "text/plain"); m.put("zip", "application/zip");
        int dot = n.lastIndexOf('.');
        String ext = dot >= 0 ? n.substring(dot + 1) : "";
        String r = m.get(ext);
        return r != null ? r : "application/octet-stream";
    }

    private static String extFor(String mime) {
        if (mime == null) return ".bin";
        switch (mime) {
            case "image/jpeg": return ".jpg";
            case "image/png": return ".png";
            case "image/webp": return ".webp";
            case "image/gif": return ".gif";
            case "application/pdf": return ".pdf";
            default: return ".bin";
        }
    }

    private WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    private void toast(String msg) {
        runOnUiThread(() -> Toast.makeText(this, msg, Toast.LENGTH_LONG).show());
    }

    private Uri writeDownload(String name, String type, byte[] bytes) throws IOException {
        ContentValues cv = new ContentValues();
        cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
        cv.put(MediaStore.Downloads.MIME_TYPE, type);
        cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Mijn financien");
        Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
        if (u == null) throw new IOException("insert failed");
        try (OutputStream os = getContentResolver().openOutputStream(u)) {
            if (os == null) throw new IOException("no stream");
            os.write(bytes);
        }
        return u;
    }

    private void openBlob(String rawId) {
        String id = clean(rawId);
        File f = new File(blobDir(), id);
        if (!f.isFile()) { toast("Bestand niet gevonden"); return; }
        try {
            byte[] bytes = new byte[(int) f.length()];
            try (FileInputStream in = new FileInputStream(f)) {
                int off = 0, r;
                while (off < bytes.length && (r = in.read(bytes, off, bytes.length - off)) > 0) off += r;
            }
            String type = mime(id);
            Uri u = writeDownload("bestand_" + id, type, bytes);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(u, type);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            toast("Geen app gevonden om dit bestand te openen");
        } catch (IOException e) {
            toast("Openen lukte niet");
        }
    }

    private class Bridge {
        @JavascriptInterface
        public String saveBlob(String b64, String type) {
            try {
                byte[] d = Base64.decode(b64, Base64.DEFAULT);
                String id = UUID.randomUUID().toString().replace("-", "") + extFor(type);
                try (FileOutputStream os = new FileOutputStream(new File(blobDir(), id))) {
                    os.write(d);
                }
                return id;
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean saveFile(String name, String type, String b64) {
            try {
                String safe = name.replaceAll("[\\\\/:*?\"<>|]", "_");
                writeDownload(safe, type == null || type.isEmpty() ? mime(safe) : type, Base64.decode(b64, Base64.DEFAULT));
                toast("Opgeslagen in Downloads/Mijn financien: " + safe);
                return true;
            } catch (Exception e) {
                toast("Opslaan lukte niet");
                return false;
            }
        }

        @JavascriptInterface
        public boolean shareFile(String name, String type, String b64) {
            try {
                String safe = name.replaceAll("[\\\\/:*?\"<>|]", "_");
                String mt = type == null || type.isEmpty() ? mime(safe) : type;
                Uri u = writeDownload(safe, mt, Base64.decode(b64, Base64.DEFAULT));
                Intent s = new Intent(Intent.ACTION_SEND);
                s.setType(mt);
                s.putExtra(Intent.EXTRA_STREAM, u);
                s.putExtra(Intent.EXTRA_SUBJECT, safe);
                s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Intent c = Intent.createChooser(s, "Back-up delen");
                c.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(c));
                return true;
            } catch (Exception e) {
                toast("Delen lukte niet");
                return false;
            }
        }

        @JavascriptInterface
        public void httpGet(String id, String url) {
            new Thread(() -> {
                int code = 0;
                String body = "";
                HttpURLConnection c = null;
                try {
                    URL u = new URL(url);
                    String host = u.getHost();
                    if (!"https".equals(u.getProtocol()) || !(host.equals("query1.finance.yahoo.com") || host.equals("query2.finance.yahoo.com") || host.equals("mempool.space"))) {
                        throw new IOException("host niet toegestaan");
                    }
                    c = (HttpURLConnection) u.openConnection();
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(15000);
                    c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) MijnFinancien");
                    c.setRequestProperty("Accept", "application/json");
                    code = c.getResponseCode();
                    InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
                    if (in != null) {
                        ByteArrayOutputStream bo = new ByteArrayOutputStream();
                        byte[] buf = new byte[16384];
                        int r;
                        while ((r = in.read(buf)) > 0 && bo.size() < 2_000_000) bo.write(buf, 0, r);
                        in.close();
                        body = bo.toString("UTF-8");
                    }
                } catch (Exception e) {
                    body = "";
                } finally {
                    if (c != null) c.disconnect();
                }
                final String js = "window.__http&&window.__http(" + JSONObject.quote(id) + "," + code + "," + JSONObject.quote(body) + ")";
                runOnUiThread(() -> { if (web != null) web.evaluateJavascript(js, null); });
            }).start();
        }

        @JavascriptInterface
        public boolean notifAllowed() {
            return Build.VERSION.SDK_INT < 33 || checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void askNotif() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 5);
                else js("notif", "1");
            });
        }

        @JavascriptInterface
        public void notifyNow(int id, String title, String body) {
            NotifReceiver.show(MainActivity.this, id, title, body);
        }

        @JavascriptInterface
        public void schedule(String json) {
            try {
                AlarmManager am = getSystemService(AlarmManager.class);
                SharedPreferences sp = getSharedPreferences("alarms", MODE_PRIVATE);
                for (String s : sp.getString("ids", "").split(",")) {
                    if (s.isEmpty()) continue;
                    int id = Integer.parseInt(s);
                    PendingIntent old = PendingIntent.getBroadcast(MainActivity.this, id, new Intent(MainActivity.this, NotifReceiver.class), PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
                    if (old != null) { am.cancel(old); old.cancel(); }
                }
                JSONArray a = new JSONArray(json);
                StringBuilder ids = new StringBuilder();
                long now = System.currentTimeMillis();
                for (int k = 0; k < a.length() && k < 60; k++) {
                    JSONObject o = a.getJSONObject(k);
                    long at = o.getLong("at");
                    if (at <= now) continue;
                    int id = o.getInt("id");
                    Intent i = new Intent(MainActivity.this, NotifReceiver.class).putExtra("id", id).putExtra("t", o.getString("t")).putExtra("b", o.getString("b"));
                    PendingIntent pi = PendingIntent.getBroadcast(MainActivity.this, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                    if (ids.length() > 0) ids.append(',');
                    ids.append(id);
                }
                sp.edit().putString("ids", ids.toString()).apply();
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void mailKw(String csv) {
            getSharedPreferences("mailkw", MODE_PRIVATE).edit().putString("kw", csv == null ? "" : csv).apply();
        }

        @JavascriptInterface
        public String takeNotif() {
            String s = pendingNotif;
            pendingNotif = null;
            return s == null ? "" : s;
        }

        @JavascriptInterface
        public boolean canBio() {
            try {
                BiometricManager bm = getSystemService(BiometricManager.class);
                return bm != null && bm.canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public void authBio() {
            runOnUiThread(() -> {
                try {
                    BiometricPrompt bp = new BiometricPrompt.Builder(MainActivity.this)
                            .setTitle("Mijn financiën ontgrendelen")
                            .setNegativeButton("Pincode", getMainExecutor(), (d, w) -> js("bio", "cancel"))
                            .build();
                    bp.authenticate(new CancellationSignal(), getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                        @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) { js("bio", "ok"); }
                        @Override public void onAuthenticationError(int code, CharSequence msg) { js("bio", "cancel"); }
                    });
                } catch (Exception e) { js("bio", "cancel"); }
            });
        }

        @JavascriptInterface
        public void updateWidget(String json) {
            try {
                JSONObject o = new JSONObject(json);
                getSharedPreferences("widget", MODE_PRIVATE).edit()
                        .putString("l1", o.optString("l1")).putString("v1", o.optString("v1"))
                        .putString("l2", o.optString("l2")).putString("v2", o.optString("v2"))
                        .putString("u", o.optString("u")).apply();
                WidgetProvider.refresh(MainActivity.this);
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public boolean notifAccess() {
            String flat = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
            return flat != null && flat.contains(new ComponentName(MainActivity.this, BankNotifListener.class).flattenToString());
        }

        @JavascriptInterface
        public void openNotifAccess() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); } catch (Exception e) { toast("Open Instellingen → Meldingen → Toegang tot meldingen"); }
            });
        }

        @JavascriptInterface
        public String notifApps() { return getSharedPreferences("bankmeld", MODE_PRIVATE).getString("apps", "{}"); }

        @JavascriptInterface
        public void setNotifApp(String pkg, boolean on) {
            SharedPreferences sp = getSharedPreferences("bankmeld", MODE_PRIVATE);
            try { JSONObject a = new JSONObject(sp.getString("apps", "{}")); JSONObject o = a.optJSONObject(pkg); if (o != null) { o.put("on", on); a.put(pkg, o); sp.edit().putString("apps", a.toString()).apply(); } } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public String takeNotifs() {
            SharedPreferences sp = getSharedPreferences("bankmeld", MODE_PRIVATE);
            String q = sp.getString("q", "[]");
            sp.edit().putString("q", "[]").apply();
            return q;
        }

        @JavascriptInterface
        public void pickFolder() {
            runOnUiThread(() -> {
                try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE), REQ_TREE); } catch (Exception e) { toast("Kan geen map kiezen"); }
            });
        }

        @JavascriptInterface
        public String folderName() { return folderLabel(); }

        @JavascriptInterface
        public void clearFolder() { getSharedPreferences("map", MODE_PRIVATE).edit().clear().apply(); }

        @JavascriptInterface
        public void scanFolder() { new Thread(MainActivity.this::scanFolderNow).start(); }

        @JavascriptInterface
        public String takeFolder() { String s = pendingFolder; pendingFolder = ""; return s; }

        @JavascriptInterface
        public void bakPick() {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, "Mijn financien back-up.json");
                    startActivityForResult(i, REQ_BAK);
                } catch (Exception e) { toast("Kan geen bestand kiezen"); }
            });
        }

        @JavascriptInterface
        public void bakOpen() {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json", "text/plain", "application/octet-stream"});
                    startActivityForResult(i, REQ_BAK);
                } catch (Exception e) { toast("Kan geen bestand kiezen"); }
            });
        }

        @JavascriptInterface
        public void bakRead() {
            new Thread(() -> {
                String u = getSharedPreferences("bak", MODE_PRIVATE).getString("uri", "");
                if (u.isEmpty()) { js("bakre", "geen bestand gekozen"); return; }
                try (java.io.InputStream is = getContentResolver().openInputStream(Uri.parse(u))) {
                    if (is == null) throw new Exception("geen toegang");
                    java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                    byte[] b = new byte[65536]; int n;
                    while ((n = is.read(b)) > 0) { bo.write(b, 0, n); if (bo.size() > 60_000_000) throw new Exception("bestand te groot"); }
                    js("bakr", new String(bo.toByteArray(), java.nio.charset.StandardCharsets.UTF_8));
                } catch (Exception e) { js("bakre", String.valueOf(e.getMessage())); }
            }).start();
        }

        @JavascriptInterface
        public void openTimelineSettings() {
            runOnUiThread(() -> {
                String[] acts = {"com.google.android.gms.location.settings.TIMELINE", "com.google.android.gms.location.settings.LOCATION_HISTORY"};
                for (String a : acts) {
                    try { Intent i = new Intent(a).setPackage("com.google.android.gms"); if (i.resolveActivity(getPackageManager()) != null) { startActivity(i); return; } } catch (Exception ignored) { }
                }
                try { startActivity(new Intent(android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS)); } catch (Exception e) { toast("Kan de locatie-instellingen niet openen"); }
            });
        }

        @JavascriptInterface
        public void openMapsTimeline() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/maps/timeline")).setPackage("com.google.android.apps.maps")); }
                catch (Exception e) { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/maps/timeline"))); } catch (Exception e2) { toast("Google Maps niet gevonden"); } }
            });
        }

        /** Stuurt een kassaticket (winkel, datum, artikelen) rechtstreeks naar de app Voorraad, zonder tussenbestand. */
        @JavascriptInterface
        public boolean naarVoorraad(String json) {
            if (json == null || json.isEmpty() || json.length() > 100000) return false;
            try {
                startActivity(new Intent(Intent.ACTION_SEND)
                        .setType("application/vnd.voorraad.ticket+json")
                        .setPackage("be.voorraad.app")
                        .putExtra(Intent.EXTRA_TEXT, json)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return true;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public boolean calAllowed() {
            return android.os.Build.VERSION.SDK_INT < 23 || checkSelfPermission(android.Manifest.permission.READ_CALENDAR) == android.content.pm.PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void askCal() {
            runOnUiThread(() -> { if (android.os.Build.VERSION.SDK_INT >= 23) requestPermissions(new String[]{android.Manifest.permission.READ_CALENDAR}, 7); });
        }

        @JavascriptInterface
        public String calEvents(String fromMs, String toMs) {
            org.json.JSONArray out = new org.json.JSONArray();
            if (!calAllowed()) return out.toString();
            try {
                android.net.Uri.Builder b = android.provider.CalendarContract.Instances.CONTENT_URI.buildUpon();
                android.content.ContentUris.appendId(b, Long.parseLong(fromMs));
                android.content.ContentUris.appendId(b, Long.parseLong(toMs));
                String[] cols = {android.provider.CalendarContract.Instances.TITLE, android.provider.CalendarContract.Instances.EVENT_LOCATION, android.provider.CalendarContract.Instances.BEGIN, android.provider.CalendarContract.Instances.END, android.provider.CalendarContract.Instances.ALL_DAY};
                try (android.database.Cursor c = getContentResolver().query(b.build(), cols, null, null, android.provider.CalendarContract.Instances.BEGIN + " ASC")) {
                    int n = 0;
                    while (c != null && c.moveToNext() && n < 5000) {
                        org.json.JSONObject o = new org.json.JSONObject();
                        o.put("t", c.getString(0) == null ? "" : c.getString(0));
                        o.put("l", c.getString(1) == null ? "" : c.getString(1));
                        o.put("s", c.getLong(2)); o.put("e", c.getLong(3)); o.put("a", c.getInt(4));
                        out.put(o); n++;
                    }
                }
            } catch (Exception ignored) { }
            return out.toString();
        }

        @JavascriptInterface
        public boolean bakHas() { return !getSharedPreferences("bak", MODE_PRIVATE).getString("uri", "").isEmpty(); }

        @JavascriptInterface
        public void bakDel() {
            String u = getSharedPreferences("bak", MODE_PRIVATE).getString("uri", "");
            try { if (!u.isEmpty()) getContentResolver().releasePersistableUriPermission(Uri.parse(u), Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (Exception ignored) { }
            getSharedPreferences("bak", MODE_PRIVATE).edit().clear().apply();
        }

        @JavascriptInterface
        public void bakWrite(String json) {
            new Thread(() -> {
                String u = getSharedPreferences("bak", MODE_PRIVATE).getString("uri", "");
                try (OutputStream os = getContentResolver().openOutputStream(Uri.parse(u), "wt")) {
                    if (os == null) throw new Exception("geen toegang");
                    os.write(json.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                    js("bak", "1");
                } catch (Exception e) { js("bak", "0" + e.getMessage()); }
            }).start();
        }

        /* ---- jaarbestand met documenten op Drive: alles via losse bestanden, dus zonder grens op de grootte ---- */
        private String docUri(String y) { return y != null && y.matches("\\d{4}") ? getSharedPreferences("docs", MODE_PRIVATE).getString("uri" + y, "") : ""; }
        private java.io.File docDir(String y) { return new java.io.File(getCacheDir(), "docs" + y); }
        private void docStart(String y, Intent i) {
            if (y == null || !y.matches("\\d{4}")) return;
            getSharedPreferences("docs", MODE_PRIVATE).edit().putString("wacht", y).apply();
            runOnUiThread(() -> { try { startActivityForResult(i, REQ_DOC); } catch (Exception e) { toast("Kan geen bestand kiezen"); js("docset", ""); } });
        }
        private JSONObject docInfo(DocZip.Info n) throws Exception {
            JSONArray a = new JSONArray();
            for (String[] d : n.docs) a.put(new JSONArray().put(d[0]).put(d[1]).put(Long.parseLong(d[2])));
            return new JSONObject().put("st", n.state).put("docs", a);
        }

        @JavascriptInterface
        public String docNet() {
            try {
                android.net.ConnectivityManager cm = (android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
                android.net.NetworkInfo ni = cm.getActiveNetworkInfo();
                if (ni == null || !ni.isConnected()) return "geen";
                return cm.isActiveNetworkMetered() ? "mobiel" : "wifi";
            } catch (Exception e) { return "geen"; }
        }

        @JavascriptInterface
        public boolean docHas(String y) { return !docUri(y).isEmpty(); }

        @JavascriptInterface
        public void docPick(String y) { docStart(y, new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/zip").putExtra(Intent.EXTRA_TITLE, "Mijn financien documenten " + y + ".zip")); }

        @JavascriptInterface
        public void docOpen(String y) { docStart(y, new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/zip", "application/x-zip-compressed", "application/octet-stream"})); }

        @JavascriptInterface
        public void docDel(String y) {
            String u = docUri(y);
            try { if (!u.isEmpty()) getContentResolver().releasePersistableUriPermission(Uri.parse(u), Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (Exception ignored) { }
            getSharedPreferences("docs", MODE_PRIVATE).edit().remove("uri" + y).apply();
            docEnd(y);
        }

        @JavascriptInterface
        public void docEnd(String y) { if (y != null && y.matches("\\d{4}")) DocZip.wipe(docDir(y)); }

        /* grootte en laatste wijziging, zonder het bestand op te halen */
        @JavascriptInterface
        public void docStat(String y) {
            new Thread(() -> {
                long sz = -1, md = 0;
                try (Cursor c = getContentResolver().query(Uri.parse(docUri(y)), null, null, null, null)) {
                    if (c != null && c.moveToFirst()) {
                        int a = c.getColumnIndex(android.provider.OpenableColumns.SIZE), b = c.getColumnIndex(DocumentsContract.Document.COLUMN_LAST_MODIFIED);
                        if (a >= 0 && !c.isNull(a)) sz = c.getLong(a);
                        if (b >= 0 && !c.isNull(b)) md = c.getLong(b);
                    }
                } catch (Exception ignored) { }
                js("docs", sz + "|" + md);
            }).start();
        }

        @JavascriptInterface
        public void docRead(String y, boolean redden) {
            new Thread(() -> {
                String u = docUri(y);
                try {
                    if (u.isEmpty()) throw new Exception("geen bestand gekozen");
                    java.io.File d = docDir(y), in = new java.io.File(d, "in.zip");
                    DocZip.wipe(d);
                    if (!d.mkdirs()) throw new Exception("geen plaats op dit toestel");
                    long t = 0, last = 0;
                    try (java.io.InputStream is = getContentResolver().openInputStream(Uri.parse(u)); OutputStream os = new java.io.FileOutputStream(in)) {
                        if (is == null) throw new Exception("geen toegang");
                        byte[] b = new byte[65536]; int n;
                        while ((n = is.read(b)) > 0) { os.write(b, 0, n); t += n; if (t - last > 2_000_000) { last = t; js("docp", "Ophalen|" + t); } }
                    }
                    DocZip.Info i = DocZip.check(in, y);
                    if (i.state == DocZip.DAMAGED && redden) {
                        java.io.File r = new java.io.File(d, "nieuw"), g = new java.io.File(d, "goed.zip");
                        DocZip.salvage(in, r);
                        i = DocZip.build(null, r, new java.util.HashSet<>(), y, g);
                        DocZip.wipe(r); in.delete();
                        if (!g.renameTo(in)) throw new Exception("herstellen lukte niet");
                    }
                    js("docl", docInfo(i).toString());
                } catch (Exception e) { docEnd(y); js("docl", "!" + e.getMessage()); }
            }).start();
        }

        /* een document in stukken naar de app; leeg = klaar, "!" = mislukt */
        @JavascriptInterface
        public String docGet(String y, String id, String off) {
            java.io.File d = docDir(y), f = new java.io.File(d, "uit.tmp");
            try {
                long o = Long.parseLong(off);
                if (o == 0 && (!DocZip.goodId(id) || !DocZip.extract(new java.io.File(d, "in.zip"), id, f))) return "!";
                try (java.io.RandomAccessFile r = new java.io.RandomAccessFile(f, "r")) {
                    if (o >= r.length()) { f.delete(); return ""; }
                    r.seek(o);
                    byte[] b = new byte[(int) Math.min(1_500_000, r.length() - o)];
                    r.readFully(b);
                    return android.util.Base64.encodeToString(b, android.util.Base64.NO_WRAP);
                }
            } catch (Exception e) { return "!"; }
        }

        @JavascriptInterface
        public boolean docPut(String y, String id, String name, String b64, boolean first) {
            if (y == null || !y.matches("\\d{4}") || !DocZip.goodId(id)) return false;
            java.io.File d = new java.io.File(docDir(y), "nieuw");
            d.mkdirs();
            try (OutputStream os = new java.io.FileOutputStream(new java.io.File(d, DocZip.safeName(id, name)), !first)) { os.write(android.util.Base64.decode(b64, android.util.Base64.DEFAULT)); return true; }
            catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public void docWrite(String y, String weg) {
            new Thread(() -> {
                try {
                    java.io.File d = docDir(y), in = new java.io.File(d, "in.zip"), out = new java.io.File(d, "uit.zip");
                    java.util.Set<String> drop = new java.util.HashSet<>(java.util.Arrays.asList(weg.split(",")));
                    DocZip.Info i = DocZip.build(in, new java.io.File(d, "nieuw"), drop, y, out);
                    long t = 0, last = 0;
                    try (java.io.InputStream is = new java.io.FileInputStream(out); OutputStream os = getContentResolver().openOutputStream(Uri.parse(docUri(y)), "wt")) {
                        if (os == null) throw new Exception("geen toegang");
                        byte[] b = new byte[65536]; int n;
                        while ((n = is.read(b)) > 0) { os.write(b, 0, n); t += n; if (t - last > 2_000_000) { last = t; js("docp", "Bewaren|" + t); } }
                    }
                    js("docw", docInfo(i).put("size", out.length()).toString());
                } catch (Exception e) { js("docw", "!" + e.getMessage()); }
                docEnd(y);
            }).start();
        }

        @JavascriptInterface
        public void mailSave(String user, String pass, String host) {
            Vault.put(MainActivity.this, "mail_user", user);
            Vault.put(MainActivity.this, "mail_pass", pass);
            Vault.put(MainActivity.this, "mail_host", host == null || host.isEmpty() ? "imap.gmail.com" : host);
            Mail.schedule(MainActivity.this);
        }

        @JavascriptInterface
        public boolean mailHas() { return Mail.has(MainActivity.this); }

        @JavascriptInterface
        public void mailDel() {
            Vault.del(MainActivity.this, "mail_user", "mail_pass", "mail_host");
            getSharedPreferences("mail", MODE_PRIVATE).edit().clear().apply();
            Mail.schedule(MainActivity.this);
        }

        @JavascriptInterface
        public void mailCheck(int days) {
            new Thread(() -> {
                String js;
                /* toestel wakker houden tijdens een lange zoektocht, anders valt de verbinding weg */
                android.os.PowerManager.WakeLock wl = null;
                android.net.wifi.WifiManager.WifiLock wf = null;
                try {
                    android.os.PowerManager pm = (android.os.PowerManager) getSystemService(POWER_SERVICE);
                    if (pm != null) { wl = pm.newWakeLock(android.os.PowerManager.PARTIAL_WAKE_LOCK, "mf:mail"); wl.acquire(45 * 60 * 1000L); }
                    android.net.wifi.WifiManager wm = (android.net.wifi.WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
                    if (wm != null) { wf = wm.createWifiLock(android.net.wifi.WifiManager.WIFI_MODE_FULL_HIGH_PERF, "mf:mail"); wf.acquire(); }
                } catch (Exception ignored) { }
                try {
                    JSONArray a = Mail.fetch(MainActivity.this, days, new Mail.Progress() {
                        public void step(int done, int total, int found) {
                            final String p = "window.__mailP&&window.__mailP(" + done + "," + total + "," + found + ")";
                            runOnUiThread(() -> { if (web != null) web.evaluateJavascript(p, null); });
                        }
                        public void batch(JSONArray part) {
                            final String b = "window.__mailB&&window.__mailB(" + JSONObject.quote(part.toString()) + ")";
                            runOnUiThread(() -> { if (web != null) web.evaluateJavascript(b, null); });
                        }
                    });
                    js = "window.__mail&&window.__mail(true," + JSONObject.quote(a.toString()) + (Mail.stop ? ",1" : "") + ")";
                } catch (Exception e) {
                    String m = String.valueOf(e.getMessage());
                    if (m.contains("AUTHENTICATIONFAILED") || m.toLowerCase().contains("invalid credentials")) m = "aanmelden geweigerd: controleer het adres en het app-wachtwoord";
                    else if (Mail.isConn(e)) m = "de verbinding met je mailbox viel meerdere keren weg (zwak netwerk?). Wat al gevonden was, is bewaard; probeer straks opnieuw";
                    js = "window.__mail&&window.__mail(false," + JSONObject.quote(m) + ")";
                }
                try { if (wl != null && wl.isHeld()) wl.release(); } catch (Exception ignored) { }
                try { if (wf != null && wf.isHeld()) wf.release(); } catch (Exception ignored) { }
                final String f = js;
                runOnUiThread(() -> { if (web != null) web.evaluateJavascript(f, null); });
            }).start();
        }

        @JavascriptInterface
        public void mailStop() { Mail.stop = true; }

        /* rekeningnummers en stortingen op beurzen in alle mails zoeken */
        @JavascriptInterface
        public void mailIb(int days, boolean pdf) {
            new Thread(() -> {
                android.os.PowerManager.WakeLock wl = null;
                android.net.wifi.WifiManager.WifiLock wf = null;
                try {
                    android.os.PowerManager pm = (android.os.PowerManager) getSystemService(POWER_SERVICE);
                    if (pm != null) { wl = pm.newWakeLock(android.os.PowerManager.PARTIAL_WAKE_LOCK, "mf:mailib"); wl.acquire(90 * 60 * 1000L); }
                    android.net.wifi.WifiManager wm = (android.net.wifi.WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
                    if (wm != null) { wf = wm.createWifiLock(android.net.wifi.WifiManager.WIFI_MODE_FULL_HIGH_PERF, "mf:mailib"); wf.acquire(); }
                } catch (Exception ignored) { }
                String js;
                try {
                    Mail.scan(MainActivity.this, days, pdf, new Mail.Progress() {
                        public void step(int done, int total, int found) { run("window.__mibP&&window.__mibP(" + done + "," + total + ")"); }
                        public void batch(JSONArray part) { run("window.__mibB&&window.__mibB(" + JSONObject.quote(part.toString()) + ")"); }
                    });
                    js = "window.__mibE&&window.__mibE(true,''" + (Mail.stopScan ? ",1" : "") + ")";
                } catch (Exception e) { js = "window.__mibE&&window.__mibE(false," + JSONObject.quote(mailErr(e)) + ")"; }
                try { if (wl != null && wl.isHeld()) wl.release(); } catch (Exception ignored) { }
                try { if (wf != null && wf.isHeld()) wf.release(); } catch (Exception ignored) { }
                run(js);
            }).start();
        }

        private void run(final String js) { runOnUiThread(() -> { if (web != null) web.evaluateJavascript(js, null); }); }

        private String mailErr(Exception e) {
            String m = String.valueOf(e.getMessage());
            if (m.contains("AUTHENTICATIONFAILED") || m.toLowerCase().contains("invalid credentials")) return "aanmelden geweigerd: controleer het adres en het app-wachtwoord";
            return Mail.isConn(e) ? "de verbinding met je mailbox viel weg. Wat al gevonden is, blijft staan" : m;
        }

        @JavascriptInterface
        public void mailIbStop() { Mail.stopScan = true; Mail.ROOM.release(); }

        @JavascriptInterface
        public void mailIbAck() { Mail.ROOM.release(); }

        @JavascriptInterface
        public void mailOne(String uid, String val) {
            new Thread(() -> {
                String js;
                try { js = "window.__mibM&&window.__mibM(true," + JSONObject.quote(Mail.one(MainActivity.this, uid, val).toString()) + "," + JSONObject.quote(uid) + ")"; }
                catch (Exception e) { js = "window.__mibM&&window.__mibM(false," + JSONObject.quote(mailErr(e)) + "," + JSONObject.quote(uid) + ")"; }
                run(js);
            }).start();
        }

        /* één factuurmail met bijlagen ophalen, op het moment dat je ze nakijkt */
        @JavascriptInterface
        public void mailDoc(String id) {
            new Thread(() -> {
                String js;
                try { js = "window.__mailD&&window.__mailD(true," + JSONObject.quote(Mail.doc(MainActivity.this, id).toString()) + "," + JSONObject.quote(id) + ")"; }
                catch (Exception e) { js = "window.__mailD&&window.__mailD(false," + JSONObject.quote(mailErr(e)) + "," + JSONObject.quote(id) + ")"; }
                run(js);
            }).start();
        }

        @JavascriptInterface
        public String mailTake() {
            SharedPreferences sp = getSharedPreferences("mail", MODE_PRIVATE);
            String s = sp.getString("pending", "[]");
            sp.edit().putString("pending", "[]").apply();
            return s;
        }

        /* API-sleutels voor Claude en Gemini: in de afgeschermde voorkeuren (keys.xml), die niet mee in de Google-back-up gaan */
        @JavascriptInterface
        public void aiKeySet(String name, String val) {
            if (name == null || !name.matches("mf-(api|gemini)-key")) return;
            Vault.put(MainActivity.this, "ai:" + name, val);
        }

        @JavascriptInterface
        public String aiKeyGet(String name) {
            if (name == null || !name.matches("mf-(api|gemini)-key")) return "";
            return Vault.get(MainActivity.this, "ai:" + name);
        }

        @JavascriptInterface
        public void exSave(String name, String json) { if (Exchanges.known(name)) Vault.put(MainActivity.this, name, json); }

        @JavascriptInterface
        public boolean exHas(String name) { return Exchanges.known(name) && Vault.has(MainActivity.this, name); }

        @JavascriptInterface
        public void exDel(String name) { if (Exchanges.known(name)) Vault.del(MainActivity.this, name); }

        @JavascriptInterface
        public void exFetch(String name) { exRun(name, false); }

        /** Alles van het laatste jaar opnieuw, om gemiste trades te vinden. Verandert niets aan de bewaarde startdatum. */
        @JavascriptInterface
        public void exFetchFull(String name) { exRun(name, true); }

        /** Pas als de app alles bewaard heeft, schuift de startdatum voor de volgende keer op. */
        @JavascriptInterface
        public void exDone(String name, String next) {
            if (!Exchanges.known(name) || !Vault.has(MainActivity.this, name)) return;
            try {
                JSONObject k = new JSONObject(Vault.read(MainActivity.this, name)), n = new JSONObject(next);
                if (n.optLong("since") > 0) k.put("since", n.optLong("since"));
                if (n.has("coins")) k.put("coins", n.getJSONArray("coins"));
                Vault.put(MainActivity.this, name, k.toString());
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public boolean ebSave(String app, String pem) { return app != null && pem != null && Bank.save(MainActivity.this, app.trim(), pem); }

        @JavascriptInterface
        public boolean ebHas() { return Vault.has(MainActivity.this, "eb"); }

        @JavascriptInterface
        public void ebDel() { Vault.del(MainActivity.this, "eb"); }

        @JavascriptInterface
        public void ebCall(String id, String method, String path, String body) {
            new Thread(() -> {
                JSONObject r;
                try { r = Bank.call(MainActivity.this, method, path, body); }
                catch (Exception e) {
                    r = new JSONObject();
                    try { r.put("code", "SLEUTEL_ONLEESBAAR".equals(e.getMessage()) ? 401 : 0).put("body", "").put("err", e instanceof IOException ? "geen verbinding" : String.valueOf(e.getMessage())); } catch (Exception ignored) { }
                }
                final String s = "window.__eb&&window.__eb(" + JSONObject.quote(id) + "," + JSONObject.quote(r.toString()) + ")";
                runOnUiThread(() -> { if (web != null) web.evaluateJavascript(s, null); });
            }).start();
        }

        /** De aanmeldpagina van je bank opent in je gewone browser, nooit in de app zelf. */
        @JavascriptInterface
        public boolean ebOpen(String url) {
            if (url == null || !url.startsWith("https://")) return false;
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE)); return true; }
            catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public String ebTake() { String s = pendingBank; pendingBank = ""; return s; }

        /** Staan alle sleutels versleuteld? */
        @JavascriptInterface
        public boolean keysSafe() { return Vault.safe(MainActivity.this); }

        @JavascriptInterface
        public void mailPause(boolean on) {
            getSharedPreferences("hub", MODE_PRIVATE).edit().putBoolean("mailPause", on).apply();
            Mail.schedule(MainActivity.this);
        }

        private void exRun(String name, boolean full) {
            if (!Exchanges.known(name)) return;
            new Thread(() -> js("ex", Exchanges.result(MainActivity.this, name, full).toString())).start();
        }

        /** Dagelijks ophalen op de achtergrond instellen: {on, ex:[beurzen], eb:[{u,h}], seen:[...]}. */
        @JavascriptInterface
        public void bgSet(String json) { SyncJob.set(MainActivity.this, json); Mail.schedule(MainActivity.this); }

        @JavascriptInterface
        public String bgRead() { return SyncJob.read(MainActivity.this).toString(); }

        @JavascriptInterface
        public void bgClear() { SyncJob.clear(MainActivity.this); }

        /* delhaize.be in een eigen venster, los van de gegevens van de app */
        @JavascriptInterface
        public void shopOpen(String script) {
            runOnUiThread(() -> {
                ShopActivity.script = script;
                ShopActivity.site = "delhaize";
                startActivityForResult(new Intent(MainActivity.this, ShopActivity.class), REQ_SHOP);
            });
        }

        @JavascriptInterface
        public void shopOpenSite(String site, String script) {
            if (!"doccle".equals(site) && !"acv".equals(site)) return;
            runOnUiThread(() -> {
                ShopActivity.script = script;
                ShopActivity.site = site;
                startActivityForResult(new Intent(MainActivity.this, ShopActivity.class), REQ_SHOP);
            });
        }

        @JavascriptInterface
        public String shopTake() { return ShopActivity.take(MainActivity.this); }

        @JavascriptInterface
        public String shopTakeLive() { return ShopActivity.takeLive(5); }

        @JavascriptInterface
        public void shopDone() { ShopActivity.done(MainActivity.this); }

        /** Melding met voortgang; houdt de app actief als je naar een andere app gaat. Leeg = klaar. */
        @JavascriptInterface
        public void shopBusy(String text) {
            if (text == null || text.isEmpty()) TicketService.stop(TicketService.READ);
            else TicketService.show(MainActivity.this, TicketService.READ, text);
        }

        /** Mag de app op de achtergrond doorwerken zonder batterijbeperking? */
        @JavascriptInterface
        public boolean battOk() {
            return getSystemService(android.os.PowerManager.class).isIgnoringBatteryOptimizations(getPackageName());
        }

        @JavascriptInterface
        public void battAsk() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())));
                } catch (Exception e) {
                    startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
                }
            });
        }

        @JavascriptInterface
        public void shopOut() {
            runOnUiThread(() -> {
                android.webkit.CookieManager.getInstance().removeAllCookies(null);
                android.webkit.WebStorage.getInstance().deleteOrigin("https://www.delhaize.be");
                android.webkit.WebStorage.getInstance().deleteOrigin("https://secure.doccle.be");
                android.webkit.WebStorage.getInstance().deleteOrigin("https://www.hetacv.be");
            });
        }

        @JavascriptInterface
        public String takeCam() {
            String s = pendingCam;
            pendingCam = "";
            return s;
        }

        @JavascriptInterface
        public String takeDiag() {
            String s = pendingDiag;
            pendingDiag = "";
            return s;
        }

        @JavascriptInterface
        public String takeShare() {
            String s = pendingShare;
            pendingShare = "";
            return s;
        }

        @JavascriptInterface
        public int versionCode() {
            try {
                PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0);
                return (int) p.getLongVersionCode();
            } catch (Exception e) { return 0; }
        }

        @JavascriptInterface
        public String versionName() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public boolean canInstall() {
            return getPackageManager().canRequestPackageInstalls();
        }

        @JavascriptInterface
        public void openInstallSettings() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
                } catch (Exception e) { toast("Open Instellingen → Apps → Mijn financiën → Onbekende apps installeren"); }
            });
        }

        @JavascriptInterface
        public void installUpdate(String url, String token) {
            if (url == null || !url.startsWith("https://api.github.com/")) { js("error", "Ongeldig downloadadres"); return; }
            new Thread(() -> doUpdate(url, token)).start();
        }

        @JavascriptInterface
        public void openBlob(String id) {
            runOnUiThread(() -> MainActivity.this.openBlob(id));
        }
    }
}
