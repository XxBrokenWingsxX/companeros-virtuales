// Corre después de `cap add android`: la app NO se dibuja debajo de la barra de estado ni de la de navegación
// (Android 15 las traslapa por omisión y la UI quedaba tapada).
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, 'android', 'app', 'src', 'main', 'res', 'values', 'styles.xml');
let s = fs.readFileSync(f, 'utf8');
const extra = '        <item name="android:windowOptOutEdgeToEdgeEnforcement">true</item>\n        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>\n';
if (!s.includes('OptOutEdgeToEdge')) s = s.replace(/(<style name="AppTheme\.NoActionBar"[^>]*>)/, '$1\n' + extra);
fs.writeFileSync(f, s);
console.log('styles.xml parchado');
