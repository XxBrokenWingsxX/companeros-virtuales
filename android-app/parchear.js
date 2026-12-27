// Corre después de `cap add android`: la app NO se dibuja debajo de la barra de estado ni de la de navegación
// (Android 15 las traslapa por omisión y la UI quedaba tapada).
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, 'android', 'app', 'src', 'main', 'res', 'values', 'styles.xml');
let s = fs.readFileSync(f, 'utf8');
const extra = '        <item name="android:windowOptOutEdgeToEdgeEnforcement">true</item>\n        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>\n';
if (!s.includes('OptOutEdgeToEdge')) s = s.replace(/(<style name="AppTheme\.NoActionBar"[^>]*>)/, '$1\n' + extra);
fs.writeFileSync(f, s);
console.log('styles.xml parchado');

// ---------- burbuja flotante (compa sobre otras apps): clases Java, registro del plugin, permisos y servicio ----------
const base = path.join(__dirname, 'android', 'app', 'src', 'main');
const javaDir = path.join(base, 'java', 'mx', 'david', 'companerosvirtuales', 'android');
for (const n of ['BurbujaService.java', 'BurbujaPlugin.java', 'DescubrirPlugin.java']) fs.copyFileSync(path.join(__dirname, 'nativo', n), path.join(javaDir, n));
const ma = path.join(javaDir, 'MainActivity.java');
let m = fs.readFileSync(ma, 'utf8');
if (!m.includes('DescubrirPlugin')) m = m.replace('public class MainActivity extends BridgeActivity {}', 'public class MainActivity extends BridgeActivity {\n    @Override public void onCreate(android.os.Bundle b) { registerPlugin(BurbujaPlugin.class); registerPlugin(DescubrirPlugin.class); super.onCreate(b); }\n}');
fs.writeFileSync(ma, m);
const mf = path.join(base, 'AndroidManifest.xml');
let x = fs.readFileSync(mf, 'utf8');
if (!x.includes('BurbujaService')) {
  x = x.replace('<application', '<uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />\n    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />\n    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />\n    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\n    <uses-permission android:name="android.permission.CHANGE_WIFI_MULTICAST_STATE" />\n    <application android:usesCleartextTraffic="true"');
  x = x.replace('</application>', '    <service android:name=".BurbujaService" android:exported="false" android:foregroundServiceType="specialUse">\n            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="Compañero virtual flotante sobre otras apps" />\n        </service>\n    </application>');
}
fs.writeFileSync(mf, x);
const bg = path.join(__dirname, 'android', 'app', 'build.gradle');
let g = fs.readFileSync(bg, 'utf8');
if (!g.includes('androidx.webkit')) g = g.replace('dependencies {', 'dependencies {\n    implementation "androidx.webkit:webkit:1.12.1"');
fs.writeFileSync(bg, g);
console.log('burbuja nativa lista');

// ---------- icono (Capi), pantalla de inicio y colores de barras ----------
const res = path.join(base, 'res');
fs.cpSync(path.join(__dirname, 'iconos', 'res'), res, { recursive: true });
fs.writeFileSync(path.join(res, 'values', 'ic_launcher_background.xml'), '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#FFE4D2</color>\n</resources>\n');
const barras = (claro) => `        <item name="android:statusBarColor">${claro ? '#FFF8F1' : '#241E27'}</item>\n        <item name="android:navigationBarColor">${claro ? '#FFFDFB' : '#241E27'}</item>\n        <item name="android:windowLightStatusBar">${claro}</item>\n        <item name="android:windowLightNavigationBar">${claro}</item>\n`;
let st = fs.readFileSync(f, 'utf8');
if (!st.includes('statusBarColor')) st = st.replace(/(<style name="AppTheme\.NoActionBar"[^>]*>)/, '$1\n' + barras(true));
fs.writeFileSync(f, st);
fs.mkdirSync(path.join(res, 'values-night'), { recursive: true });
fs.writeFileSync(path.join(res, 'values-night', 'styles.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">\n        <item name="windowActionBar">false</item>\n        <item name="windowNoTitle">true</item>\n        <item name="android:background">@null</item>\n${extra}${barras(false)}    </style>\n</resources>\n`);
// en horizontal la muesca (cámara) queda en un borde LARGO: con shortEdges Android la rellena de negro/gris (las "franjas"). Desde Android 11 'always' deja que la casita se dibuje debajo y los insets (--sa-l/--sa-r) la mantienen fuera de la muesca.
{
  const v30 = path.join(res, 'values-v30'); fs.mkdirSync(v30, { recursive: true });
  let t = fs.readFileSync(f, 'utf8');
  if (!t.includes('shortEdges')) throw new Error('styles.xml sin shortEdges: revisar parchear.js');
  fs.writeFileSync(path.join(v30, 'styles.xml'), t.replace(/shortEdges/g, 'always'));
  const vn = path.join(res, 'values-night-v30'); fs.mkdirSync(vn, { recursive: true });   // el modo oscuro del sistema gana a la versión: hace falta su propia copia
  fs.writeFileSync(path.join(vn, 'styles.xml'), fs.readFileSync(path.join(res, 'values-night', 'styles.xml'), 'utf8').replace(/shortEdges/g, 'always'));
}
console.log('icono y barras listos');

// ---------- firma: SIEMPRE la llave fija de android-app/debug.keystore (si no, cada APK sale con llave nueva y no se instala encima del anterior) ----------
{
  let g2 = fs.readFileSync(bg, 'utf8');
  const llave = path.join(__dirname, 'debug.keystore').replace(/\\/g, '/');
  if (!g2.includes('cv-llave-fija')) g2 = g2.replace(/android \{/, `android {\n    // cv-llave-fija\n    signingConfigs { debug { storeFile file('${llave}'); storePassword 'android'; keyAlias 'androiddebugkey'; keyPassword 'android' } }`);
  fs.writeFileSync(bg, g2);
  console.log('firma fija lista');
}
