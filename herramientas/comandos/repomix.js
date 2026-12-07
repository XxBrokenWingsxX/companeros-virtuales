// cv repomix [--completo] [--tokens] [--salida ruta] [--incluir "glob,glob"]
// Empaqueta el repo en UN archivo para dárselo a una IA (repomix, versión fija, vía npx: NO es dependencia de la app ni entra al instalador).
// Por defecto: --compress (solo firmas, ~1/3 de tokens), sin binarios/publicar/lock (repomix.config.json) y con secretlint activo.
// --tokens = solo el árbol de tokens por carpeta (para decidir qué leer). --completo = sin comprimir.
const L = require('../lib');
const { fs, path } = L;
const VERSION = process.env.CV_REPOMIX_VERSION || '1.19.0';
module.exports = async (o) => {
  if (!L.tiene('npx')) L.falla('Falta npx (Node).');
  const salida = o.salida || path.join(L.cfg.trabajo, 'repomix', 'repo.xml');
  fs.mkdirSync(path.dirname(salida), { recursive: true });
  const a = ['-y', 'repomix@' + VERSION, '-c', path.join(L.cfg.repo, 'repomix.config.json'), '-o', salida, '--token-count-tree', o.tokens ? '1000' : '5000'];
  if (!o.completo) a.push('--compress');
  if (o.incluir) a.push('--include', String(o.incluir));
  L.paso('repomix ' + VERSION + (o.completo ? ' (completo)' : ' (comprimido)'));
  const r = L.correr('npx', a, { cwd: L.cfg.repo, tolerar: true });
  const txt = (r.stdout || '') + (r.stderr || '');
  if (r.status !== 0) L.falla('repomix falló:\n' + txt.slice(-800));
  const t = /Total Tokens:\s*([\d,]+)/.exec(txt), f = /Total Files:\s*([\d,]+)/.exec(txt), s = /Security:\s*(.*)/.exec(txt);
  L.bien((f ? f[1] : '?') + ' archivos, ' + (t ? t[1] : '?') + ' tokens → ' + salida + (s ? '  [' + s[1].trim() + ']' : ''));
  if (o.tokens) console.log(txt.split('🔎')[0].split('\n').filter((l) => /tokens\)/.test(l)).join('\n'));
};
