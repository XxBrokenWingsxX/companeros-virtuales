// Modelos propios que la dueña carga a voluntad como compañeros nuevos: 3D (.glb) o imágenes 2D (.png, "sprites" de cuerpo entero con fondo transparente).
// Se COPIAN a la carpeta de datos de la compu (%APPDATA%/…/modelos): nunca viajan en el instalador, ni al repo, ni a internet.
//   modelos/indice.json   [{ id, nombre, giro, cabezaFrac, alto, colores, frases }]
//   modelos/<id>.glb|png  el archivo tal cual
// Junto al .glb se puede poner un <nombre>.json con { nombre, giro, cabezaFrac, alto, frases, colores } para no tener que ajustarlo a mano.
const fs = require('fs');
const path = require('path');

const MAX_BYTES = 80 * 1024 * 1024;
const ID_OK = /^[a-z0-9]{3,24}$/;
const GIROS = [0, 90, 180, 270];

const limpiarNombre = (s, d = 'Compa nuevo') => String(s || d).replace(/[<>]/g, '').trim().slice(0, 24) || d;
const color = (c, d) => (/^#[0-9a-f]{6}$/i.test(c) ? c : d);

// hoja de cuadros: { cw, ch, n, fps, anim: { quieto, respira, caminar, salto, agachado, parpadeo } } (listas de cuadros)
function limpiarHoja(h, d) {
  h = h || d; if (!h || !(+h.cw >= 8 && +h.ch >= 8 && +h.n >= 1 && +h.n <= 64)) return undefined;
  const n = Math.round(+h.n), anim = {};
  for (const k of ['quieto', 'respira', 'caminar', 'salto', 'agachado', 'parpadeo']) {
    const l = Array.isArray(h.anim?.[k]) ? h.anim[k].map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < n).slice(0, 16) : [];
    if (l.length) anim[k] = l;
  }
  if (!anim.quieto) anim.quieto = [0];
  const caja = (b) => { const v = [b?.x, b?.y, b?.w, b?.h].map(Number); return v.every((q) => Number.isFinite(q)) && v[0] >= 0 && v[1] >= 0 && v[2] >= 0.03 && v[3] >= 0.03 && v[0] + v[2] <= 1 && v[1] + v[3] <= 1 ? { x: v[0], y: v[1], w: v[2], h: v[3] } : null; };
  // brazos con balanceo: cajas hechas a mano (fracciones del cuadro, y desde arriba) de cada brazo; sin cajas válidas, no hay balanceo
  const izq = caja(h.brazos?.izq), der = caja(h.brazos?.der);
  const brazos = izq && der ? { izq, der, giro: Math.min(0.8, Math.max(0.05, +h.brazos.giro || 0.35)) } : undefined;
  return { cw: Math.round(+h.cw), ch: Math.round(+h.ch), n, fps: Math.min(30, Math.max(1, +h.fps || 9)), anim, ...(brazos ? { brazos } : {}) };
}

function normalizar(m, base = {}) {
  const hoja = limpiarHoja(m.hoja, base.hoja);
  const giro = GIROS.includes(Number(m.giro)) ? Number(m.giro) : (base.giro ?? 0);
  const cabezaFrac = Number.isFinite(+m.cabezaFrac) && +m.cabezaFrac >= 0.15 && +m.cabezaFrac <= 1 ? +m.cabezaFrac : (base.cabezaFrac ?? 0.5);
  const alto = Number.isFinite(+m.alto) && +m.alto >= 60 && +m.alto <= 400 ? Math.round(+m.alto) : (base.alto ?? 170);
  const frases = Array.isArray(m.frases) ? m.frases.map((f) => String(f).slice(0, 80)).filter(Boolean).slice(0, 12) : base.frases;
  const c = m.colores || base.colores || {};
  return { nombre: limpiarNombre(m.nombre, base.nombre), tipo: m.tipo === 'sprite' || base.tipo === 'sprite' ? 'sprite' : 'glb', hoja, aspecto: hoja ? +(hoja.cw / hoja.ch).toFixed(4) : Number(m.aspecto) > 0.1 && Number(m.aspecto) < 4 ? +Number(m.aspecto).toFixed(4) : (base.aspecto ?? 0.7), giro, cabezaFrac, alto, frases: frases?.length ? frases : undefined,
    colores: { body: color(c.body, '#C9A27A'), belly: color(c.belly, '#F1D8BD'), dark: color(c.dark, '#6B4B34') } };
}

class Modelos {
  constructor(carpetaDatos, log = () => {}) {
    this.dir = path.join(carpetaDatos, 'modelos');
    this.archivoIndice = path.join(this.dir, 'indice.json');
    this.log = log;
    this.lista = this.leer();
  }

  leer() {
    try {
      const l = JSON.parse(fs.readFileSync(this.archivoIndice, 'utf8'));
      return (Array.isArray(l) ? l : []).filter((m) => ID_OK.test(m?.id) && fs.existsSync(this.ruta(m.id, m.tipo)));
    } catch { return []; }
  }

  guardar() {
    fs.mkdirSync(this.dir, { recursive: true });
    const tmp = this.archivoIndice + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.lista, null, 2));
    fs.renameSync(tmp, this.archivoIndice);
  }

  ruta(id, tipo) { return path.join(this.dir, id + (tipo === 'sprite' ? '.png' : '.glb')); }

  // lee el .glb de un modelo (el id se valida: no se puede salir de la carpeta)
  bytes(id) {
    if (!ID_OK.test(String(id)) || !this.lista.some((m) => m.id === id)) throw new Error('modelo desconocido');
    return fs.readFileSync(this.ruta(id, this.lista.find((m) => m.id === id).tipo));
  }

  // copia uno o varios .glb/.png; un .zip se abre solo y se importan los modelos que traiga (con su .json al lado)
  importar(rutas) {
    const nuevos = [], errores = [];
    let lista = [].concat(rutas || []); const temporales = [];
    for (const z of lista.filter((r) => /\.zip$/i.test(r))) {
      try {
        const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cv-zip-')); temporales.push(tmp);
        const r = require('./zip-seguro').descomprimir(z, tmp);
        const modelos = r.archivos.filter((a) => /\.(png|glb)$/i.test(a));
        if (!modelos.length) throw new Error('el .zip no trae modelos (.glb ni .png)');
        lista = lista.concat(modelos);
      } catch (e) { errores.push({ archivo: path.basename(String(z)), error: e.message }); }
    }
    lista = lista.filter((r) => !/\.zip$/i.test(r));
    for (const origen of lista) {
      const nombre = path.basename(String(origen));
      try {
        const esPng = /\.png$/i.test(origen);
        if (!esPng && !/\.glb$/i.test(origen)) throw new Error('no es un archivo .glb ni .png');
        const st = fs.statSync(origen);
        if (!st.isFile() || st.size > MAX_BYTES) throw new Error('el archivo es muy pesado (máximo 80 MB)');
        const buf = fs.readFileSync(origen);
        let aspecto;
        if (esPng) {
          if (buf.length < 33 || buf.readUInt32BE(0) !== 0x89504e47) throw new Error('no parece una imagen .png válida');
          const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
          if (!w || !h || w > 4096 || h > 4096) throw new Error('la imagen es muy grande (máximo 4096 px)');
          aspecto = w / h;
        } else if (buf.length < 20 || buf.toString('latin1', 0, 4) !== 'glTF') throw new Error('no parece un modelo .glb válido');
        let lado = {};
        try { lado = JSON.parse(fs.readFileSync(String(origen).replace(/\.(glb|png)$/i, '.json'), 'utf8')); } catch {}
        let id; do { id = Math.random().toString(36).slice(2, 10); } while (!ID_OK.test(id) || this.lista.some((m) => m.id === id));
        fs.mkdirSync(this.dir, { recursive: true });
        fs.writeFileSync(this.ruta(id, esPng ? 'sprite' : 'glb'), buf);
        const m = { id, ...normalizar({ nombre: path.basename(nombre, path.extname(nombre)), ...lado, ...(esPng ? { tipo: 'sprite', aspecto } : { tipo: 'glb' }) }) };
        this.lista.push(m); nuevos.push(m);
      } catch (e) { errores.push({ archivo: nombre, error: e.message }); this.log('modelo no importado', nombre, e.message); }
    }
    for (const t of temporales) { try { fs.rmSync(t, { recursive: true, force: true }); } catch {} }
    if (nuevos.length) this.guardar();
    return { nuevos, errores };
  }

  editar(id, cambios) {
    const m = this.lista.find((x) => x.id === id);
    if (!m) return null;
    Object.assign(m, normalizar({ ...m, ...(cambios || {}) }, m), { id });
    this.guardar();
    return m;
  }

  quitar(id) {
    const i = this.lista.findIndex((x) => x.id === id);
    if (i < 0) return false;
    try { fs.unlinkSync(this.ruta(id, this.lista[i].tipo)); } catch {}
    this.lista.splice(i, 1);
    this.guardar();
    return true;
  }
}

module.exports = { Modelos, normalizar, GIROS };
