// Reglas de guardia para comandos Bash. evaluar() devuelve { ok:true } o { ok:false, motivo }.
const path = require('path'), cp = require('child_process');

const TRABAJO = process.env.CV_TRABAJO || '/tmp/cv-trabajo';

// Quita los cuerpos de heredoc y marca el contenido de comillas (misma longitud), para no confundir texto con comandos.
function preparar(cmd) {
  let raw = String(cmd || '').replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2(?=\n|$)/g, (m) => m.split('\n')[0]);
  let mask = '', q = null;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (q) { if (c === q && raw[i - 1] !== '\\') { q = null; mask += c; } else mask += '\u0001'; }
    else { if (c === '"' || c === "'") q = c; mask += c; }
  }
  return { raw, mask };
}

// Parte en segmentos por && || ; | y saltos de línea; devuelve pares {raw, mask}.
function segmentos(cmd) {
  const { raw, mask } = preparar(cmd), out = [], re = /&&|\|\||;|\||\n/g;
  let ini = 0, m;
  while ((m = re.exec(mask))) { out.push({ raw: raw.slice(ini, m.index), mask: mask.slice(ini, m.index) }); ini = m.index + m[0].length; }
  out.push({ raw: raw.slice(ini), mask: mask.slice(ini) });
  return out.map((s) => ({ raw: s.raw.trim(), mask: s.mask.trim() })).filter((s) => s.raw);
}
const tokens = (s) => s.mask.split(/\s+/).filter(Boolean).filter((t) => !/^\w+=/.test(t));

const esCv = (t, i) => /(^|\/)cv(\.js)?$/.test(t[i] || '') && (i === 0 || /(^|\/)node$/.test(t[i - 1]));
function cvSubcomando(tk) { for (let i = 0; i < tk.length; i++) if (esCv(tk, i)) return tk[i + 1] || ''; return null; }

// cwd real: un "cd X &&" al comienzo cambia el directorio donde corre lo demás.
function cwdEfectivo(cmd, cwd) {
  let c = cwd || process.cwd(); const m = /^\s*cd\s+("[^"]+"|'[^']+'|\S+)\s*(&&|;)/.exec(cmd || '');
  if (m) c = path.resolve(c, m[1].replace(/^["']|["']$/g, ''));
  return c;
}
const rama = (cwd) => { try { return cp.execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };

function evaluar(cmd, cwd) {
  const cwdE = cwdEfectivo(cmd, cwd);
  for (const s of segmentos(cmd)) {
    const tk = tokens(s), sub = cvSubcomando(tk);
    // 1. Merge sin el ok de David
    if (sub === 'merge' && !/(^|\s)--ok-de-david(\s|$)/.test(s.raw))
      return { ok: false, motivo: 'cv merge necesita --ok-de-david, y solo después de que David diga "publícalo". Sin eso, no hago merge.' };
    if (tk[0] === 'gh' && /(\/pulls\/\d+\/merge|\/auto_merge|\bpr\s+merge\b)/.test(s.raw))
      return { ok: false, motivo: 'No hago merge directo con gh: usa `node herramientas/cv.js merge <PR> --ok-de-david`, solo tras el "publícalo" de David.' };
    if (tk[0] === 'gh' && /\brelease\s+(create|upload|edit|delete)\b/.test(s.raw))
      return { ok: false, motivo: 'Los Releases los crea el workflow al hacer el merge; no se crean ni se editan a mano.' };
    // 2. Push a main
    if (tk[0] === 'git' && tk[1] === 'push') {
      const args = tk.slice(2).filter((t) => !t.startsWith('-'));
      if (args.some((t) => /^(main|master)$|:(main|master)$|refs\/heads\/(main|master)$/.test(t)))
        return { ok: false, motivo: 'No se hace push a main: va por rama + PR, y el merge solo con el ok de David.' };
      if (args.length <= 1 && /^(main|master)$/.test(rama(cwdE)))
        return { ok: false, motivo: 'Estás en main: crea una rama (claude/…) antes de hacer push.' };
    }
    // 3. Armar fuera de la carpeta limpia (cv armar ya la crea)
    const builder = tk.some((t) => /(^|\/)electron-builder$/.test(t)) || (tk[0] === 'npm' && /^(run\s+)?(instalador|publicar)\b/.test(tk.slice(1).join(' ')));
    if (builder) {
      if (/\bpublicar\b/.test(tk.join(' ')) && tk[0] === 'npm' || /--publish\s+always/.test(s.raw))
        return { ok: false, motivo: 'electron-builder no publica desde aquí: los Releases salen del workflow tras el merge.' };
      const limpia = path.resolve(cwdE).startsWith(path.resolve(TRABAJO) + path.sep + 'armado-');
      if (!limpia) return { ok: false, motivo: 'Armar el instalador solo en una carpeta limpia: usa `node herramientas/cv.js armar` (la crea, firma y verifica el paquete).' };
    }
    // 4. Escribir a mano en publicar/X.Y.Z (eso es cv preparar, que se niega sin verificación)
    if (/^(cp|mv|split|rsync|install|tee|ln|dd)$/.test(tk[0] || '') || /(^|\s)>>?\s*\S*publicar\//.test(s.raw))
      if (/publicar\/\d+\.\d+\.\d+/.test(s.raw))
        return { ok: false, motivo: 'publicar/X.Y.Z se arma con `node herramientas/cv.js preparar` (se niega si el paquete no pasó verificar-paquete).' };
  }
  return { ok: true };
}

module.exports = { evaluar, segmentos, preparar, tokens, cwdEfectivo, cvSubcomando, esCv };
