// Arma www/ con la casita de app/ sin tocarla: copia las carpetas, mete el puente de Android y un CSS para móvil.
const fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', 'app'), W = path.join(__dirname, 'www');
fs.rmSync(W, { recursive: true, force: true });
const copiar = (de, a) => fs.cpSync(path.join(A, de), path.join(W, a ?? de), { recursive: true });
for (const d of ['cuarto', 'panel', 'renderer', 'assets']) copiar(d);
const b = path.join('node_modules', 'three', 'build');
fs.mkdirSync(path.join(W, b), { recursive: true });
for (const f of ['three.module.js', 'three.core.js']) fs.copyFileSync(path.join(__dirname, b, f), path.join(W, b, f));
(async () => {
// puente (casa.js + catálogo embebido) en un solo archivo
await require('esbuild').build({
  entryPoints: [path.join(__dirname, 'src', 'puente.js')], bundle: true, define: { __dirname: '"."' }, format: 'iife', minify: true, outfile: path.join(W, 'puente.js'),
  plugins: [{ name: 'registro-movil', setup: (b) => b.onResolve({ filter: /(^|\/)registro$/ }, () => ({ path: path.join(__dirname, 'src', 'registro.js') })) }],
  alias: { os: path.join(__dirname, 'src', 'os.js'), events: path.join(__dirname, 'src', 'events.js'), fs: path.join(__dirname, 'src', 'fs.js'), path: path.join(__dirname, 'src', 'path.js') }, loader: { '.json': 'text' }, logLevel: 'warning'
});
fs.mkdirSync(path.join(W, 'burbuja'), { recursive: true });
fs.copyFileSync(path.join(__dirname, 'src', 'burbuja.html'), path.join(W, 'burbuja', 'burbuja.html'));
fs.copyFileSync(path.join(__dirname, 'android.css'), path.join(W, 'cuarto', 'android.css'));
const f = path.join(W, 'cuarto', 'cuarto.html');
let h = fs.readFileSync(f, 'utf8');
h = h.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no,interactive-widget=resizes-content">');
h = h.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="theme-color" content="#FFF8F1">');
h = h.replace('<link rel="stylesheet" href="cuarto.css">', '<link rel="stylesheet" href="cuarto.css"><link rel="stylesheet" href="android.css">');
h = h.replace('<script type="module" src="cuarto.js">', '<script src="../puente.js"></script>\n  <script type="module" src="cuarto.js">');
h = h.replace(/script-src 'self'/, "script-src 'self'");
h = h.replace("connect-src 'self'", "connect-src 'self' https://api.github.com ws:");
h = h.replace('<script src="../puente.js"></script>', '<script src="../build.js"></script><script src="../puente.js"></script>');
fs.writeFileSync(f, h);
fs.writeFileSync(path.join(W, 'build.js'), 'window.CV_BUILD=' + JSON.stringify(process.env.GITHUB_SHA || '') + ';');
fs.writeFileSync(path.join(W, 'index.html'), '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=cuarto/cuarto.html">');
console.log('www listo');
})();
