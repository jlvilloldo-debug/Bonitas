package ar.bonita.app;

// Bonita · lectura del tiempo de uso de apps (lo mismo que muestra Bienestar digital).
// Solo informa QUÉ app se usó y CUÁNTO tiempo. Nunca lee contenido, mensajes, fotos ni páginas.
// Requiere que la usuaria active a mano el permiso "Acceso al uso" en Ajustes.

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@CapacitorPlugin(name = "Uso")
public class UsoPlugin extends Plugin {

    private static final long MAX_RANGO_MS = 8L * 24L * 60L * 60L * 1000L; // máximo 8 días por consulta
    private static final int MAX_APPS = 200;
    private static final long MIN_MS = 1000L; // ignorar usos de menos de 1 segundo

    // Tipos de evento de Android (números fijos de la API)
    private static final int EV_PRIMER_PLANO = 1;       // MOVE_TO_FOREGROUND / ACTIVITY_RESUMED
    private static final int EV_SEGUNDO_PLANO = 2;      // MOVE_TO_BACKGROUND / ACTIVITY_PAUSED
    private static final int EV_PANTALLA_APAGADA = 16;  // SCREEN_NON_INTERACTIVE
    private static final int EV_BLOQUEO = 17;           // KEYGUARD_SHOWN
    private static final int EV_DETENIDA = 23;          // ACTIVITY_STOPPED
    private static final int EV_APAGADO = 26;           // DEVICE_SHUTDOWN

    private boolean tienePermisoUso() {
        Context ctx = getContext();
        AppOpsManager ops = (AppOpsManager) ctx.getSystemService(Context.APP_OPS_SERVICE);
        if (ops == null) return false;
        int modo;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            modo = ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.getPackageName());
        } else {
            modo = ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.getPackageName());
        }
        if (modo == AppOpsManager.MODE_DEFAULT) {
            return ctx.checkCallingOrSelfPermission("android.permission.PACKAGE_USAGE_STATS") == PackageManager.PERMISSION_GRANTED;
        }
        return modo == AppOpsManager.MODE_ALLOWED;
    }

    @PluginMethod
    public void tienePermiso(PluginCall call) {
        JSObject r = new JSObject();
        r.put("permitido", tienePermisoUso());
        call.resolve(r);
    }

    @PluginMethod
    public void pedirPermiso(PluginCall call) {
        Context ctx = getContext();
        Intent directo = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        directo.setData(Uri.parse("package:" + ctx.getPackageName()));
        directo.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(directo);
        } catch (ActivityNotFoundException e) {
            Intent general = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            general.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                ctx.startActivity(general);
            } catch (ActivityNotFoundException e2) {
                call.reject("NO_HAY_AJUSTES");
                return;
            }
        }
        call.resolve();
    }

    private static Long leerNumero(PluginCall call, String clave) {
        Object v = call.getData().opt(clave);
        if (v instanceof Number) {
            double d = ((Number) v).doubleValue();
            if (Double.isNaN(d) || Double.isInfinite(d)) return null;
            return (long) d;
        }
        return null;
    }

    private Set<String> paquetesIgnorados() {
        Set<String> ignorar = new HashSet<>();
        ignorar.add("com.android.systemui");
        ignorar.add("android");
        try {
            Intent home = new Intent(Intent.ACTION_MAIN);
            home.addCategory(Intent.CATEGORY_HOME);
            ResolveInfo ri = getContext().getPackageManager().resolveActivity(home, PackageManager.MATCH_DEFAULT_ONLY);
            if (ri != null && ri.activityInfo != null && ri.activityInfo.packageName != null) {
                ignorar.add(ri.activityInfo.packageName); // la pantalla de inicio no cuenta como uso
            }
        } catch (Exception ignored) { }
        return ignorar;
    }

    private static void sumar(Map<String, Long> totales, String pkg, long ms) {
        if (pkg == null || ms <= 0) return;
        Long prev = totales.get(pkg);
        totales.put(pkg, (prev == null ? 0L : prev) + ms);
    }

    @PluginMethod
    public void consultar(PluginCall call) {
        if (!tienePermisoUso()) {
            call.reject("SIN_PERMISO");
            return;
        }
        Long desdeN = leerNumero(call, "desde");
        Long hastaN = leerNumero(call, "hasta");
        long ahora = System.currentTimeMillis();
        if (desdeN == null || hastaN == null) {
            call.reject("RANGO_INVALIDO");
            return;
        }
        long desde = desdeN;
        long hasta = Math.min(hastaN, ahora);
        if (desde <= 0 || hasta <= desde || hasta - desde > MAX_RANGO_MS) {
            call.reject("RANGO_INVALIDO");
            return;
        }

        UsageStatsManager usm = (UsageStatsManager) getContext().getSystemService(Context.USAGE_STATS_SERVICE);
        if (usm == null) {
            call.reject("SIN_SERVICIO");
            return;
        }
        Set<String> ignorar = paquetesIgnorados();
        Map<String, Long> totales = new HashMap<>();

        // 1) Cálculo fino con eventos (igual que Bienestar digital)
        boolean hayEventos = false;
        try {
            UsageEvents eventos = usm.queryEvents(desde, hasta);
            UsageEvents.Event ev = new UsageEvents.Event();
            String actual = null;
            long inicio = 0L;
            boolean vistoPrimerPlano = false;
            while (eventos != null && eventos.hasNextEvent()) {
                eventos.getNextEvent(ev);
                int tipo = ev.getEventType();
                String pkg = ev.getPackageName();
                long t = ev.getTimeStamp();
                if (t < desde || t > hasta) continue;
                hayEventos = true;
                if (tipo == EV_PRIMER_PLANO) {
                    if (actual != null && !actual.equals(pkg)) sumar(totales, actual, t - inicio);
                    if (actual == null || !actual.equals(pkg)) { actual = pkg; inicio = t; }
                    vistoPrimerPlano = true;
                } else if (tipo == EV_SEGUNDO_PLANO || tipo == EV_DETENIDA) {
                    if (actual != null && actual.equals(pkg)) {
                        sumar(totales, actual, t - inicio);
                        actual = null;
                    } else if (actual == null && !vistoPrimerPlano && pkg != null) {
                        // la app ya estaba abierta cuando empezó el rango
                        sumar(totales, pkg, t - desde);
                        vistoPrimerPlano = true;
                    }
                } else if (tipo == EV_PANTALLA_APAGADA || tipo == EV_BLOQUEO || tipo == EV_APAGADO) {
                    if (actual != null) sumar(totales, actual, t - inicio);
                    actual = null;
                }
            }
            if (actual != null) sumar(totales, actual, hasta - inicio);
        } catch (Exception e) {
            totales.clear();
            hayEventos = false;
        }

        // 2) Respaldo: totales que guarda Android si no hay eventos para ese rango
        if (!hayEventos) {
            try {
                Map<String, UsageStats> agg = usm.queryAndAggregateUsageStats(desde, hasta);
                if (agg != null) {
                    for (Map.Entry<String, UsageStats> e : agg.entrySet()) {
                        sumar(totales, e.getKey(), e.getValue().getTotalTimeInForeground());
                    }
                }
            } catch (Exception ignored) { }
        }

        PackageManager pm = getContext().getPackageManager();
        List<Map.Entry<String, Long>> lista = new ArrayList<>(totales.entrySet());
        Collections.sort(lista, (a, b) -> Long.compare(b.getValue(), a.getValue()));
        long maxMs = hasta - desde;
        JSArray apps = new JSArray();
        int n = 0;
        for (Map.Entry<String, Long> e : lista) {
            if (n >= MAX_APPS) break;
            String pkg = e.getKey();
            long ms = Math.min(e.getValue(), maxMs);
            if (ms < MIN_MS || ignorar.contains(pkg)) continue;
            String nombre = pkg;
            try {
                ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
                CharSequence etiqueta = pm.getApplicationLabel(ai);
                if (etiqueta != null) nombre = etiqueta.toString();
            } catch (Exception ignored) { }
            JSObject app = new JSObject();
            app.put("pkg", pkg);
            app.put("nombre", nombre);
            app.put("ms", ms);
            apps.put(app);
            n++;
        }
        JSObject r = new JSObject();
        r.put("desde", desde);
        r.put("hasta", hasta);
        r.put("apps", apps);
        call.resolve(r);
    }
}
