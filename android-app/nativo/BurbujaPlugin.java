package mx.david.companerosvirtuales.android;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Burbuja")
public class BurbujaPlugin extends Plugin {
    @PluginMethod public void estado(PluginCall c) {
        JSObject o = new JSObject();
        o.put("permiso", Settings.canDrawOverlays(getContext()));
        o.put("activa", BurbujaService.activa);
        c.resolve(o);
    }
    @PluginMethod public void pedirPermiso(PluginCall c) {
        Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        c.resolve();
    }
    @PluginMethod public void iniciar(PluginCall c) {
        Context ctx = getContext();
        if (!Settings.canDrawOverlays(ctx)) { c.reject("sin permiso"); return; }
        Intent i = new Intent(ctx, BurbujaService.class);
        i.putExtra("kind", c.getString("kind", "capi"));
        i.putExtra("ahorro", c.getBoolean("ahorro", false));
        ContextCompat.startForegroundService(ctx, i);
        c.resolve();
    }
    @PluginMethod public void detener(PluginCall c) {
        getContext().stopService(new Intent(getContext(), BurbujaService.class));
        c.resolve();
    }
    @PluginMethod public void ajustesBateria(PluginCall c) {
        Intent i = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        c.resolve();
    }
}
