// Búsqueda inteligente (E5): piezas puras, sin Electron ni modelo. Las usan el worker, el motor y las pruebas.
// Tokenizador WordPiece (BERT uncased) + pooling + coseno + mezcla con la búsqueda ligera.
import { norm } from './busqueda.mjs';

export function crearTokenizador(vocabTexto, maxLen = 64) {
  const vocab = new Map(vocabTexto.split(/\r?\n/).filter((l) => l !== '').map((t, i) => [t, i]));
  const id = (t) => { const v = vocab.get(t); if (v === undefined) throw new Error('vocab sin ' + t); return v; };
  const CLS = id('[CLS]'), SEP = id('[SEP]'), UNK = id('[UNK]');
  const pieza = (w) => {
    const out = []; let ini = 0;
    while (ini < w.length) {
      let fin = w.length, hallado = null;
      while (fin > ini) { const s = (ini ? '##' : '') + w.slice(ini, fin); if (vocab.has(s)) { hallado = vocab.get(s); break; } fin--; }
      if (hallado === null) return [UNK];
      out.push(hallado); ini = fin;
    }
    return out;
  };
  return (texto) => {
    // BERT uncased: minúsculas, sin acentos (la ñ queda n, igual que busqueda.mjs), signos como palabras sueltas
    const ws = String(texto ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]+|[^\sa-z0-9]/g) || [];
    const ids = [CLS];
    for (const w of ws) for (const p of pieza(w)) if (ids.length < maxLen - 1) ids.push(p);
    ids.push(SEP);
    return { input_ids: ids, attention_mask: ids.map(() => 1), token_type_ids: ids.map(() => 0) };
  };
}

// last_hidden_state [1, L, D] (plano) → promedio sobre la máscara, normalizado a largo 1.
export function agrupar(datos, L, D, mascara) {
  const v = new Float32Array(D); let n = 0;
  for (let t = 0; t < L; t++) if (mascara[t]) { n++; for (let d = 0; d < D; d++) v[d] += datos[t * D + d]; }
  let s = 0; for (let d = 0; d < D; d++) { v[d] /= n || 1; s += v[d] * v[d]; }
  s = Math.sqrt(s) || 1; for (let d = 0; d < D; d++) v[d] /= s;
  return v;
}
export const coseno = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };   // ya normalizados

// Texto que representa a una pieza para el modelo: nombre + lo que la gente diría para pedirla.
export const textoPieza = (tipo, p, etiquetas) => `${p.nombre}. ${etiquetas[tipo] || ''} ${p.cat || ''}`.trim();

// Mezcla: la ligera manda; el modelo solo refuerza cuando ella halla poco (< minimo). Nunca quita lo que ya halló.
export function reforzar(ligera, vectores, vq, { cat = 'todo', piezas = {}, minimo = 3, umbral = .35, tope = 8 } = {}) {
  const base = ligera || [];
  if (!vq || base.length >= minimo) return base;
  const ya = new Set(base), extra = [];
  for (const [tipo, v] of Object.entries(vectores)) {
    if (ya.has(tipo) || (cat !== 'todo' && piezas[tipo]?.cat !== cat)) continue;
    const s = coseno(vq, v); if (s >= umbral) extra.push([tipo, s]);
  }
  extra.sort((a, b) => b[1] - a[1]);
  return [...base, ...extra.slice(0, tope).map((e) => e[0])];
}

// Motor perezoso: no carga nada hasta la primera consulta, y suelta todo tras `inactividadMs` sin usarse.
// `abrir()` debe devolver { embed(textos)->Promise<Float32Array[]>, cerrar() } (en la app es el worker wasm).
export function crearMotor({ abrir, inactividadMs = 60000, temporizador = { set: (f, ms) => setTimeout(f, ms), clear: (r) => clearTimeout(r) } }) {
  let sesion = null, abriendo = null, reloj = null, vectores = null, pendiente = 0;
  const armar = () => { temporizador.clear(reloj); reloj = temporizador.set(() => { if (!pendiente) soltar(); else armar(); }, inactividadMs); };
  function soltar() { temporizador.clear(reloj); reloj = null; const s = sesion; sesion = null; abriendo = null; if (s) s.cerrar(); }
  async function obtener() { if (sesion) return sesion; abriendo ||= abrir().then((s) => (sesion = s), (e) => { abriendo = null; throw e; }); return abriendo; }
  async function consultar(texto, piezas, etiquetas) {
    pendiente++;
    try {
      const s = await obtener(); armar();
      if (!vectores) {   // el catálogo es chico (~100 piezas): se embebe una vez en el equipo; los vectores (~150 KB) se quedan aunque se suelte el modelo
        const tipos = Object.keys(piezas), vs = await s.embed(tipos.map((t) => textoPieza(t, piezas[t], etiquetas)));
        vectores = Object.fromEntries(tipos.map((t, i) => [t, vs[i]]));
      }
      return { vq: (await s.embed([norm(texto)]))[0], vectores };
    } finally { pendiente--; }
  }
  return { consultar, soltar, cargado: () => !!sesion, olvidar() { soltar(); vectores = null; } };
}
