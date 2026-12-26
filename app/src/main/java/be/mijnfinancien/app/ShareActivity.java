package be.mijnfinancien.app;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Bundle;

/** Ontvangt gedeelde bestanden en opent Mijn financiën in een eigen taak, niet bovenop de app van waaruit je deelt. */
public class ShareActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            Intent in = getIntent();
            Intent f = new Intent(in);
            f.setComponent(new ComponentName(this, MainActivity.class));
            f.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (in.getClipData() != null) f.setClipData(in.getClipData());
            startActivity(f);
        } catch (Exception ignored) { }
        finish();
    }
}
