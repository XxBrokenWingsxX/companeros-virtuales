// Piezas comunes de los hooks de Claude Code de este repo (sin dependencias).
// Apagar todo: CV_HOOKS=off · apagar uno: CV_HOOKS_APAGAR=guardia,envolver,resumen,chequeo,inicio · ver qué recibe cada hook: CV_HOOKS_DEBUG=1
const fs = require('fs'), path = require('path'), os = require('os');

const RAIZ = process.env.CLAUDE_PROJECT_DIR || path.resolve(__dirname, '..', '..');
const TMP = process.env.CV_HOOKS_TMP || path.join(os.tmpdir(), 'cv-hooks');

const apagado = (nombre) => {
  if (/^(off|0|no)$/i.test(process.env.CV_HOOKS || '')) return true;
  return (process.env.CV_HOOKS_APAGAR || '').split(',').map((s) => s.trim()).includes(nombre);
};

function leerEntrada() {
  let txt = '';
  try { txt = fs.readFileSync(0, 'utf8'); } catch { return {}; }
  if (process.env.CV_HOOKS_DEBUG) { try { fs.mkdirSync(TMP, { recursive: true }); fs.appendFileSync(path.join(TMP, 'entrada.jsonl'), txt.replace(/\n/g, ' ') + '\n'); } catch { /* da igual */ } }
  try { return JSON.parse(txt); } catch { return {}; }
}

// Responder con JSON (salida 0). Sin argumento = no decir nada.
const responder = (obj) => { if (obj) process.stdout.write(JSON.stringify(obj)); process.exit(0); };

// Guarda la salida completa para que no se pierda aunque Claude solo vea el resumen.
function guardarLog(texto, comando) {
  const dir = path.join(TMP, 'logs'); fs.mkdirSync(dir, { recursive: true });
  const slug = String(comando || 'cmd').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40) || 'cmd';
  const f = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${slug}.log`);
  fs.writeFileSync(f, texto);
  return f;
}

const sinRaw = (cmd) => /(^|\s)CV_RAW=1(\s|$)/.test(cmd || '');
module.exports = { RAIZ, TMP, apagado, leerEntrada, responder, guardarLog, sinRaw, fs, path };
