package mx.david.companerosvirtuales.android;

import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Handler;
import android.os.Looper;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.Queue;

/** Busca en la Wi-Fi las compus con Compañeros virtuales (mDNS "_companeros._tcp", igual que la app de la PC). */
@CapacitorPlugin(name = "Descubrir")
public class DescubrirPlugin extends Plugin {
    private NsdManager nsd;
    private NsdManager.DiscoveryListener escucha;
    private final List<JSObject> hallados = new ArrayList<>();
    private final Queue<NsdServiceInfo> porResolver = new ArrayDeque<>();
    private boolean resolviendo = false;
    private volatile String errorNsd = null;

    @PluginMethod public void buscar(final PluginCall c) {
        final Context ctx = getContext();
        nsd = (NsdManager) ctx.getSystemService(Context.NSD_SERVICE);
        hallados.clear(); porResolver.clear(); resolviendo = false; errorNsd = null;
        escucha = new NsdManager.DiscoveryListener() {
            @Override public void onDiscoveryStarted(String t) { }
            @Override public void onServiceFound(NsdServiceInfo s) { synchronized (porResolver) { porResolver.add(s); } siguiente(); }
            @Override public void onServiceLost(NsdServiceInfo s) { }
            @Override public void onDiscoveryStopped(String t) { }
            @Override public void onStartDiscoveryFailed(String t, int e) { errorNsd = "NSD error " + e; }
            @Override public void onStopDiscoveryFailed(String t, int e) { }
        };
        try { nsd.discoverServices("_companeros._tcp", NsdManager.PROTOCOL_DNS_SD, escucha); }
        catch (Exception e) { c.reject("No pude buscar en la red: " + e.getMessage()); return; }
        // se busca 4 segundos y se entrega lo que haya aparecido
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            try { nsd.stopServiceDiscovery(escucha); } catch (Exception ignorar) { }
            JSArray arr = new JSArray();
            synchronized (hallados) { for (JSObject o : hallados) arr.put(o); }
            JSObject r = new JSObject(); r.put("equipos", arr); if (errorNsd != null) r.put("error", errorNsd); c.resolve(r);
        }, 4000);
    }

    private void siguiente() {
        final NsdServiceInfo s;
        synchronized (porResolver) { if (resolviendo || porResolver.isEmpty()) return; resolviendo = true; s = porResolver.poll(); }
        try {
            nsd.resolveService(s, new NsdManager.ResolveListener() {
                @Override public void onResolveFailed(NsdServiceInfo i, int e) { synchronized (porResolver) { resolviendo = false; } siguiente(); }
                @Override public void onServiceResolved(NsdServiceInfo i) {
                    JSObject o = new JSObject();
                    o.put("nombre", i.getServiceName());
                    if (i.getHost() != null) o.put("host", i.getHost().getHostAddress());
                    o.put("puerto", i.getPort());
                    try { byte[] id = i.getAttributes().get("id"); if (id != null) o.put("id", new String(id)); byte[] n = i.getAttributes().get("nombre"); if (n != null) o.put("equipo", new String(n)); } catch (Exception ignorar) { }
                    synchronized (hallados) { hallados.add(o); }
                    synchronized (porResolver) { resolviendo = false; } siguiente();
                }
            });
        } catch (Exception e) { synchronized (porResolver) { resolviendo = false; } }
    }

    /** Plan B cuando mDNS no funciona (algunos Huawei/routers): prueba el puerto de la app en toda la red local (/24). */
    @PluginMethod public void escanear(final PluginCall c) {
        final int puerto = c.getInt("puerto", 47821);
        new Thread(() -> {
            JSArray arr = new JSArray(); String base = null;
            try {
                for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                    if (!ni.isUp() || ni.isLoopback()) continue;
                    for (java.net.InterfaceAddress ia : ni.getInterfaceAddresses()) {
                        java.net.InetAddress a = ia.getAddress();
                        if (a instanceof java.net.Inet4Address && a.isSiteLocalAddress()) { String ip = a.getHostAddress(); base = ip.substring(0, ip.lastIndexOf('.') + 1); }
                    }
                }
                if (base == null) { JSObject r = new JSObject(); r.put("equipos", arr); r.put("error", "sin Wi-Fi"); c.resolve(r); return; }
                ExecutorService ex = Executors.newFixedThreadPool(64);
                final java.util.List<String> abiertos = Collections.synchronizedList(new ArrayList<String>());
                for (int i = 1; i < 255; i++) {
                    final String ip = base + i;
                    ex.execute(() -> { try (Socket s = new Socket()) { s.connect(new InetSocketAddress(ip, puerto), 500); abiertos.add(ip); } catch (Exception ignorar) { } });
                }
                ex.shutdown(); ex.awaitTermination(15, TimeUnit.SECONDS);
                for (String ip : abiertos) { JSObject o = new JSObject(); o.put("nombre", "PC"); o.put("host", ip); o.put("puerto", puerto); arr.put(o); }
                JSObject r = new JSObject(); r.put("equipos", arr); r.put("red", base + "x"); c.resolve(r);
            } catch (Exception e) { c.reject("No pude escanear: " + e.getMessage()); }
        }).start();
    }
}
