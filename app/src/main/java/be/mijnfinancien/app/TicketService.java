package be.mijnfinancien.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

/** Houdt de app actief terwijl kassatickets opgehaald en gelezen worden, met een melding met de voortgang. */
public class TicketService extends Service {
    static volatile boolean running = false;
    static volatile String title = "Kassatickets van Delhaize";
    private static final String CHANNEL = "tickets";
    private static final int ID = 4100;
    private final Handler h = new Handler(Looper.getMainLooper());
    private PowerManager.WakeLock wl;

    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static TicketService inst;
    private static boolean want = false, starting = false;

    /* Alles op de hoofdthread. Een start die nog onderweg is, mag niet gestopt worden voor startForeground: dan crasht Android de app. */
    static void show(Context ctx, String text) {
        final Context c = ctx.getApplicationContext();
        MAIN.post(() -> {
            want = true;
            if (inst != null) { inst.update(text); return; }
            if (starting) return;
            try {
                c.startForegroundService(new Intent(c, TicketService.class).putExtra("t", text));
                starting = true;
            } catch (Exception e) {
                /* starten mag niet vanaf de achtergrond; de import zelf gaat gewoon door */
            }
        });
    }

    static void stop(Context ctx) {
        MAIN.post(() -> {
            want = false;
            if (inst != null) inst.stopSelf();
        });
    }

    private void update(String t) {
        getSystemService(NotificationManager.class).notify(ID, note(t));
        alive();
    }

    private Notification note(String t) {
        PendingIntent open = PendingIntent.getActivity(this, 0, getPackageManager().getLaunchIntentForPackage(getPackageName()), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle(title)
                .setContentText(t == null ? "Bezig…" : t)
                .setContentIntent(open)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .build();
    }

    private void alive() {
        if (wl == null) {
            wl = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "mf:tickets");
            wl.setReferenceCounted(false);
        }
        wl.acquire(10 * 60 * 1000L);
        /* tien minuten geen voortgang: niet blijven hangen */
        h.removeCallbacksAndMessages(null);
        h.postDelayed(this::stopSelf, 10 * 60 * 1000L);
    }

    @Override
    public int onStartCommand(Intent in, int flags, int startId) {
        String t = in == null ? null : in.getStringExtra("t");
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CHANNEL) == null) nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Tickets en documenten ophalen", NotificationManager.IMPORTANCE_LOW));
        starting = false;
        try {
            startForeground(ID, note(t), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } catch (Exception e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (!want) { stopSelf(); return START_NOT_STICKY; }
        inst = this;
        running = true;
        alive();
        return START_NOT_STICKY;
    }

    @Override
    public void onTimeout(int startId, int type) { stopSelf(); }

    @Override
    public void onDestroy() {
        running = false;
        inst = null;
        h.removeCallbacksAndMessages(null);
        if (wl != null && wl.isHeld()) wl.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent i) { return null; }
}
