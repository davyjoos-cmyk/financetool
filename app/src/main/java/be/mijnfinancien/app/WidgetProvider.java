package be.mijnfinancien.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class WidgetProvider extends AppWidgetProvider {
    static RemoteViews build(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences("widget", Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget);
        v.setTextViewText(R.id.w_l1, p.getString("l1", "Nog te besteden"));
        v.setTextViewText(R.id.w_v1, p.getString("v1", "Open de app"));
        v.setTextViewText(R.id.w_l2, p.getString("l2", "Nettovermogen"));
        v.setTextViewText(R.id.w_v2, p.getString("v2", "–"));
        v.setTextViewText(R.id.w_u, p.getString("u", ""));
        Intent open = new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(ctx, 77, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return v;
    }

    static void refresh(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        m.updateAppWidget(new ComponentName(ctx, WidgetProvider.class), build(ctx));
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, build(ctx));
    }
}
