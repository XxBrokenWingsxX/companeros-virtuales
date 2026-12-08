// Mezcla el progreso de dos compus (PC y Android) sin perder lo que hizo cada una.
// Función pura, sin Electron ni disco: la usan la PC y la app de Android. Tampoco toca el diario ni las fotos.
//   mezclar(local, remoto, base, { preferir: 'local' | 'remoto' })  ->  { vida, resumen }
// - local / remoto: los `vida` de cada lado. base: el `vida` de la última sincronización (o null si es la primera).
// - Galletas: base + lo que cambió en cada lado (así no se duplican ni se pierden gastos/ganancias). Sin base: la mayor.
// - Muebles: unión por id. Si solo un lado lo tocó, gana ese; si los dos, gana `preferir`. Si un lado lo vendió y el otro no lo tocó, se va.
// - Cultivos: el más avanzado. Cuartos abiertos: se suman. Estilos comprados: unión. Amistad y juegos: el valor mayor.
const { fondoDe } = require('./fondos');
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const copia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

// elige entre dos versiones de lo mismo mirando qué lado cambió respecto a la base
function elegir(l, r, b, pref) {
  if (igual(l, r)) return l;
  const cl = !igual(l, b), cr = !igual(r, b);
  if (cl && !cr) return l;
  if (cr && !cl) return r;
  return pref === 'remoto' ? r : l;
}

function mezclarObjeto(l = {}, r = {}, b = {}, pref) {
  const o = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r), ...Object.keys(b)])) {
    const v = elegir(l[k], r[k], b[k], pref);
    if (v !== undefined) o[k] = copia(v);
  }
  return o;
}

function mezclarPiezas(L = [], R = [], B = [], pref) {
  const mapa = (a) => new Map(a.map((p) => [p.id, p]));
  const l = mapa(L), r = mapa(R), b = mapa(B);
  const salida = []; let quitadas = 0, nuevas = 0;
  for (const id of new Set([...l.keys(), ...r.keys()])) {
    const pl = l.get(id), pr = r.get(id), pb = b.get(id);
    let p;
    if (pl && pr) {
      p = copia(elegir(pl, pr, pb, pref));
      // el cultivo se decide aparte: mover la parcela de un lado no debe borrar lo sembrado en el otro
      const a = pl.cultivo || null, c = pr.cultivo || null, cv = a && c && a.tipo === c.tipo ? (a.fin <= c.fin ? a : c) : elegir(a, c, pb?.cultivo || null, pref);   // el más avanzado
      if (cv) p.cultivo = copia(cv); else if (p.cultivo) p.cultivo = null;
      // los colores de la cama también van aparte: moverla en un lado no borra el color elegido en el otro
      for (const k of ['sabana', 'almohada']) { const color = elegir(pl[k], pr[k], pb?.[k], pref); if (color) p[k] = color; else delete p[k]; }
    } else {
      const unico = pl || pr, otroLoBorro = !!pb;
      if (otroLoBorro && igual(unico, pb)) { quitadas++; continue; }   // lo vendió el otro lado y este no lo tocó
      if (!otroLoBorro) nuevas++;
      p = copia(unico);
    }
    salida.push(p);
  }
  return { piezas: salida, quitadas, nuevas };
}

// los fondos de ventana que llegan se validan; una versión anterior los quita al guardar, así que se rescatan del otro lado
const misma = (a, b) => a.estilo === b.estilo && a.lado === b.lado && a.a === b.a;
function fondosAlDia(ventanas, ...lados) {
  return ventanas.map((v) => {
    if (!v || typeof v !== 'object') return v;
    const { fondo, img, ...resto } = v;
    const de = fondo === undefined ? lados.flatMap((x) => (Array.isArray(x) ? x : [])).find((o) => o && o.fondo !== undefined && misma(o, v)) : v;
    return { ...resto, ...fondoDe(de) };
  });
}

// 4.8: el tope de lo que juntan solos los compas es UNO entre las dos compus: se suma lo nuevo de cada lado y lo que se pase se descuenta.
// shortcut: solo se vigila el día más reciente, si hiciera falta se guardaría la cuenta de varios días
const TOPE_AUTO = 24;
function mezclarAuto(l, r, b, hayBase) {
  const lados = [l, r].filter((a) => a?.dia);
  if (!lados.length) return null;
  const dia = lados.map((a) => a.dia).sort().at(-1), hoy = lados.filter((a) => a.dia === dia), antes = b?.dia === dia ? Number(b.n) || 0 : 0;
  const n = hayBase ? hoy.reduce((s, a) => s + Math.max(0, (Number(a.n) || 0) - antes), antes) : Math.max(...hoy.map((a) => Number(a.n) || 0));
  const ultimo = hoy.map((a) => a.ultimo).filter(Boolean).sort((x, y) => y.t - x.t)[0];
  return { auto: { dia, n: Math.min(TOPE_AUTO, n), ...(ultimo ? { ultimo: copia(ultimo) } : {}) }, exceso: Math.max(0, n - TOPE_AUTO) };
}

function mezclarCasa(l, r, b, pref) {
  if (!l) return copia(r);
  if (!r) return copia(l);
  const hayBase = !!b;
  b = b || {};
  const cuartos = {};
  for (const id of new Set([...Object.keys(l.cuartos || {}), ...Object.keys(r.cuartos || {})])) {
    const c = mezclarObjeto(l.cuartos?.[id], r.cuartos?.[id], b.cuartos?.[id], pref);
    const ab = (l.cuartos?.[id] || {}), ar = (r.cuartos?.[id] || {});
    for (const k of ['abierto', 'desbloqueado', 'comprado']) if (k in ab || k in ar) c[k] = !!(ab[k] || ar[k]);   // un cuarto abierto no se vuelve a cerrar
    if (Array.isArray(c.ventanas)) c.ventanas = fondosAlDia(c.ventanas, ab.ventanas, ar.ventanas);
    cuartos[id] = c;
  }
  const estilos = []; const vistos = new Set();
  for (const e of [...(l.estilos || []), ...(r.estilos || [])]) { const k = JSON.stringify(e); if (!vistos.has(k)) { vistos.add(k); estilos.push(copia(e)); } }
  const { piezas, quitadas, nuevas } = mezclarPiezas(l.piezas, r.piezas, b.piezas, pref);
  // la economía diaria (misiones, racha, horno, chamba) viene entera del lado que jugó más recientemente
  const dl = l.eco?.ultimoDia || '', dr = r.eco?.ultimoDia || '';
  const eco = copia(dr > dl ? r.eco : dr < dl ? l.eco : (pref === 'remoto' ? r.eco : l.eco));
  const a = mezclarAuto(l.eco?.auto, r.eco?.auto, b.eco?.auto, hayBase);
  if (a && eco) eco.auto = a.auto;
  const casa = { ...copia(l), cuartos, estilos, piezas, eco, _resumen: { quitadas, nuevas, exceso: hayBase ? a?.exceso || 0 : 0 } };
  if (l.jardinAmplio || r.jardinAmplio) casa.jardinAmplio = true;   // la mudanza al huerto nuevo no se repite
  const luz = elegir(l.luz, r.luz, b.luz, pref);   // día/noche a mano: gana quien lo cambió
  if (luz === 'dia' || luz === 'noche') casa.luz = luz; else delete casa.luz;
  return casa;
}

const mayor = (a = {}, b = {}) => { const o = { ...copia(a) }; for (const [k, v] of Object.entries(b || {})) o[k] = typeof v === 'number' && typeof o[k] === 'number' ? Math.max(o[k], v) : (k in o ? o[k] : copia(v)); return o; };

function mezclar(local, remoto, base, { preferir = 'local' } = {}) {
  const L = local || {}, R = remoto || {};
  const g = (v) => Number(v?.galletas) || 0;
  let galletas = base ? Math.max(0, Math.round(g(base) + (g(L) - g(base)) + (g(R) - g(base)))) : Math.max(g(L), g(R));
  const casa = mezclarCasa(L.casa, R.casa, base?.casa, preferir);
  galletas = Math.max(0, galletas - (casa?._resumen?.exceso || 0));
  const resumen = { galletas: { local: g(L), remoto: g(R), final: galletas }, mueblesNuevos: casa?._resumen?.nuevas || 0, mueblesQuitados: casa?._resumen?.quitadas || 0 };
  if (casa) delete casa._resumen;
  const vida = { ...copia(L), galletas, amistad: mayor(L.amistad, R.amistad), juegos: mayor(L.juegos, R.juegos) };
  if (casa) vida.casa = casa;
  return { vida, resumen };
}

module.exports = { mezclar, TOPE_AUTO };
