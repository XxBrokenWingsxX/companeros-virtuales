#!/usr/bin/env node
// cv huecos — busca huecos/zonas transparentes en los 9 compas (y los 2 escaneos de Capi).
// Dibuja cada modelo sobre fondo magenta desde 8 ángulos, una vez normal y otra con TODAS las caras a doble lado;
// los píxeles magenta en la normal pero con color en la doble son caras al revés (se ven huecos). También avisa de
// materiales transparentes / con alpha. Salida: tabla + hojas de contacto en CV_TRABAJO/huecos/. Código de salida 1 si hay huecos.
// Uso: node herramientas/huecos.js [--max 0.4] [--solo tibu,capi] [--fotos]
const fs = require('fs'), path = require('path'), http = require('http');
const APP = path.resolve(__dirname, '../app');
const OUT = path.join(process.env.CV_TRABAJO || '/tmp/cv-trabajo', 'huecos'); fs.mkdirSync(OUT, { recursive: true });
const args = process.argv.slice(2), arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const MAX = parseFloat(arg('--max', '0.4')), SOLO = (arg('--solo', '') || '').split(',').filter(Boolean);
const TIPOS = { '.js': 'text/javascript', '.html': 'text/html', '.glb': 'model/gltf-binary', '.json': 'application/json' };
const NM = [path.join(APP, 'node_modules'), path.join(process.env.CV_TRABAJO || '/tmp/cv-trabajo', 'pruebas-src', 'node_modules')].find((d) => fs.existsSync(path.join(d, 'three'))) || (() => { console.log('Falta node_modules/three: corre antes `cv lab iniciar` o `npm ci` en app/'); process.exit(2); })();
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = u.startsWith('/node_modules/') ? path.join(NM, u.slice(14)) : path.join(APP, u);
  if (q.url.startsWith('/__pagina')) { r.setHeader('content-type', 'text/html'); return r.end(PAGINA); }
  if (!(f.startsWith(APP) || f.startsWith(NM)) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', TIPOS[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
});
const PAGINA = `<!doctype html><meta charset=utf8><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/renderer/vendor/three-addons/"}}</script>
<canvas id=c width=220 height=220></canvas><script type=module>
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeCapi, makePeluche } from '/renderer/personajes.js';
import { prepararEscaneo } from '/renderer/escena3d.js';
const cv = document.getElementById('c');
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
R.setClearColor(0xff00ff, 1); R.setSize(220, 220, false);
const S = new THREE.Scene(); S.add(new THREE.HemisphereLight(0xffffff, 0x888888, 2.2)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(3, 6, 8); S.add(d);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
function pix() { const gl = R.getContext(), w = cv.width, h = cv.height, b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; }
const esMag = (b, i) => b[i] > 240 && b[i + 1] < 16 && b[i + 2] > 240;
async function modelo(k) {
  if (k === 'capi') return makeCapi();
  if (k === 'capi-escaneo-viejo' || k === 'capi-escaneo-nuevo') {
    const g = await new GLTFLoader().loadAsync(k.endsWith('viejo') ? '/assets/capi.glb' : '/assets/capi-nuevo.glb'); prepararEscaneo(g.scene); return g.scene;
  }
  return makePeluche(k);
}
window.revisar = async (k, angulos) => {
  const m = await modelo(k); const g = new THREE.Group(); g.add(m); S.add(g);
  const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()); m.position.sub(c);
  const r = Math.max(s.x, s.y, s.z) * .62; cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r; cam.position.set(0, 0, 50); cam.updateProjectionMatrix();
  const mats = new Set(); const info = { transp: [], alphaTex: 0 };
  m.traverse((o) => { if (!o.isMesh) return; for (const mt of [].concat(o.material)) { mats.add(mt);
    if ((mt.transparent || mt.opacity < 1 || mt.alphaTest > 0 || mt.alphaMap) && !(mt.isMeshBasicMaterial && mt.opacity === 0.8)) info.transp.push((o.name || '?') + ':' + (mt.name || mt.type) + (mt.opacity < 1 ? ' op=' + mt.opacity : '') + (mt.alphaMap ? ' alphaMap' : '') + (mt.alphaTest ? ' alphaTest' : ''));
    if (mt.map?.format === THREE.RGBAFormat && mt.transparent) info.alphaTex++; } });
  const orig = [...mats].map((mt) => mt.side); const res = []; const fotos = [];
  for (const [yaw, pit] of angulos) {
    g.rotation.set(pit, yaw, 0);
    [...mats].forEach((mt, i) => { mt.side = orig[i]; }); R.render(S, cam); const a = pix(); const url = cv.toDataURL('image/png');
    [...mats].forEach((mt) => { mt.side = THREE.DoubleSide; }); R.render(S, cam); const b = pix();
    let sil = 0, hue = 0; for (let i = 0; i < a.length; i += 4) { const ma = esMag(a, i), mb = esMag(b, i); if (!mb) sil++; if (ma && !mb) hue++; }
    res.push({ yaw: +(yaw * 57.3).toFixed(0), pit: +(pit * 57.3).toFixed(0), sil, hue }); fotos.push(url);
  }
  S.remove(g); return { k, res, info, fotos };
};
window.listo = true;
</script>`;
(async () => {
  const { chromium } = require('playwright');
  await new Promise((r) => srv.listen(0, r)); const url = `http://127.0.0.1:${srv.address().port}/__pagina`;
  const br = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await br.newPage(); pg.on('pageerror', (e) => console.log('ERROR página:', e.message)); await pg.goto(url); await pg.waitForFunction('window.listo', null, { timeout: 30000 });
  const KINDS = ['capi', 'capi-escaneo-viejo', 'capi-escaneo-nuevo', 'tibu', 'zana', 'cala', 'flan', 'yemita', 'bolita', 'murloc', 'serpi', 'mailo'].filter((k) => !SOLO.length || SOLO.includes(k));
  const ang = []; for (let i = 0; i < 8; i++) ang.push([i * Math.PI / 4, 0.22]); ang.push([0.5, 1.0], [3.6, -0.6]);
  let mal = 0; const filas = [];
  for (const k of KINDS) {
    let r; try { r = await pg.evaluate(([k, a]) => window.revisar(k, a), [k, ang]); } catch (e) { console.log('ERROR', k, e.message.split('\n')[0]); mal++; continue; }
    const vistos = r.res.filter((x) => x.pit >= -10), peor = Math.max(...vistos.map((x) => 100 * x.hue / x.sil)), debajo = r.res.filter((x) => x.pit < -10).map((x) => (100 * x.hue / x.sil).toFixed(1)).join(), prom = vistos.reduce((s, x) => s + 100 * x.hue / x.sil, 0) / vistos.length;
    const aviso = r.info.transp.length ? ' · transparentes: ' + r.info.transp.slice(0, 4).join(', ') : '';
    const malo = peor > MAX || r.info.transp.length; if (malo) mal++;
    filas.push(`${malo ? 'FALLA' : 'OK   '} ${k.padEnd(20)} huecos: peor ${peor.toFixed(2)}%  prom ${prom.toFixed(2)}%${aviso}`);
    if (args.includes('--fotos') || malo) fs.writeFileSync(path.join(OUT, k + '.json'), JSON.stringify({ res: r.res, info: r.info }, null, 1));
    if (args.includes('--fotos')) r.fotos.forEach((u, i) => fs.writeFileSync(path.join(OUT, `${k}-${i}.png`), Buffer.from(u.split(',')[1], 'base64')));
  }
  console.log(filas.join('\n')); console.log(mal ? `HAY HUECOS en ${mal} modelo(s) (límite ${MAX}%)` : 'SIN HUECOS en los 9 compas'); await br.close(); srv.close(); process.exit(mal ? 1 : 0);
})();
