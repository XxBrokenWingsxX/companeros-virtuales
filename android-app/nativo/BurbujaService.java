package mx.david.companerosvirtuales.android;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.IBinder;
import android.os.SystemClock;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.webkit.WebViewAssetLoader;

/** Compa flotante: una ventanita sobre otras apps con un WebView transparente. Se arrastra; un toque abre la app. */
public class BurbujaService extends Service {
    static final int ID = 7;
    public static volatile boolean activa = false;
    private WindowManager wm;
    private FrameLayout raiz;
    private WebView web;
    private WindowManager.LayoutParams lp;
    private BroadcastReceiver pantalla;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        if (i != null && "PARAR".equals(i.getAction())) { stopSelf(); return START_NOT_STICKY; }
        notificar();
        if (raiz == null) {
            String kind = i != null && i.getStringExtra("kind") != null ? i.getStringExtra("kind") : "capi";
            boolean ahorro = i != null && i.getBooleanExtra("ahorro", false);
            crear(kind, ahorro);
        }
        activa = true;
        return START_NOT_STICKY;
    }

    private void notificar() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel("burbuja", "Compa flotante", NotificationManager.IMPORTANCE_MIN));
        Intent parar = new Intent(this, BurbujaService.class).setAction("PARAR");
        PendingIntent pp = PendingIntent.getService(this, 1, parar, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, "burbuja") : new Notification.Builder(this);
        b.setSmallIcon(getApplicationInfo().icon).setContentTitle("Tu compa está flotando").setContentText("Toca \"Quitar\" para esconderlo")
         .addAction(new Notification.Action.Builder(null, "Quitar", pp).build()).setOngoing(true);
        Notification n = b.build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(ID, n);
    }

    private void crear(String kind, boolean ahorro) {
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        DisplayMetrics dm = getResources().getDisplayMetrics();
        final int px = (int) (140 * dm.density), umbral = (int) (8 * dm.density);
        final SharedPreferences sp = getSharedPreferences("burbuja", MODE_PRIVATE);
        lp = new WindowManager.LayoutParams(px, px, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                        | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
                PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.x = Math.max(0, Math.min(dm.widthPixels - px, sp.getInt("x", dm.widthPixels - px)));
        lp.y = Math.max(0, Math.min(dm.heightPixels - px, sp.getInt("y", dm.heightPixels / 2)));

        raiz = new FrameLayout(this) {
            float ox, oy; int ix, iy; boolean movio; long t0;
            @Override public boolean onInterceptTouchEvent(MotionEvent e) { return true; }
            @Override public boolean onTouchEvent(MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN: ix = lp.x; iy = lp.y; ox = e.getRawX(); oy = e.getRawY(); movio = false; t0 = SystemClock.uptimeMillis(); return true;
                    case MotionEvent.ACTION_MOVE: {
                        float mx = e.getRawX() - ox, my = e.getRawY() - oy;
                        if (Math.abs(mx) > umbral || Math.abs(my) > umbral) movio = true;
                        if (movio) {
                            lp.x = Math.max(0, Math.min(dm.widthPixels - px, ix + (int) mx));
                            lp.y = Math.max(0, Math.min(dm.heightPixels - px, iy + (int) my));
                            wm.updateViewLayout(this, lp);
                        }
                        return true;
                    }
                    case MotionEvent.ACTION_UP:
                        if (!movio && SystemClock.uptimeMillis() - t0 < 500) {
                            Intent l = getPackageManager().getLaunchIntentForPackage(getPackageName());
                            if (l != null) { l.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(l); }
                        } else sp.edit().putInt("x", lp.x).putInt("y", lp.y).apply();
                        return true;
                    default: return true;
                }
            }
        };
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
        web.setBackgroundColor(Color.TRANSPARENT);
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder().addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return loader.shouldInterceptRequest(r.getUrl()); }
        });
        web.loadUrl("https://appassets.androidplatform.net/assets/public/burbuja/burbuja.html?k=" + android.net.Uri.encode(kind) + (ahorro ? "&t=1" : ""));
        raiz.addView(web, new FrameLayout.LayoutParams(-1, -1));
        wm.addView(raiz, lp);

        // con la pantalla apagada el compa se congela (no gasta batería)
        pantalla = new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) {
                if (web == null) return;
                if (Intent.ACTION_SCREEN_OFF.equals(i.getAction())) { web.onPause(); web.pauseTimers(); }
                else { web.resumeTimers(); web.onResume(); }
            }
        };
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_SCREEN_ON);
        registerReceiver(pantalla, f);
    }

    @Override public void onDestroy() {
        activa = false;
        try { if (pantalla != null) unregisterReceiver(pantalla); } catch (Exception ignorar) { }
        try { if (raiz != null && wm != null) wm.removeView(raiz); } catch (Exception ignorar) { }
        if (web != null) { web.destroy(); web = null; }
        raiz = null;
        super.onDestroy();
    }
}
