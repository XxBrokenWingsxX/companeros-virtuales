// Copia three y el modelo de Capi a www/ (el APK lleva todo adentro, sin internet).
const fs = require('fs'), path = require('path');
const dest = path.join(__dirname, 'www', 'vendor'); fs.mkdirSync(dest, { recursive: true });
const t = path.join(__dirname, 'node_modules', 'three');
fs.copyFileSync(path.join(t, 'build', 'three.module.js'), path.join(dest, 'three.module.js'));
fs.copyFileSync(path.join(t, 'build', 'three.core.js'), path.join(dest, 'three.core.js'));
fs.mkdirSync(path.join(dest, 'addons'), { recursive: true });
fs.copyFileSync(path.join(t, 'examples/jsm/loaders/GLTFLoader.js'), path.join(dest, 'addons/GLTFLoader.js'));
fs.mkdirSync(path.join(dest, 'utils'), { recursive: true });
fs.copyFileSync(path.join(t, 'examples/jsm/utils/BufferGeometryUtils.js'), path.join(dest, 'utils/BufferGeometryUtils.js'));
fs.copyFileSync(path.join(__dirname, '..', 'app', 'assets', 'capi-nuevo.glb'), path.join(__dirname, 'www', 'capi.glb'));
console.log('www listo');
