// La casita (3.0): cuartos, baúl de muebles y economía de galletas.
// Todo vive en vida.casa. Este módulo no toca Electron: recibe la vida y una función para guardar.
const fs = require('fs');
const path = require('path');
const { MAX_IMAGENES, fondoDe } = require('./fondos');
const { crearLogros } = require('./logros');
const { conteos, parejas } = require('./amistades');

const CAT = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'cuarto', 'catalogo.json'), 'utf8'));
const PIEZAS = CAT.piezas, VENTANAS = CAT.ventanas, CUARTOS = CAT.cuartos, RECETAS = CAT.recetas, CULTIVOS = CAT.cultivos, TEMPORADAS = CAT.temporadas, ESTACIONES = CAT.estaciones;
const MAX_POR_CUARTO = 60, MAX_TOTAL = 150;
// 4.8: los compas cosechan, resiembran y hornean solos (ajuste casa.galletasAuto). Entregan la mitad (se comen lo demás), sin tope:
// rinde según las parcelas y el horno que tengas. Esperan un ratito por si quieres recogerlo tú y su horneado te cede el horno.
const GRACIA_AUTO = 10 * 60000, PAUSA_AUTO = 60000, PAUSA_AVISO = 30 * 60000;   // el aviso va aparte para no llenarte de globitos
// dónde estaban los setos fijos del jardín (3.15 y antes), para mudarlos a piezas sueltas con la misma posición
function setosDeAntes(puerta) {
  const pf = puerta?.lado === 'fondo' ? puerta.x : null, pi = puerta?.lado === 'izq' ? puerta.z : null, r = [];
  const esc = (v) => Math.round(Math.min(1.4, Math.max(0.7, v / 0.45)) * 100) / 100;
  for (let x = -4.65; x < 4.8; x += 0.85) if (pf === null || Math.abs(x - pf) > 1.0) r.push({ x: Math.round(x * 100) / 100, z: -3.45, esc: esc(0.42 + (Math.round(x * 10) % 3) * 0.05) });
  for (const z of [-2.4, -0.3, 1.9, 3.1]) if (pi === null || Math.abs(z - pi) > 1.1) r.push({ x: -4.55, z, esc: esc(0.4) });
  return r;
}
// 4.5: el jardín es más hondo (CUARTOS.jardin.frente); el huerto vive en filas al frente, aparte de la decoración
const frenteDe = (cuarto) => CUARTOS[cuarto]?.frente || 3.5;
const HUERTO = [4.5, 6.1].flatMap((z) => [0, 1, 2, 3, 4, 5].map((i) => ({ x: +(-3.875 + i * 1.55).toFixed(3), z })));
// lugar libre del jardín: las parcelas en el huerto; lo demás en la zona de siempre, lo más al centro que se pueda
function huecoJardin(piezas, tipo) {
  const d = PIEZAS[tipo];
  const libre = ({ x, z }) => !piezas.some((o) => { const q = PIEZAS[o.tipo], e = o.esc || 1; return o.cuarto === 'jardin' && q && !q.pared && Math.abs(x - o.x) < (d.ancho + q.ancho * e) / 2 && Math.abs(z - o.z) < (d.fondo + q.fondo * e) / 2; });
  if (tipo === 'parcela') return HUERTO.find(libre);
  const sitios = [], mx = 4.9 - d.ancho / 2;
  for (let z = d.fondo / 2 - 3.4; z <= 3.5 - d.fondo / 2; z += 0.25) for (let x = -mx; x <= mx; x += 0.25) sitios.push({ x: +x.toFixed(2), z: +z.toFixed(2) });
  return sitios.sort((a, b) => Math.hypot(a.x, a.z - 0.8) - Math.hypot(b.x, b.z - 0.8)).find(libre);
}
// 3.3: todo lo que se GANA vale el doble (los precios no cambian); los topes en galletas también se duplican
const REGALO_315 = 450;
const CHAMBAS = { 30: 6, 60: 14, 120: 32 };            // minutos -> galletas
// 3.12: ya NO hay límite diario de galletas (minijuegos, puzles, victorias, chamba, huerto, horno): lo anunciado es lo que se paga.
// Solo quedan los bonus de "una vez al día" que se anuncian así (diario, visitas, primer baño del spa, regalo diario).
const TOPE_HUERTO = 0, TOPE_CHAMBA = 0;   // se conservan en la vista (0 = sin límite) para no romper la ventana
const SEG_SPA = 45;              // lo que dura un baño de burbujas
const RIEGO = 0.25;              // regar adelanta el 25 % del tiempo que falta (una vez por planta)

const MISIONES = [
  { clave: 'acariciar', meta: 5, premio: 6, texto: 'Acaricia a tus compas 5 veces' },
  { clave: 'comer', meta: 3, premio: 6, texto: 'Dales de comer 3 veces' },
  { clave: 'pomodoro', meta: 1, premio: 6, texto: 'Haz un pomodoro' },
  { clave: 'minijuego', meta: 2, premio: 6, texto: 'Juega 2 veces con ellos' },
  { clave: 'decorar', meta: 2, premio: 4, texto: 'Acomoda 2 muebles en la casa' },
  { clave: 'foto', meta: 1, premio: 6, texto: 'Tómales una foto' },
  { clave: 'diario', meta: 1, premio: 6, texto: 'Escribe en el diario de pareja' },
  { clave: 'hornear', meta: 1, premio: 6, texto: 'Hornea algo en la cocina', req: 'horno' },
  { clave: 'chamba', meta: 1, premio: 6, texto: 'Manda a un compa a chambear' },
  { clave: 'huerto', meta: 1, premio: 6, texto: 'Cosecha algo de tu huerto', req: 'parcela' },
  { clave: 'regar', meta: 2, premio: 4, texto: 'Riega 2 plantitas del huerto', req: 'parcela' },
  { clave: 'spa', meta: 1, premio: 6, texto: 'Dales un baño de burbujas', req: 'spa' },
];
// ---------- temporadas y cultivos (3.1) ----------
const mmdd = (d) => String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function enTemporada(id, fecha) {
  const t = TEMPORADAS[id]; if (!t) return false;
  const h = mmdd(fecha);
  return t.desde <= t.hasta ? h >= t.desde && h <= t.hasta : h >= t.desde || h <= t.hasta;   // Navidad cruza el año
}
// 4.11: estación del año (hemisferio norte) para las siembras de temporada del huerto; no es lo mismo que las temporadas de decoración
function estacionDe(fecha) { const h = mmdd(fecha); return Object.keys(ESTACIONES).find((id) => { const e = ESTACIONES[id]; return e.desde <= e.hasta ? h >= e.desde && h <= e.hasta : h >= e.desde || h <= e.hasta; }); }
function diasPara(id, fecha) {          // días que faltan para que EMPIECE (0 si ya empezó)
  if (enTemporada(id, fecha)) return 0;
  const [m, d] = TEMPORADAS[id].desde.split('-').map(Number);
  let ini = new Date(fecha.getFullYear(), m - 1, d); if (ini < new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())) ini = new Date(fecha.getFullYear() + 1, m - 1, d);
  return Math.round((ini - new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())) / 86400000);
}
// etapa de una planta: 0 semilla, 1 brote, 2 lista para cosechar
function etapaCultivo(cultivo, ahoraMs) {
  if (!cultivo) return 0;
  const total = Math.max(1, cultivo.fin - cultivo.inicio), p = (ahoraMs - cultivo.inicio) / total;
  return p >= 1 ? 2 : p >= 0.34 ? 1 : 0;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));
const diaTexto = (d) => d.toDateString();
function semilla(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }

function cuartoNuevo(id) { const c = CUARTOS[id]; return { abierto: c.precio === 0, papel: c.papel, piso: c.piso, puerta: c.puerta ? { ...c.puerta } : { lado: 'fondo', x: PUERTA_X0 } }; }   // un cuarto fijo puede traer su puerta (catalogo.json → puerta)
// la puerta (3.10): una sola por cuarto, se acomoda en la pared del fondo (x) o en la lateral (z)
const PUERTA_X0 = 3.3, PUERTA_MITAD = 0.75;
const limPuerta = (lado) => (lado === 'izq' ? 3.5 : 5) - PUERTA_MITAD - 0.1;
function puertaValida(p) {
  const lado = p && p.lado === 'izq' ? 'izq' : 'fondo', lim = limPuerta(lado), v = Number(lado === 'izq' ? p?.z : p?.x);
  const n = Math.max(-lim, Math.min(lim, Number.isFinite(v) ? v : PUERTA_X0));
  return lado === 'izq' ? { lado, z: +n.toFixed(2) } : { lado, x: +n.toFixed(2) };
}
// al estrenar la puerta única, buscamos un lugar de la pared del fondo que no tape ningún cuadro
function puertaLibre(c, cuarto) {
  const ocupa = c.piezas.filter((p) => p.cuarto === cuarto && PIEZAS[p.tipo]?.pared && p.lado !== 'izq').map((p) => [p.x - PIEZAS[p.tipo].ancho * (p.esc || 1) / 2, p.x + PIEZAS[p.tipo].ancho * (p.esc || 1) / 2]);
  for (const x of [PUERTA_X0, -2.2, 0.6, -4.1, 4.1]) if (!ocupa.some(([a, b]) => x + PUERTA_MITAD > a && x - PUERTA_MITAD < b)) return { lado: 'fondo', x };
  return { lado: 'fondo', x: PUERTA_X0 };
}
// las ventanas (3.11; 4.3: varias por cuarto): cada una con diseño, ancho (w) y cortinas; van en la pared lateral (z) o en la del fondo (x)
const VENTANA0 = { estilo: 'clasica', lado: 'izq', a: -0.6 };
const MAX_VENTANAS = 6;
const cortinaBase = (estilo) => (estilo === 'clasica' ? 'rosa' : 'ninguna');   // la clásica siempre trajo cortinas rosas
// el ancho de la clásica ya cuenta sus cortinas; a las demás, ponérselas las ensancha
const anchoVentana = (v) => (VENTANAS[v.estilo].ancho + (v.estilo !== 'clasica' && v.cortina !== 'ninguna' ? 0.7 : 0)) * v.w;
function ventanaValida(v) {
  const estilo = VENTANAS[v?.estilo] ? v.estilo : 'clasica', lado = v?.lado === 'fondo' ? 'fondo' : 'izq';
  const w = +clamp(v?.w ?? 1, 0.7, 1.4).toFixed(2), cortina = CAT.cortinas[v?.cortina] ? v.cortina : cortinaBase(estilo);
  const lim = (lado === 'izq' ? 3.5 : 5) - anchoVentana({ estilo, w, cortina }) / 2 - 0.1;
  const n = Number(v?.a); const a = Math.max(-lim, Math.min(lim, Number.isFinite(n) ? n : VENTANA0.a));
  return { estilo, lado, a: +a.toFixed(2), w, cortina, ...fondoDe(v) };
}
// al cambiar de diseño, quien traía las cortinas de fábrica se queda con las de fábrica del nuevo
function ventanaCambiada(v, cambios) {
  const n = { ...v, ...cambios };
  if (cambios.estilo && cambios.cortina === undefined && v.cortina === cortinaBase(v.estilo)) delete n.cortina;
  return ventanaValida(n);
}
// `ventana` es el espejo de la primera, como la entienden las versiones anteriores (celular o compu sin actualizar)
function ventanaVieja(v) { const { estilo, lado, a } = ventanaValida({ estilo: v?.estilo, lado: v?.lado, a: v?.a }); return { estilo, lado, a }; }
function espejoVentana(k) { if (k.ventanas[0]) k.ventana = ventanaVieja(k.ventanas[0]); else delete k.ventana; }
function ventanasAlDia(k) {
  if (!Array.isArray(k.ventanas)) k.ventanas = [ventanaValida(k.ventana)];
  else {
    k.ventanas = k.ventanas.slice(0, MAX_VENTANAS).map(ventanaValida);
    const v = k.ventanas[0];
    // si el espejo ya no coincide, una versión anterior movió la ventana
    if (v && k.ventana && JSON.stringify(ventanaVieja(k.ventana)) !== JSON.stringify(ventanaVieja(v))) k.ventanas[0] = ventanaCambiada(v, ventanaVieja(k.ventana));
  }
  espejoVentana(k);
}
const pesoFondos = (c) => Object.values(c.cuartos).reduce((n, k) => n + (k.ventanas || []).reduce((m, v) => m + (v.img?.length || 0), 0), 0);
// con qué se encimaría la ventana `v` (salvo la número `i`, que es ella misma); solo mira el ancho, no la altura
function chocaVentana(c, cuarto, v, i) {
  const k = c.cuartos[cuarto], medio = anchoVentana(v) / 2;
  const toca = (centro, ancho) => v.a + medio > centro - ancho / 2 && v.a - medio < centro + ancho / 2;
  if (k.puerta.lado === v.lado && toca(v.lado === 'izq' ? k.puerta.z : k.puerta.x, PUERTA_MITAD * 2)) return 'la puerta';
  if (k.ventanas.some((o, j) => j !== i && o.lado === v.lado && toca(o.a, anchoVentana(o)))) return 'otra ventana';
  if (c.piezas.some((p) => p.cuarto === cuarto && PIEZAS[p.tipo]?.pared && (p.lado === 'izq' ? 'izq' : 'fondo') === v.lado && toca(v.lado === 'izq' ? p.z : p.x, PIEZAS[p.tipo].ancho * (p.esc || 1)))) return 'algo colgado en la pared';
  return null;
}
// 4.10: lo colgado en la pared (cuadros) tampoco se encima con una ventana ni con la puerta
function chocaPared(c, cuarto, lado, a, ancho) {
  const k = c.cuartos[cuarto]; if (!k) return null;
  const toca = (centro, w) => a + ancho / 2 > centro - w / 2 && a - ancho / 2 < centro + w / 2;
  if (k.puerta?.lado === lado && toca(lado === 'izq' ? k.puerta.z : k.puerta.x, PUERTA_MITAD * 2)) return 'la puerta';
  if ((k.ventanas || []).some((o) => o.lado === lado && toca(o.a, anchoVentana(o)))) return 'una ventana';
  return null;
}
// 4.6: lo que la casita puede cambiarle a un compa (nombre, ropa, premio); `huecos` = lo elegible en cada parte
function cambiosCompa(m, c, huecos) {
  const r = {};
  if (typeof c?.nombre === 'string' && c.nombre.trim()) r.nombre = c.nombre.trim().slice(0, 20);
  for (const [k, lista] of Object.entries(huecos)) if (lista.includes(c?.[k])) r[k] = c[k];
  if (typeof c?.activo === 'boolean') { r.activo = c.activo; if (!c.activo) r.enCasa = true; }   // quedarse en casa = seguir viviendo en la casita   // 4.16.0: salir al escritorio / quedarse en casa por la puerta
  if (['ninguno', 'corona', 'capita', 'alitas', 'aureola'].includes(c?.premio)) r.premio = c.premio;
  // 4.29 cómo es cada compa (antes solo en la ventana vieja): tamaño, personalidad, dónde vive en el escritorio y volumen de sus soniditos
  if (['chico', 'mediano', 'grande'].includes(c?.tam)) r.tam = c.tam;
  if (['normal', 'tranquilo', 'jugueton', 'dormilon'].includes(c?.personalidad)) r.personalidad = c.personalidad;
  if (['todo', 'izquierda', 'centro', 'derecha'].includes(c?.zona)) r.zona = c.zona;
  if (Number.isFinite(Number(c?.volumen)) && c?.volumen !== null && c?.volumen !== '') r.volumen = Math.min(100, Math.max(0, Math.round(Number(c.volumen))));
  // lo que se acaba de poner ya no cuenta como «quitado»
  const puesta = [r.accesorio, r.cuerpo, r.pies, r.premio];
  if (m.quitar?.some((x) => puesta.includes(x))) r.quitar = m.quitar.filter((x) => !puesta.includes(x));
  return r;
}
function casaNueva() {
  return {
    v: 3, cuartos: Object.fromEntries(Object.keys(CUARTOS).map((id) => [id, cuartoNuevo(id)])), estilos: [], piezas: [],
    eco: { dia: '', ultimoDia: '', racha: 0, hoy: { fuentes: {}, total: 0 }, misiones: [], topes: {}, pomodoros: 0, chamba: null, horno: null, mudanza: false, regalo315: false },
  };
}

function crearCasa({ vida, guardar, ahora = () => new Date(), avisar = () => {}, ajuste = () => ({}), mascotas = () => [], alGanar = () => {} }) {
  // apilar con libertad (3.11, apagable): más cosas se pueden poner sobre más muebles
  const libre = () => ajuste().apilarLibre !== false;
  const esApilable = (d) => !!(d.apilable || (libre() && d.apilableLibre));
  const alturaSuperficie = (d) => d.superficie || (libre() ? d.superficieLibre : 0) || 0;
  const datos = () => vida();
  // ---------- datos y migración ----------
  function casa() {
    const v = datos();
    if (!v.casa || v.casa.v !== 3) {
      const c = casaNueva();
      // los muebles del cuartito de antes se mudan al dormitorio con la misma posición
      for (const m of v.cuarto?.muebles || []) if (PIEZAS[m.tipo]) c.piezas.push({ id: m.id, tipo: m.tipo, cuarto: m.guardado ? null : 'dormitorio', x: m.x || 0, y: PIEZAS[m.tipo].pared ? PIEZAS[m.tipo].alto : 0, z: m.z || 0, rot: m.rot || 0, esc: 1, sobre: null });
      v.casa = c;
    }
    const c = v.casa;
    for (const id of Object.keys(CUARTOS)) {
      c.cuartos[id] ||= cuartoNuevo(id);
      if (CUARTOS[id].fijo) c.cuartos[id].abierto = true;   // 4.18: las zonas (cuartos fijos) siempre están abiertas y no se compran
      c.cuartos[id].puerta = c.cuartos[id].puerta ? puertaValida(c.cuartos[id].puerta) : puertaLibre(c, id);
      ventanasAlDia(c.cuartos[id]);
    }
    // tope de todas las imágenes juntas (al mezclar compu y celular se pueden juntar de más)
    let peso = 0;
    for (const k of Object.values(c.cuartos)) for (const v of k.ventanas || []) if (v.img && (peso += v.img.length) > MAX_IMAGENES) { delete v.img; v.fondo = 'ninguno'; }
    for (const p of c.piezas) if (PIEZAS[p.tipo]?.pared && p.lado !== 'izq') p.lado = 'fondo';
    // iluminación a mano: solo se guarda lo que se sale de lo normal (día/noche forzado y lámparas apagadas)
    if (c.luz !== 'dia' && c.luz !== 'noche') delete c.luz;
    for (const p of c.piezas) if (p.apagada !== true) delete p.apagada;
    c.eco ||= casaNueva().eco;
    // 3.16.1: los setos fijos del jardín pasan a ser piezas «Arbusto» (seto:true) que se mueven o se quitan una por una; ajuste casa.arbustosFijos las oculta todas
    if (!c.setosMovibles) { c.setosMovibles = true; for (const q of setosDeAntes(c.cuartos.jardin?.puerta)) c.piezas.push({ id: id(), tipo: 'arbusto', cuarto: 'jardin', ...q, y: 0, rot: 0, sobre: null, seto: true }); }
    // 4.3: la repisa con orquídea y la toalla del spa pasan a ser piezas (ids fijos: así no se duplican al mezclar compu y celular); ajuste casa.objetosSpa las oculta
    if (!c.spaMovible) {
      c.spaMovible = true;
      for (const [i, tipo, x, y] of [['spa-orquidea', 'orquidea', -4, 2.15], ['spa-toalla', 'toallagancho', 4.55, 2.3]]) if (!pieza(c, i)) c.piezas.push({ id: i, tipo, cuarto: 'spa', x, y, z: 0, lado: 'fondo', rot: 0, esc: 1, sobre: null, spaFijo: true });
    }
    // 4.5: las parcelas se mudan al huerto nuevo (ahí no había nada); si alguien ya usa esa zona, no se toca nada
    if (!c.jardinAmplio) {
      c.jardinAmplio = true;
      const suelo = c.piezas.filter((p) => p.cuarto === 'jardin' && !PIEZAS[p.tipo]?.pared);
      if (!suelo.some((p) => p.z > 3.5)) suelo.filter((p) => p.tipo === 'parcela').slice(0, HUERTO.length).forEach((p, i) => Object.assign(p, HUERTO[i], { y: 0, rot: 0, sobre: null }));
    }
    // 4.21: el Mostrador dejó de ser mueble (la Tienda ya lo trae puesto): los que se compraron en 4.17 se quitan y se devuelve su precio, una vez
    if (!c.tiendaFija) {
      c.tiendaFija = true;
      const viejos = c.piezas.filter((p) => p.tipo === 'mostrador');
      if (viejos.length) { const hijos = new Set(viejos.map((p) => p.id)); for (const p of c.piezas) if (hijos.has(p.sobre)) p.sobre = null; c.piezas = c.piezas.filter((p) => p.tipo !== 'mostrador'); const n = viejos.length * (PIEZAS.mostrador?.precio || 60); v.galletas = (v.galletas || 0) + n; ganado(c, 'mostrador devuelto', n, true); }
    }
    if (!c.eco.mudanza) { c.eco.mudanza = true; v.galletas = (v.galletas || 0) + 60; ganado(c, 'regalo de la 3.0', 60, true); }
    // 3.15: regalo de 450 galletas, UNA sola vez por instalación (la marca vive en vida.casa.eco, no se repite al actualizar)
    if (!c.eco.regalo315) { c.eco.regalo315 = true; v.galletas = (v.galletas || 0) + REGALO_315; ganado(c, 'regalo de la 3.15', REGALO_315, true); }
    return c;
  }
  function ganado(c, motivo, n, soloRegistro) {
    if (!soloRegistro) { datos().galletas = (datos().galletas || 0) + n; try { alGanar(motivo, n); } catch {} }
    c.eco.hoy.fuentes[motivo] = (c.eco.hoy.fuentes[motivo] || 0) + n; c.eco.hoy.total += n;
  }
  const ganar = (motivo, n) => { if (n <= 0) return 0; const c = casa(); ganado(c, motivo, n); return n; };
  const pagar = (n) => { const v = datos(); if ((v.galletas || 0) < n) return false; v.galletas -= n; return true; };
  // 4.11: logros (apagables con casa.logros) y despensa del huerto
  const L = crearLogros({ vida: datos, guardar: () => guardar(), ahora, avisar: (t) => avisar(t), activo: () => ajuste().logros !== false, premiar: (n) => ganado(casa(), 'logros', n) });
  const despensa = (e) => (e.despensa ||= {});
  const nombresCompas = () => Object.fromEntries(mascotas().map((m) => [m.id, m.nombre]));
  const faltan = (n) => ({ error: `Te faltan ${n - (datos().galletas || 0)} galletas 🍪` });
  const id = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const total = (c, cuarto) => c.piezas.filter((p) => p.cuarto === cuarto).length;
  const pieza = (c, i) => c.piezas.find((p) => p.id === i);

  // ---------- cuartos y estilos ----------
  function desbloquear(cuarto) {
    const c = casa(), d = CUARTOS[cuarto];
    if (!d || c.cuartos[cuarto].abierto) return { error: 'Ese cuarto ya está abierto.' };
    if (!pagar(d.precio)) return faltan(d.precio);
    c.cuartos[cuarto].abierto = true; guardar(); return { ok: true };
  }
  function estilo(cuarto, tipo, clave) {
    const c = casa(), e = CAT.estilos[tipo]?.[clave];
    if (!e || !c.cuartos[cuarto]?.abierto) return { error: 'Eso no existe.' };
    if (CUARTOS[cuarto]?.fijo) return { error: 'Ese cuarto ya viene decorado 🛍️' };
    const llave = tipo + ':' + clave;
    if (e.precio && !c.estilos.includes(llave)) { if (!pagar(e.precio)) return faltan(e.precio); c.estilos.push(llave); }
    c.cuartos[cuarto][tipo] = clave; guardar(); return { ok: true };
  }

  // ---------- piezas ----------
  function colocarLibre(c, cuarto, tipo) {
    const d = PIEZAS[tipo], n = total(c, cuarto);
    if (d.pared) {
      const libre = ajuste().sinEncimar !== false && [0, -2.5, 2.5, -1.2, 1.2, -3.8, 3.8].find((x) => Math.abs(x) <= 5 - d.ancho / 2 - 0.1 && !chocaPared(c, cuarto, 'fondo', x, d.ancho));
      return { x: libre ?? ((n % 3) - 1) * 2.5, y: d.alto, z: 0, lado: 'fondo' };
    }
    const hueco = cuarto === 'jardin' && huecoJardin(c.piezas, tipo);
    if (hueco) return { ...hueco, y: 0 };
    return { x: ((n % 3) - 1) * 1.6, y: 0, z: (n % 2) ? 1 : -0.5 };
  }
  function comprar(tipo, cuarto) {
    const c = casa(), d = PIEZAS[tipo];
    if (!d) return { error: 'Ese mueble no existe.' };
    if (d.fijo) return { error: 'Eso ya viene puesto en la tienda 🛍️' };
    if (d.temporada && !enTemporada(d.temporada, ahora())) return { error: `Esto solo se vende en ${TEMPORADAS[d.temporada].nombre} ${TEMPORADAS[d.temporada].emoji}` };
    if (d.maxCasa && c.piezas.filter((p) => p.tipo === tipo).length >= d.maxCasa) return { error: `Ya tienes todas las que caben (${d.maxCasa}) 🌱` };
    // 4.21: comprar hablando con el vendedor: la caja va al baúl y un compa la lleva (cuarto 'baul'); lo cobrado nunca se pierde si se cierra la casita
    const alBaul = cuarto === 'baul';
    if (!alBaul && (!c.cuartos[cuarto]?.abierto || CUARTOS[cuarto]?.fijo)) cuarto = 'dormitorio';
    if ((!alBaul && total(c, cuarto) >= MAX_POR_CUARTO) || c.piezas.length >= MAX_TOTAL) return { error: 'Este cuarto ya está llenito 😅' };
    if (!pagar(d.precio)) return faltan(d.precio);
    const p = alBaul ? { id: id(), tipo, cuarto: null, x: 0, y: 0, z: 0, rot: 0, esc: 1, sobre: null } : { id: id(), tipo, cuarto, ...colocarLibre(c, cuarto, tipo), rot: 0, esc: 1, sobre: null };
    c.piezas.push(p); guardar(); return { nuevo: p.id };
  }
  function limites(p) {
    const d = PIEZAS[p.tipo], giro = Math.abs(Math.sin(p.rot || 0)) > 0.7071;
    const w = (giro && !d.pared ? d.fondo : d.ancho) * p.esc, f = (giro && !d.pared ? d.ancho : d.fondo) * p.esc;
    if (d.pared) { const lim = Math.max(0, (p.lado === 'izq' ? 3.5 : 5) - w / 2 - 0.1); return { mx: lim, mz: lim }; }
    return { mx: Math.max(0, 5 - w / 2 - 0.1), mz: Math.max(0, 3.5 - f / 2 - 0.1), mf: Math.max(0, frenteDe(p.cuarto) - f / 2 - 0.1) };
  }
  function hijos(c, i) { return c.piezas.filter((p) => p.sobre === i); }
  function mover(i, cambios = {}) {
    const c = casa(), p = pieza(c, i);
    if (!p) return { error: 'No encontré ese mueble.' };
    const d = PIEZAS[p.tipo], viejo = { x: p.x, z: p.z, rot: p.rot || 0 }, copia = { ...p };
    if (cambios.cuarto && cambios.cuarto !== p.cuarto) {
      if (!c.cuartos[cuarto_(cambios.cuarto)]?.abierto) return { error: 'Ese cuarto está cerrado.' };
      if (CUARTOS[cambios.cuarto]?.fijo) return { error: 'Ese cuarto ya viene decorado 🛍️' };
      if (total(c, cambios.cuarto) >= MAX_POR_CUARTO) return { error: 'Ese cuarto ya está llenito 😅' };
      p.cuarto = cambios.cuarto; p.sobre = null;
      if (!d.pared) p.z = Math.min(p.z, limites(p).mf);   // venía del fondo del jardín
    }
    if (cambios.apagada === true) p.apagada = true; else if (cambios.apagada === false) delete p.apagada;
    // 4.6: color de sábanas y almohadas ('' = como venía)
    if (d.cama) for (const k of ['sabana', 'almohada']) if (cambios[k] === '') delete p[k]; else if (Object.hasOwn(CAT.colores, cambios[k] ?? '')) p[k] = cambios[k];
    if (cambios.esc !== undefined) p.esc = clamp(cambios.esc, 0.7, 1.4);
    if (cambios.rot !== undefined) p.rot = clamp(cambios.rot, -7, 7);
    if (d.pared) {
      // las cosas de pared van en la del fondo (se acomodan con x) o en la lateral izquierda (con z)
      if (cambios.lado === 'izq' || cambios.lado === 'fondo') p.lado = cambios.lado;
      if (p.lado !== 'izq') p.lado = 'fondo';
      const lim = limites(p).mx;
      if (p.lado === 'izq') { p.z = clamp(cambios.z !== undefined ? cambios.z : p.z, -lim, lim); p.x = 0; }
      else { p.x = clamp(cambios.x !== undefined ? cambios.x : p.x, -lim, lim); p.z = 0; }
      if (cambios.y !== undefined) p.y = clamp(cambios.y, 0.8, 3.7);
      const a = p.lado === 'izq' ? p.z : p.x, antes = copia.lado === 'izq' ? copia.z : copia.x, que = ajuste().sinEncimar !== false && p.cuarto && chocaPared(c, p.cuarto, p.lado, a, d.ancho * p.esc);
      if (que && (p.lado !== copia.lado || a !== antes)) { Object.assign(p, copia); return { error: `Ahí se encima con ${que} 🖼️` }; }
    } else {
      const l = limites(p);
      if (cambios.x !== undefined) p.x = clamp(cambios.x, -l.mx, l.mx);
      if (cambios.z !== undefined) p.z = clamp(cambios.z, -l.mz, l.mf);
      if (cambios.y !== undefined) p.y = clamp(cambios.y, 0, 3);
    }
    if (cambios.sobre !== undefined) p.sobre = cambios.sobre && pieza(c, cambios.sobre) && esApilable(d) && alturaSuperficie(PIEZAS[pieza(c, cambios.sobre).tipo]) && !pieza(c, cambios.sobre).sobre && cambios.sobre !== p.id ? cambios.sobre : null;
    if (!p.sobre && !d.pared && cambios.y === undefined) p.y = 0;
    // lo que está encima viaja con el mueble (y gira con él)
    const dr = (p.rot || 0) - viejo.rot, co = Math.cos(dr), si = Math.sin(dr);
    for (const h of hijos(c, p.id)) {
      const dx = h.x - viejo.x, dz = h.z - viejo.z;
      h.x = p.x + dx * co + dz * si; h.z = p.z - dx * si + dz * co; h.rot = (h.rot || 0) + dr; h.cuarto = p.cuarto;
    }
    guardar(); return { ok: true };
  }
  function cuarto_(x) { return x; }
  // día o noche en la casita: 'auto' (según el reloj), 'dia' o 'noche'
  function luz(modo) {
    if (!['auto', 'dia', 'noche'].includes(modo)) return { error: 'Esa luz no existe.' };
    const c = casa(); if (modo === 'auto') delete c.luz; else c.luz = modo;
    guardar(); return { ok: true };
  }
  // la puerta del cuarto: se arrastra por la pared del fondo o por la lateral
  function moverPuerta(cuarto, cambios = {}) {
    const c = casa(), k = c.cuartos[cuarto];
    if (!k?.abierto) return { error: 'Ese cuarto está cerrado.' };
    const lado = cambios.lado === 'izq' ? 'izq' : cambios.lado === 'fondo' ? 'fondo' : k.puerta.lado;
    const nueva = puertaValida(lado === 'izq' ? { lado, z: cambios.z ?? k.puerta.z } : { lado, x: cambios.x ?? k.puerta.x });
    if (ajuste().sinEncimar !== false && JSON.stringify(nueva) !== JSON.stringify(k.puerta)) {
      const a = nueva.lado === 'izq' ? nueva.z : nueva.x, v = (k.ventanas || []).some((o) => o.lado === nueva.lado && a + PUERTA_MITAD > o.a - anchoVentana(o) / 2 && a - PUERTA_MITAD < o.a + anchoVentana(o) / 2);
      if (v) return { error: 'Ahí se encima con una ventana 🪟' };
    }
    k.puerta = nueva;
    guardar(); return { ok: true };
  }
  // las ventanas del cuarto: { i, estilo|lado|a|w|cortina|fondo+img } cambia la número i; { agregar: diseño }, { quitar, i } y { deshacer }
  const antesVentanas = {};   // para deshacer (solo mientras la app está abierta)
  function moverVentana(cuarto, cambios = {}) {
    const c = casa(), k = c.cuartos[cuarto];
    if (!k?.abierto) return { error: 'Ese cuarto está cerrado.' };
    const pila = (antesVentanas[cuarto] ||= []);
    if (cambios.deshacer) {
      if (!pila.length) return { error: 'No hay nada que deshacer.' };
      const ahorita = k.ventanas; k.ventanas = JSON.parse(pila[pila.length - 1]);
      if (pesoFondos(c) > MAX_IMAGENES) { k.ventanas = ahorita; return { error: 'Ya no caben esas imágenes: quita alguna primero 🖼️' }; }
      pila.pop(); espejoVentana(k); guardar(); return { ok: true };
    }
    for (const e of [cambios.estilo, cambios.agregar]) if (e !== undefined && !VENTANAS[e]) return { error: 'Esa ventana no existe.' };
    if (cambios.cortina !== undefined && !CAT.cortinas[cambios.cortina]) return { error: 'Esas cortinas no existen.' };
    const antes = JSON.stringify(k.ventanas), editar = ajuste().ventanasEditables !== false, i = Number(cambios.i) || 0;
    if (cambios.agregar !== undefined) {
      if (k.ventanas.length >= MAX_VENTANAS) return { error: 'Ya hay muchas ventanas aquí 🪟' };
      let nueva = null;
      for (const lado of ['fondo', 'izq']) for (let a = -50; a <= 50 && !nueva; a++) {
        const v = ventanaValida({ estilo: cambios.agregar, w: cambios.w, cortina: cambios.cortina, lado, a: a / 10 });
        if (!chocaVentana(c, cuarto, v, -1)) nueva = v;
      }
      if (!nueva) return { error: 'No cabe otra ventana 😅 Haz las demás más angostas o mueve cosas de la pared.' };
      k.ventanas.push(nueva);
    } else if (cambios.quitar) {
      if (!k.ventanas[i]) return { error: 'No encontré esa ventana.' };
      k.ventanas.splice(i, 1);
    } else {
      const v = k.ventanas[i] || (i === 0 ? ventanaValida() : null);
      if (!v) return { error: 'No encontré esa ventana.' };
      const { estilo, lado, a, w, cortina, fondo, img } = cambios;
      if (fondo !== undefined && !fondoDe({ fondo, img }).fondo) return { error: 'Ese fondo no sirve (imagen PNG, JPG o WebP chiquita).' };
      if (img !== undefined && pesoFondos(c) - (v.img?.length || 0) + String(img).length > MAX_IMAGENES) return { error: 'Ya hay muchas imágenes en la casa: quita alguna primero 🖼️' };
      const n = ventanaCambiada(v, JSON.parse(JSON.stringify({ estilo, lado, a, w, cortina, fondo, img })));   // sin los que no vienen
      const seMueve = n.lado !== v.lado || n.a !== v.a || anchoVentana(n) !== anchoVentana(v);
      const que = editar && seMueve && chocaVentana(c, cuarto, n, i);
      if (que) return { error: `Ahí se encima con ${que} 🪟` };
      k.ventanas[i] = n;
    }
    if (JSON.stringify(k.ventanas) !== antes) { pila.push(antes); if (pila.length > 20) pila.shift(); }
    espejoVentana(k); guardar(); return { ok: true };
  }
  function soltarHijos(c, i) { for (const h of hijos(c, i)) { h.sobre = null; h.y = 0; } }
  function guardarEnBaul(i, si) {
    const c = casa(), p = pieza(c, i);
    if (!p) return { error: 'No encontré ese mueble.' };
    if (si && p.cultivo) return { error: 'Primero cosecha esa parcela 🌱' };
    if (si) { soltarHijos(c, i); p.cuarto = null; p.sobre = null; }
    guardar(); return { ok: true };
  }
  function ponerDesdeBaul(i, cuarto) {
    const c = casa(), p = pieza(c, i);
    if (!p || p.cuarto) return { error: 'Ese mueble no está en el baúl.' };
    if (!c.cuartos[cuarto]?.abierto) return { error: 'Ese cuarto está cerrado.' };
    if (CUARTOS[cuarto]?.fijo) return { error: 'Ese cuarto ya viene decorado 🛍️' };
    if (total(c, cuarto) >= MAX_POR_CUARTO) return { error: 'Este cuarto ya está llenito 😅' };
    Object.assign(p, { cuarto, ...colocarLibre(c, cuarto, p.tipo), sobre: null }); guardar(); return { ok: true, nuevo: p.id };
  }
  function vender(i) {
    const c = casa(), p = pieza(c, i);
    if (!p) return { error: 'No encontré ese mueble.' };
    if (p.cultivo) return { error: 'Primero cosecha esa parcela 🌱' };
    soltarHijos(c, i);
    const n = p.seto || p.spaFijo ? 0 : Math.floor(PIEZAS[p.tipo].precio / 2);   // los setos y cosas del spa de regalo no dan galletas (no se pueden «vender» para ganar)
    c.piezas.splice(c.piezas.indexOf(p), 1);
    ganado(c, 'venta de muebles', n); guardar(); return { ok: true, ganado: n };
  }

  // ---------- el día, la racha y las misiones ----------
  function nuevoDia() {
    const c = casa(), e = c.eco, hoy = diaTexto(ahora());
    if (e.dia === hoy) return null;
    const ayer = new Date(ahora()); ayer.setDate(ayer.getDate() - 1);
    e.racha = e.ultimoDia === diaTexto(ayer) ? e.racha + 1 : 1;
    e.ultimoDia = hoy; e.dia = hoy;
    e.hoy = { fuentes: {}, total: 0 }; e.topes = {}; e.pomodoros = 0;
    const tiene = { horno: (p) => p.tipo === 'horno', parcela: (p) => p.tipo === 'parcela', spa: (p) => PIEZAS[p.tipo]?.funcion === 'spa' };
    const azar = semilla(hoy), pool = MISIONES.filter((m) => !m.req || c.piezas.some((p) => p.cuarto && tiene[m.req](p))), sel = [];
    while (sel.length < 3) sel.push(pool.splice(Math.floor(azar() * pool.length), 1)[0]);
    e.misiones = sel.map(({ req, ...m }) => ({ ...m, n: 0, hecha: false }));
    // regalo diario: 10, sube 2 por día seguido hasta 16, y cada 7 días un extra
    let premio = 10 + 2 * Math.min(e.racha - 1, 3); const semana = e.racha % 7 === 0;
    if (semana) premio += 20;
    ganado(c, 'regalo diario', premio);
    guardar();
    return { galletas: premio, racha: e.racha, texto: semana ? `¡${e.racha} días seguidos! te traje ${premio} galletas 🍪🎉` : `¡te traje ${premio} galletas de regalo! 🍪` + (e.racha > 1 ? ` (racha de ${e.racha} días)` : '') };
  }
  function progreso(c, clave, n = 1) {
    const textos = [];
    for (const m of c.eco.misiones) {
      if (m.clave !== clave || m.hecha) continue;
      m.n = Math.min(m.meta, m.n + n);
      if (m.n >= m.meta) { m.hecha = true; ganado(c, 'misiones', m.premio); textos.push(`¡Misión cumplida! "${m.texto}" +${m.premio} 🍪`); }
    }
    return textos;
  }
  // un evento del juego: devuelve cuántas galletas dio y, si hay, un texto para decir
  function evento(tipo, dato = {}) {
    nuevoDia();
    const c = casa(), e = c.eco; let g = 0; const textos = [], antes = datos().galletas || 0;
    const tope = (k, max) => { e.topes[k] = (e.topes[k] || 0) + 1; return e.topes[k] <= max; };
    if (tipo === 'pomodoro') {
      g += 6; ganado(c, 'pomodoro', 6); e.pomodoros++; L.contar('pomodoros');
      if (e.pomodoros === 4) { g += 10; ganado(c, 'pomodoro', 10); textos.push('¡4 pomodoros seguidos! +10 🍪 de bonus'); }
    } else if (tipo === 'minijuego') {
      const n = clamp(dato.base, 1, 10) * 2;
      g += n; ganado(c, 'minijuegos', n);
    } else if (tipo === 'puzle') {
      const n = clamp(dato.base, 1, 4) * 2;
      g += n; ganado(c, 'minijuegos', n);
    } else if (tipo === 'victoria') {
      g += 6; ganado(c, 'victorias', 6);
    } else if (tipo === 'diario') {
      if (tope('diario', 1)) { g += 4; ganado(c, 'diario', 4); }
    } else if (tipo === 'visita-hecha') {
      if (tope('visitaHecha', 1)) { g += 2; ganado(c, 'visitas', 2); }
    } else if (tipo === 'visita-recibida') {
      if (tope('visitaRecibida', 2)) { g += 2; ganado(c, 'visitas', 2); }
    }
    if (tipo === 'visita-hecha' || tipo === 'visita-recibida') L.contar('visitas');
    if (tipo === 'minijuego' || tipo === 'puzle') L.contar('juegos');
    if (MISIONES.some((m) => m.clave === tipo)) textos.push(...progreso(c, tipo));
    else if (tipo === 'puzle') textos.push(...progreso(c, 'minijuego'));   // los puzles también cuentan para la misión de jugar
    guardar();
    return { galletas: (datos().galletas || 0) - antes, textos };
  }

  // ---------- compas de chamba ----------
  function chambear(pet, minutos) {
    nuevoDia();
    const c = casa(), e = c.eco, premio = CHAMBAS[minutos];
    if (!premio || !pet) return { error: 'Elige un compa y cuánto tiempo.' };
    if (e.chamba) return { error: 'Ya hay un compa de chamba.' };
    e.chamba = { pet, inicio: ahora().getTime(), fin: ahora().getTime() + minutos * 60000, premio, minutos };
    progreso(c, 'chamba'); guardar(); return { ok: true };
  }
  // ---------- horno ----------
  function hornear(receta) {
    nuevoDia();
    const c = casa(), e = c.eco, r = RECETAS[receta];
    if (!r || r.ingredientes) return { error: 'No conozco esa receta.' };
    if (!c.piezas.some((p) => p.tipo === 'horno' && p.cuarto)) return { error: 'Primero necesitas un horno en tu cocina 🥧' };
    if (e.horno?.auto) { datos().galletas += RECETAS[e.horno.receta].costo; e.horno = null; }   // el horneado de los compas se hace a un lado
    if (e.horno) return { error: 'El horno ya está ocupado.' };
    if (!pagar(r.costo)) return faltan(r.costo);
    e.topes.horno = (e.topes.horno || 0) + 1;
    e.horno = { receta, inicio: ahora().getTime(), fin: ahora().getTime() + r.minutos * 60000, premio: r.premio };
    progreso(c, 'hornear'); L.contar('horneadas'); guardar(); return { ok: true };
  }
  // 4.11: platillos con ingredientes del huerto (no cuestan galletas: cuestan cosechas)
  function cocinar(receta) {
    nuevoDia();
    const c = casa(), e = c.eco, r = RECETAS[receta];
    if (!r?.ingredientes) return { error: 'No conozco ese platillo.' };
    if (ajuste().recetas === false) return { error: 'La cocina de platillos está apagada en Ajustes.' };
    if (!c.piezas.some((p) => p.tipo === 'horno' && p.cuarto)) return { error: 'Primero necesitas un horno en tu cocina 🥧' };
    const d = despensa(e), falta = Object.entries(r.ingredientes).find(([k, n]) => (d[k] || 0) < n);
    if (falta) return { error: `Te falta ${CULTIVOS[falta[0]].emoji} ${CULTIVOS[falta[0]].nombre.toLowerCase()} (cosecha más en el huerto)` };
    if (e.horno?.auto) { datos().galletas += RECETAS[e.horno.receta].costo; e.horno = null; }
    if (e.horno) return { error: 'El horno ya está ocupado.' };
    for (const [k, n] of Object.entries(r.ingredientes)) d[k] -= n;
    e.horno = { receta, inicio: ahora().getTime(), fin: ahora().getTime() + r.minutos * 60000, premio: r.premio, platillo: true };
    guardar(); return { ok: true };
  }
  function cobrarHorno() {
    const c = casa(), h = c.eco.horno;
    if (!h) return { error: 'No hay nada en el horno.' };
    if (ahora().getTime() < h.fin) return { error: 'Todavía se está horneando 🔥' };
    const n = h.auto ? deLosCompas(c, h.premio) : h.premio;
    if (!h.auto) ganado(c, 'cocina', n);
    const platillo = !!h.platillo; c.eco.horno = null;
    if (platillo) { L.contar('platillos'); L.marcar('platillosVistos', h.receta, 'distintos'); }
    guardar(); return { ok: true, ganado: n, comparten: platillo };
  }
  // ---------- 4.8: los compas trabajan solos ----------
  const autoDeHoy = (e) => { const dia = ahora().getFullYear() + '-' + mmdd(ahora()); return e.auto?.dia === dia ? e.auto : { dia, n: 0 }; };
  function deLosCompas(c, premio) { (c.eco.auto = autoDeHoy(c.eco)).n += premio; ganado(c, 'tus compas', premio); return premio; }
  let ultimoAviso = 0;
  function trabajarSolos(c, t) {
    const e = c.eco, h = e.horno;
    if (ajuste().galletasAuto === false || t - (autoDeHoy(e).ultimo?.t || 0) < PAUSA_AUTO) return false;
    const horno = c.piezas.find((p) => p.tipo === 'horno' && p.cuarto);
    const hecho = (que, pieza, texto) => {
      (e.auto = autoDeHoy(e)).ultimo = { t, que, pieza };
      if (texto && t - ultimoAviso >= PAUSA_AVISO) { ultimoAviso = t; avisar(texto, null, 'auto'); }
      return true;
    };
    if (h?.auto && t >= h.fin) { const n = deLosCompas(c, h.premio); e.horno = null; return hecho('hornear', horno?.id, `¡horneamos galletas! te guardamos ${n} 🍪 (las otras... ñam)`); }
    const p = c.piezas.find((q) => q.cuarto && q.cultivo && CULTIVOS[q.cultivo.tipo] && t >= q.cultivo.fin + GRACIA_AUTO);
    if (p) {
      const tipo = p.cultivo.tipo, d = CULTIVOS[tipo], n = deLosCompas(c, Math.floor(d.premio / 2));
      despensa(e)[tipo] = (despensa(e)[tipo] || 0) + 1; cosechaLograda(tipo);
      p.cultivo = pagar(d.costo) ? { tipo, inicio: t, fin: t + d.minutos * 60000, regada: false, avisado: false } : null;
      return hecho('cosechar', p.id, `¡cosechamos tu ${d.nombre.toLowerCase()} ${d.emoji}! te toca +${n} 🍪`);
    }
    const r = RECETAS.galletas;
    if (h || !horno || !pagar(r.costo)) return false;
    e.horno = { receta: 'galletas', inicio: t, fin: t + r.minutos * 60000, premio: Math.floor(r.premio / 2), auto: true, avisado: true };
    return hecho('hornear', horno.id);
  }
  // revisa cada rato si ya regresó el compa de chamba
  function tick() {
    const c = casa(), e = c.eco, t = ahora().getTime(); let cambio = false;
    if (e.chamba && t >= e.chamba.fin) {
      const n = e.chamba.premio;
      e.topes.chambaPagado = (e.topes.chambaPagado || 0) + n;
      if (n) ganado(c, 'chamba', n);
      avisar(`¡volvimos de chambear! trajimos ${n} 🍪`, e.chamba.pet); L.contar('chambas');
      e.chamba = null; cambio = true;
    }
    for (const p of c.piezas) if (p.cultivo && p.cuarto && !p.cultivo.avisado && t >= p.cultivo.fin) { p.cultivo.avisado = true; avisar(`¡${CULTIVOS[p.cultivo.tipo].emoji} ${CULTIVOS[p.cultivo.tipo].nombre} lista para cosechar en tu huerto!`); cambio = true; }
    if (e.spa && !e.spa.avisado && t >= e.spa.fin) { e.spa.avisado = true; avisar('¡salimos del spa súper relajados! ✨🫧'); cambio = true; }
    if (e.horno && !e.horno.avisado && t >= e.horno.fin) { e.horno.avisado = true; avisar(`¡${RECETAS[e.horno.receta].nombre} listo en el horno! ${RECETAS[e.horno.receta].emoji}`); cambio = true; }
    if (trabajarSolos(c, t)) cambio = true;
    const am = conteos(datos().amistad, nombresCompas());
    L.fijar('amigos', am.amigos); L.fijar('mejores', am.mejores); L.fijar('inseparables', am.inseparables);
    if (cambio) guardar();
    return cambio;
  }

  // ---------- huerto (3.1) ----------
  function parcela(c, i) { const p = pieza(c, i); return p && p.tipo === 'parcela' && p.cuarto ? p : null; }
  function sembrar(i, cultivo) {
    nuevoDia();
    const c = casa(), p = parcela(c, i), k = CULTIVOS[cultivo];
    if (!p) return { error: 'Esa parcela no está en la casa.' };
    if (!k) return { error: 'No conozco esa semillita.' };
    if (p.cultivo) return { error: 'Ahí ya hay algo creciendo 🌱' };
    if (k.estacion && (ajuste().estaciones === false || estacionDe(ahora()) !== k.estacion)) return { error: `${k.emoji} ${k.nombre} solo se siembra en ${ESTACIONES[k.estacion].nombre.toLowerCase()} ${ESTACIONES[k.estacion].emoji}` };
    if (!pagar(k.costo)) return faltan(k.costo);
    const t = ahora().getTime();
    p.cultivo = { tipo: cultivo, inicio: t, fin: t + k.minutos * 60000, regada: false, avisado: false };
    guardar(); return { ok: true };
  }
  function regar(i) {
    nuevoDia();
    const c = casa(), p = parcela(c, i);
    if (!p?.cultivo) return { error: 'No hay nada que regar ahí.' };
    const k = p.cultivo, t = ahora().getTime();
    if (t >= k.fin) return { error: 'Ya está lista, ¡a cosechar!' };
    if (k.regada) return { error: 'Ya la regaste, con eso le alcanza 💧' };
    k.regada = true; k.fin -= Math.round((k.fin - t) * RIEGO);
    const textos = progreso(c, 'regar'); guardar(); return { ok: true, textos };
  }
  function cosechaLograda(tipo) { L.contar('cosechas'); if (CULTIVOS[tipo]?.estacion) L.marcar('estacionales', tipo); }
  function cosechar(i) {
    nuevoDia();
    const c = casa(), e = c.eco, p = parcela(c, i);
    if (!p?.cultivo) return { error: 'No hay nada que cosechar ahí.' };
    const k = p.cultivo, d = CULTIVOS[k.tipo];
    if (ahora().getTime() < k.fin) return { error: `Todavía le falta un poco ${d.emoji}` };
    const n = d.premio;
    e.topes.huertoBruto = (e.topes.huertoBruto || 0) + d.premio;   // solo estadística del día
    ganado(c, 'huerto', n); p.cultivo = null;
    despensa(e)[k.tipo] = (despensa(e)[k.tipo] || 0) + 1;
    const textos = progreso(c, 'huerto'); cosechaLograda(k.tipo); guardar();
    return { ok: true, ganado: n, textos };
  }
  // ---------- spa (3.1) ----------
  function banar() {
    nuevoDia();
    const c = casa(), e = c.eco;
    const tina = c.piezas.find((p) => p.cuarto && PIEZAS[p.tipo]?.funcion === 'spa');
    if (!tina) return { error: 'Primero necesitas una tina o una saunita en el spa 🛁' };
    if (e.spa && ahora().getTime() < e.spa.fin) return { error: 'Ya se están dando su baño 🫧' };
    e.spa = { inicio: ahora().getTime(), fin: ahora().getTime() + SEG_SPA * 1000, cuarto: tina.cuarto, pieza: tina.id, avisado: false };
    let g = 0;
    if ((e.topes.spa = (e.topes.spa || 0) + 1) === 1) { g = 4; ganado(c, 'spa', 4); }       // el primero del día da +4
    const textos = progreso(c, 'spa'); L.contar('spa'); guardar(); return { ok: true, ganado: g, textos };
  }

  // ---------- 4.6: menú de cada compa en la casita (los puntos van a vida.pets, como en el escritorio) ----------
  const puntos = (pet, n) => { const v = datos(); const d = ((v.pets ||= {})[pet] ||= {}); d.xp = (d.xp || 0) + n; };
  function darGalleta(pet) {
    if (!pagar(1)) return faltan(1);
    puntos(pet, 5); return { ok: true, textos: evento('comer').textos };
  }
  const mimos = {};   // tope por hora, como las caricias del escritorio
  function mimar(pet) {
    const hora = Math.floor(ahora().getTime() / 3600000);
    if (mimos[pet]?.hora !== hora) mimos[pet] = { hora, n: 0 };
    if (++mimos[pet].n <= 7) puntos(pet, 2);
    return { ok: true, textos: evento('acariciar').textos };
  }

  // ---------- lo que ve la ventana ----------
  function vista() {
    const c = casa(), e = c.eco;
    return {
      cuartos: c.cuartos, estilos: c.estilos, piezas: c.piezas.filter((p) => PIEZAS[p.tipo]), luz: c.luz || 'auto',
      eco: { racha: e.racha, misiones: e.misiones, chamba: e.chamba, horno: e.horno, auto: autoDeHoy(e), spa: e.spa && ahora().getTime() < e.spa.fin ? e.spa : null, hoy: e.hoy, topes: { minijuegos: e.topes.minijuego || 0, chambaPagado: e.topes.chambaPagado || 0, horneadas: e.topes.horno || 0, huerto: e.topes.huertoBruto || 0 } },
      topeChamba: TOPE_CHAMBA, topeHuerto: TOPE_HUERTO,
      despensa: { ...despensa(e) }, estacion: estacionDe(ahora()), logros: L.lista(), amistades: parejas(datos().amistad, nombresCompas()),
      deshacerVentanas: Object.keys(antesVentanas).filter((q) => antesVentanas[q].length),
      temporadas: Object.entries(TEMPORADAS).map(([id, t]) => ({ id, nombre: t.nombre, emoji: t.emoji, activa: enTemporada(id, ahora()), faltan: diasPara(id, ahora()) })),
    };
  }
  return { casa, vista, desbloquear, estilo, comprar, mover, moverPuerta, moverVentana, luz, guardarEnBaul, ponerDesdeBaul, vender, nuevoDia, evento, chambear, hornear, cocinar, cobrarHorno, sembrar, regar, cosechar, banar, tick, ganar, darGalleta, mimar, catalogo: CAT };
}

module.exports = { crearCasa, cambiosCompa, CAT, CHAMBAS, MISIONES, MAX_POR_CUARTO, enTemporada, etapaCultivo, estacionDe, TOPE_HUERTO };
