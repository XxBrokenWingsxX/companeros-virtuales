// Modelos 3D propios (.glb) que la dueña carga a voluntad como compañeros nuevos.
// Se COPIAN a la carpeta de datos de la compu (%APPDATA%/…/modelos): nunca viajan en el instalador, ni al repo, ni a internet.
//   modelos/indice.json   [{ id, nombre, giro, cabezaFrac, alto, colores, frases }]
//   modelos/<id>.glb      el archivo tal cual
// Junto al .glb se puede poner un <nombre>.json con { nombre, giro, cabezaFrac, alto, frases, colores } para no tener que ajustarlo a mano.
const fs = require('fs');
const path = require('path');

const MAX_BYTES = 80 * 1024 * 1024;
const ID_OK = /^[a-z0-9]{3,24}$/;
const GIROS = [0, 90, 180, 270];

const limpiarNombre = (s, d = 'Compa nuevo') => String(s || d).replace(/[<>]/g, '').trim().slice(0, 24) || d;
const color = (c, d) => (/^#[0-9a-f]{6}$/i.test(c) ? c : d);

function normalizar(m, base = {}) {
  const giro = GIROS.includes(Number(m.giro)) ? Number(m.giro) : (base.giro ?? 0);
  const cabezaFrac = Number.isFinite(+m.cabezaFrac) && +m.cabezaFrac >= 0.15 && +m.cabezaFrac <= 1 ? +m.cabezaFrac : (base.cabezaFrac ?? 0.5);
  const alto = Number.isFinite(+m.alto) && +m.alto >= 60 && +m.alto <= 400 ? Math.round(+m.alto) : (base.alto ?? 170);
  const frases = Array.isArray(m.frases) ? m.frases.map((f) => String(f).slice(0, 80)).filter(Boolean).slice(0, 12) : base.frases;
  const c = m.colores || base.colores || {};
  return { nombre: limpiarNombre(m.nombre, base.nombre), giro, cabezaFrac, alto, frases: frases?.length ? frases : undefined,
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
      return (Array.isArray(l) ? l : []).filter((m) => ID_OK.test(m?.id) && fs.existsSync(this.ruta(m.id)));
    } catch { return []; }
  }

  guardar() {
    fs.mkdirSync(this.dir, { recursive: true });
    const tmp = this.archivoIndice + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.lista, null, 2));
    fs.renameSync(tmp, this.archivoIndice);
  }

  ruta(id) { return path.join(this.dir, id + '.glb'); }

  // lee el .glb de un modelo (el id se valida: no se puede salir de la carpeta)
  bytes(id) {
    if (!ID_OK.test(String(id)) || !this.lista.some((m) => m.id === id)) throw new Error('modelo desconocido');
    return fs.readFileSync(this.ruta(id));
  }

  // copia uno o varios .glb; devuelve { nuevos, errores }
  importar(rutas) {
    const nuevos = [], errores = [];
    for (const origen of [].concat(rutas || [])) {
      const nombre = path.basename(String(origen));
      try {
        if (!/\.glb$/i.test(origen)) throw new Error('no es un archivo .glb');
        const st = fs.statSync(origen);
        if (!st.isFile() || st.size > MAX_BYTES) throw new Error('el archivo es muy pesado (máximo 80 MB)');
        const buf = fs.readFileSync(origen);
        if (buf.length < 20 || buf.toString('latin1', 0, 4) !== 'glTF') throw new Error('no parece un modelo .glb válido');
        let lado = {};
        try { lado = JSON.parse(fs.readFileSync(String(origen).replace(/\.glb$/i, '.json'), 'utf8')); } catch {}
        let id; do { id = Math.random().toString(36).slice(2, 10); } while (!ID_OK.test(id) || this.lista.some((m) => m.id === id));
        fs.mkdirSync(this.dir, { recursive: true });
        fs.writeFileSync(this.ruta(id), buf);
        const m = { id, ...normalizar({ nombre: path.basename(nombre, path.extname(nombre)), ...lado }) };
        this.lista.push(m); nuevos.push(m);
      } catch (e) { errores.push({ archivo: nombre, error: e.message }); this.log('modelo no importado', nombre, e.message); }
    }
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
    this.lista.splice(i, 1);
    try { fs.unlinkSync(this.ruta(id)); } catch {}
    this.guardar();
    return true;
  }
}

module.exports = { Modelos, normalizar, GIROS };
