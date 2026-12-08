// David y Lizbeth son PRIVADOS: ningún sprite suyo ni su generador pueden estar en git. Y la hoja con "parpadeo" se lee bien.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  const { execSync } = require('child_process');
  const path = require('path'), fs = require('fs');
  const raiz = process.env.CV_REPO_DIR || path.join(__dirname, '..', '..');   // cv pruebas corre en una copia sin .git
  let rastreados;
  try { rastreados = execSync('git -c safe.directory=* ls-files', { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n'); }
  catch { rastreados = []; const ver = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name === 'node_modules' || e.name === '.git') continue; const r = path.join(d, e.name); e.isDirectory() ? ver(r) : rastreados.push(path.relative(raiz, r).replace(/\\/g, '/')); } }; ver(raiz); }   // sin git: se revisa el árbol de archivos
  t.ok('se está revisando el repo de verdad', rastreados.includes('app/main.js'), raiz);
  t.ok('ningún sprite de David/Lizbeth está en git', !rastreados.some((f) => /(david|lizbeth)-.*\.(png|json)$/i.test(f) || /hojas_sprites|modelos-privados/i.test(f)));
  const { normalizar } = require('../src/modelos');
  const m = normalizar({ nombre: 'x', tipo: 'sprite', hoja: { cw: 100, ch: 200, n: 11, anim: { quieto: [0], respira: [1], parpadeo: [10] } } });
  t.ok('la hoja conserva la animación parpadeo', JSON.stringify(m.hoja.anim.parpadeo) === '[10]');
  t.resumen();
};
