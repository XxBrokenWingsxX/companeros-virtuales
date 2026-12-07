// Modelo opcional de la búsqueda inteligente: descarga aparte (no va en el instalador), huella sha256 verificada, borrable.
// Sin huella en modelo-busqueda.json NO se descarga nada (cv modelo-huellas la calcula y la escribe).
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const CFG = require('./modelo-busqueda.json');
const dirModelo = (base) => path.join(base, 'modelos', CFG.id);

function sha256(ruta) {
  return new Promise((ok, mal) => { const h = crypto.createHash('sha256'); fs.createReadStream(ruta).on('data', (d) => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', mal); });
}

// GET con redirecciones (Hugging Face redirige a su CDN). `abrir` se puede inyectar en pruebas.
function bajar(url, destino, progreso, abrir, saltos = 0) {
  return new Promise((ok, mal) => {
    if (saltos > 5) return mal(new Error('demasiadas redirecciones'));
    const u = new URL(url); if (!['https:', 'http:'].includes(u.protocol)) return mal(new Error('protocolo no permitido'));
    const req = (abrir || require(u.protocol === 'https:' ? 'https' : 'http')).get(url, { headers: { 'User-Agent': 'companeros-virtuales' } }, (r) => {
      if ([301, 302, 303, 307, 308].includes(r.statusCode) && r.headers.location) { r.resume(); return bajar(new URL(r.headers.location, url).href, destino, progreso, abrir, saltos + 1).then(ok, mal); }
      if (r.statusCode !== 200) { r.resume(); return mal(new Error('HTTP ' + r.statusCode)); }
      const total = Number(r.headers['content-length']) || 0; let n = 0; const f = fs.createWriteStream(destino);
      r.on('data', (d) => { n += d.length; progreso && progreso(n, total); });
      r.pipe(f); f.on('finish', () => f.close(() => ok(n))); f.on('error', mal); r.on('error', mal);
    });
    req.on('error', mal); req.setTimeout(30000, () => req.destroy(new Error('sin respuesta')));
  });
}

function crear(base, { cfg = CFG, abrir } = {}) {
  const dir = dirModelo(base), ruta = (a) => path.join(dir, a.archivo);
  let ocupado = false, avance = 0;
  async function estado() {
    const huellas = cfg.archivos.every((a) => /^[0-9a-f]{64}$/.test(a.sha256 || ''));
    let instalado = false;
    try { instalado = cfg.archivos.every((a) => fs.statSync(ruta(a)).size === a.bytes); } catch {}
    return { id: cfg.id, instalado, descargable: huellas, ocupado, avance, bytes: cfg.archivos.reduce((s, a) => s + a.bytes, 0) };
  }
  // Descarga todo a .part, verifica huella y solo entonces lo deja en su lugar. Si algo falla, no queda nada a medias.
  async function descargar(progreso) {
    if (ocupado) throw new Error('ya se está descargando');
    if (!(await estado()).descargable) throw new Error('este modelo aún no tiene huella verificada; no se descarga');
    ocupado = true; avance = 0;
    const pr = (x) => { avance = x; progreso && progreso(x); };
    try {
      fs.mkdirSync(dir, { recursive: true });
      const total = cfg.archivos.reduce((s, a) => s + a.bytes, 0); let antes = 0;
      for (const a of cfg.archivos) {
        const part = ruta(a) + '.part';
        await bajar(a.url, part, (n) => pr(Math.min(.99, (antes + n) / total)), abrir);
        if ((await sha256(part)) !== a.sha256) { fs.rmSync(part, { force: true }); throw new Error('la huella no coincide (' + a.archivo + '); se descartó'); }
        fs.renameSync(part, ruta(a)); antes += a.bytes;
      }
      pr(1);
    } catch (e) { for (const a of cfg.archivos) fs.rmSync(ruta(a) + '.part', { force: true }); throw e; }
    finally { ocupado = false; }
  }
  // Lee los archivos para el worker, revisando la huella cada vez (si alguien los cambió, no se usan).
  async function leer() {
    const out = {};
    for (const a of cfg.archivos) {
      if ((await sha256(ruta(a))) !== a.sha256) throw new Error('el modelo no coincide con su huella');
      out[a.archivo] = fs.readFileSync(ruta(a));
    }
    return out;
  }
  const borrar = () => { fs.rmSync(dir, { recursive: true, force: true }); };
  return { estado, descargar, leer, borrar, dir };
}
module.exports = { crear, CFG };
