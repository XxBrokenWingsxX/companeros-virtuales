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
for (const n of ['BurbujaService.java', 'BurbujaPlugin.java']) fs.copyFileSync(path.join(__dirname, 'nativo', n), path.join(javaDir, n));
const ma = path.join(javaDir, 'MainActivity.java');
let m = fs.readFileSync(ma, 'utf8');
if (!m.includes('BurbujaPlugin')) m = m.replace('public class MainActivity extends BridgeActivity {}', 'public class MainActivity extends BridgeActivity {\n    @Override public void onCreate(android.os.Bundle b) { registerPlugin(BurbujaPlugin.class); super.onCreate(b); }\n}');
fs.writeFileSync(ma, m);
const mf = path.join(base, 'AndroidManifest.xml');
let x = fs.readFileSync(mf, 'utf8');
if (!x.includes('BurbujaService')) {
  x = x.replace('<application', '<uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />\n    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />\n    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />\n    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <application');
  x = x.replace('</application>', '    <service android:name=".BurbujaService" android:exported="false" android:foregroundServiceType="specialUse">\n            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="Compañero virtual flotante sobre otras apps" />\n        </service>\n    </application>');
}
fs.writeFileSync(mf, x);
const bg = path.join(__dirname, 'android', 'app', 'build.gradle');
let g = fs.readFileSync(bg, 'utf8');
if (!g.includes('androidx.webkit')) g = g.replace('dependencies {', 'dependencies {\n    implementation "androidx.webkit:webkit:1.12.1"');
fs.writeFileSync(bg, g);
console.log('burbuja nativa lista');
