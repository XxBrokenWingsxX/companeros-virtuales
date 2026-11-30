// Diario de pareja: notas y fotos que se comparten solitas con la otra compu emparejada (red de la casa).
//  - Cada quien escribe con su compu; la entrada lleva el id de la compu que la escribió (autor).
//  - Solo quien escribió una entrada la puede borrar (y el borrado viaja a la otra compu).
//  - Las fotos viajan en pedacitos por la misma conexión cifrada; se guardan como .jpg.
// Se guarda en %APPDATA%/companeros-virtuales/diario/ (diario.json + fotos/).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ID = /^[0-9a-f]{16}$/;
const PEDAZO = 150 * 1024;
const MAX_FOTO = 8 * 1024 * 1024;
const esJPG = (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

function crearDiario({ carpeta, yo, red, alCambiar = () => {}, alLlegar = () => {}, log = () => {} }) {
  const dir = path.join(carpeta, 'diario'), dirFotos = path.join(dir, 'fotos'), archivo = path.join(dir, 'diario.json');
  fs.mkdirSync(dirFotos, { recursive: true });
  let entradas = [];
  try { const d = JSON.parse(fs.readFileSync(archivo, 'utf8')); if (Array.isArray(d.entradas)) entradas = d.entradas; } catch {}
  const porId = () => new Map(entradas.map((e) => [e.id, e]));
  const fotoDe = (id) => path.join(dirFotos, id + '.jpg');
  const guardar = () => { try { fs.writeFileSync(archivo + '.tmp', JSON.stringify({ entradas })); fs.renameSync(archivo + '.tmp', archivo); } catch (e) { log('diario: no pude guardar', e.message); } };
  const llegando = new Map();   // fotos a medio llegar: id -> { n, partes: [] }

  // lo que se le enseña al panel (las borradas no)
  function lista() {
    const mio = yo().id;
    return entradas.filter((e) => !e.borrado).sort((a, b) => b.cuando - a.cuando)
      .map((e) => ({ id: e.id, autorNombre: e.autorNombre, mia: e.autor === mio, cuando: e.cuando, texto: e.texto, foto: e.foto && fs.existsSync(fotoDe(e.id)) ? fotoDe(e.id) : null, fotoPendiente: e.foto && !fs.existsSync(fotoDe(e.id)) }));
  }

  // ---------- escribir y borrar (solo lo mío) ----------
  function agregar({ texto, foto }) {
    texto = String(texto || '').trim().slice(0, 2000);
    let buf = null;
    if (foto) {
      const m = String(foto).match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
      if (!m) throw new Error('La foto no se pudo leer');
      buf = Buffer.from(m[1], 'base64');
      if (!esJPG(buf) || buf.length > MAX_FOTO) throw new Error('La foto no se pudo leer');
    }
    if (!texto && !buf) throw new Error('Escribe algo o elige una foto');
    const y = yo();
    const e = { id: crypto.randomBytes(8).toString('hex'), autor: y.id, autorNombre: String(y.nombre || 'Yo').slice(0, 40), cuando: Date.now(), texto, foto: !!buf };
    if (buf) fs.writeFileSync(fotoDe(e.id), buf);
    entradas.push(e); guardar(); alCambiar();
    for (const id of red()?.conectados() || []) mandarEntrada(id, e);
    return e;
  }
  function borrar(id) {
    const e = porId().get(id);
    if (!e || e.borrado || e.autor !== yo().id) return false;   // solo quien la escribió
    Object.assign(e, { borrado: true, texto: '', foto: false, cuando: Date.now() });
    try { fs.unlinkSync(fotoDe(id)); } catch {}
    guardar(); alCambiar();
    for (const p of red()?.conectados() || []) mandarEntrada(p, e);
    return true;
  }

  // ---------- sincronizar ----------
  async function mandarEntrada(para, e) {
    const r = red(); if (!r) return;
    r.mandar(para, { t: 'diario-entrada', e: { id: e.id, autor: e.autor, autorNombre: e.autorNombre, cuando: e.cuando, texto: e.texto, foto: !!e.foto, borrado: !!e.borrado } });
    if (!e.foto || e.borrado) return;
    let buf; try { buf = fs.readFileSync(fotoDe(e.id)); } catch { return; }
    const n = Math.ceil(buf.length / PEDAZO);
    for (let i = 0; i < n; i++) {
      await r.esperarCola?.(para);
      if (!r.mandar(para, { t: 'diario-foto', id: e.id, i, n, d: buf.subarray(i * PEDAZO, (i + 1) * PEDAZO).toString('base64') })) return;
    }
  }
  // al conectarse, cada compu le dice a la otra qué tiene; la otra pide lo que le falta
  function alConectar(id) { red()?.mandar(id, { t: 'diario-lista', items: entradas.map((e) => [e.id, e.borrado ? 1 : 0, e.foto && !fs.existsSync(fotoDe(e.id)) ? 1 : 0]) }); }

  async function recibir({ de, m }) {
    const mio = yo().id, tengo = porId();
    if (m.t === 'diario-lista' && Array.isArray(m.items)) {
      const quiero = [];
      for (const it of m.items.slice(0, 5000)) {
        if (!Array.isArray(it) || !ID.test(it[0])) continue;
        const e = tengo.get(it[0]);
        if (!e || (!e.borrado && it[1] === 1) || (e.foto && !e.borrado && !fs.existsSync(fotoDe(e.id)) && !it[2])) quiero.push(it[0]);
      }
      if (quiero.length) red()?.mandar(de.id, { t: 'diario-pide', ids: quiero });
    } else if (m.t === 'diario-pide' && Array.isArray(m.ids)) {
      for (const id of m.ids.slice(0, 5000)) { const e = tengo.get(id); if (e) await mandarEntrada(de.id, e); }
    } else if (m.t === 'diario-entrada' && m.e && ID.test(m.e.id)) {
      const x = m.e;
      // cada compu solo puede escribir (o borrar) lo suyo; lo mío me lo puede regresar si yo lo perdí
      if (x.autor !== de.id && !(x.autor === mio && !x.borrado)) { log('diario: entrada ajena rechazada', x.id); return; }
      const e = tengo.get(x.id);
      if (e && e.autor !== x.autor) return;
      if (x.borrado) {
        if (!e) { entradas.push({ id: x.id, autor: x.autor, borrado: true, cuando: Number(x.cuando) || Date.now() }); guardar(); return; }
        if (e.borrado) return;
        Object.assign(e, { borrado: true, texto: '', foto: false }); try { fs.unlinkSync(fotoDe(x.id)); } catch {}
        guardar(); alCambiar(); return;
      }
      if (e) return;   // ya la tengo (las entradas no se editan)
      const nueva = { id: x.id, autor: x.autor, autorNombre: String(x.autorNombre || de.nombre || '').slice(0, 40), cuando: Math.min(Number(x.cuando) || Date.now(), Date.now() + 86400000), texto: String(x.texto || '').slice(0, 2000), foto: !!x.foto };
      entradas.push(nueva); guardar(); alCambiar();
      if (nueva.autor !== mio) alLlegar(nueva);
    } else if (m.t === 'diario-foto' && ID.test(m.id)) {
      const e = tengo.get(m.id);
      const n = Number(m.n) | 0, i = Number(m.i) | 0;
      if (!e || !e.foto || e.borrado || n < 1 || n > Math.ceil(MAX_FOTO / PEDAZO) || i < 0 || i >= n || typeof m.d !== 'string') return;
      if (e.autor !== de.id && e.autor !== mio) return;
      let l = llegando.get(m.id);
      if (!l || l.n !== n) { l = { n, partes: [] }; llegando.set(m.id, l); }
      l.partes[i] = Buffer.from(m.d, 'base64');
      if (l.partes.filter(Boolean).length < n) return;
      llegando.delete(m.id);
      const buf = Buffer.concat(l.partes);
      if (!esJPG(buf) || buf.length > MAX_FOTO) { log('diario: foto rara, no la guardo', m.id); return; }
      fs.writeFileSync(fotoDe(m.id), buf); alCambiar();
    }
  }

  return { lista, agregar, borrar, alConectar, recibir, carpetaFotos: dirFotos };
}

module.exports = { crearDiario };
