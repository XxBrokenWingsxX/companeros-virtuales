// cv grafo [actualizar] | def NOMBRE | callers NOMBRE | callees NOMBRE | chain A B | importers ARCH | outline ARCH | god-nodes | cycles | query "…" | explain "X" | path A B | affected X
// Grafo de código local de graphify (PyPI graphifyy, versión fija): AST con tree-sitter, SIN LLM, sin red al consultar,
// sin telemetría. Responde "¿dónde se define / quién llama a X?" con 1-5 líneas en vez de leer archivos enteros (ahorra tokens).
// NO instala hooks ni toca CLAUDE.md (no corremos `graphify install`). Salida en graphify-out/ (ignorada por git; no entra al instalador).
const L = require('../lib');
const { fs, path } = L;
const VERSION = process.env.CV_GRAFO_VERSION || '0.9.127';
const venv = path.join(L.cfg.trabajo, 'graphify-venv');
const PASAN = ['def', 'callers', 'callees', 'chain', 'importers', 'tests', 'outline', 'god-nodes', 'cycles', 'query', 'explain', 'path', 'affected'];

function binario() {
  if (process.env.CV_GRAFO_BIN) return process.env.CV_GRAFO_BIN;
  const b = path.join(venv, process.platform === 'win32' ? 'Scripts/graphify.exe' : 'bin/graphify');
  if (fs.existsSync(b)) return b;
  const py = ['python3', 'python'].find(L.tiene);
  if (!py) L.falla('Falta Python 3.11+ para graphify.');
  L.paso('Instalando graphifyy==' + VERSION + ' en ' + venv + ' (una sola vez)');
  fs.mkdirSync(L.cfg.trabajo, { recursive: true });
  L.correr(py, ['-m', 'venv', venv]);
  L.correr(path.join(venv, 'bin', 'pip'), ['install', '-q', '--disable-pip-version-check', 'graphifyy==' + VERSION]);
  return b;
}
const masNuevoQue = (dir, t) => { // ¿algún archivo de código es más nuevo que t?
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'dist', 'instalador', 'target', 'graphify-out', 'publicar'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory() ? masNuevoQue(p, t) : /\.(js|mjs|html|css|rs|json)$/.test(e.name) && fs.statSync(p).mtimeMs > t) return true;
  }
  return false;
};

module.exports = async (o) => {
  const args = o._ || [];
  const sub = args[0] || 'actualizar';
  const bin = binario();
  const env = { ...process.env, GRAPHIFY_QUERY_LOG_DISABLE: '1', PYTHONIOENCODING: 'utf-8' };
  const graf = path.join(L.cfg.repo, 'graphify-out', 'graph.json');
  const viejo = !fs.existsSync(graf) || masNuevoQue(L.cfg.repo, fs.statSync(graf).mtimeMs);
  if (sub === 'actualizar' || (PASAN.includes(sub) && viejo && !o['sin-actualizar'])) {
    const r = L.correr(bin, ['update', '.'], { cwd: L.cfg.repo, env, tolerar: true });
    if (r.status !== 0) L.falla('graphify update falló:\n' + (r.stderr || r.stdout).slice(-800));
    const m = /Rebuilt: ([^\n]*)/.exec(r.stdout); if (sub === 'actualizar' || !o.silencioso) L.bien('Grafo al día — ' + (m ? m[1] : 'ok') + ' (graphify-out/GRAPH_REPORT.md)');
    if (sub === 'actualizar') return;
  }
  if (!PASAN.includes(sub)) L.falla('Subcomando desconocido: ' + sub + '. Usa: actualizar, ' + PASAN.join(', '));
  const r = L.correr(bin, [sub, ...args.slice(1)], { cwd: L.cfg.repo, env, tolerar: true });
  process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '');
  process.exitCode = r.status;
};
