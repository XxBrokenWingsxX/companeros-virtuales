// La pantalla de la compu dentro de la casita (4.29, puro: sin Electron ni pantalla). Datos: pantalla.json y ajustes-mundo.json.
// Lo usa main.js (atiende las acciones de la zona 'pantalla') y la casita (cuarto/pantalla.js solo dibuja lo que esto devuelve).
const PANT = require('../pantalla.json'), MUNDO = require('../ajustes-mundo.json');

const ACCIONES = { abrir: 'abrir', ajustes: 'ajustes', poner: 'poner', limpiar: 'limpiar', guion: 'guion' };
const ZONA = 'pantalla';
const JUEGOS = PANT.juegos.map((j) => j.id);   // únicos juegos que se pueden arrancar desde la máquina
const LIMPIEZAS = PANT.iconos.filter((i) => i.limpia).map((i) => i.limpia);   // únicas cosas que se pueden pedir

const leer = (obj, ruta) => ruta.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
const controles = (m = MUNDO) => [...m.grupos.flatMap((g) => g.cajas.flatMap((c) => c.controles)), ...(m.recordatorios || []).flatMap((c) => c.controles)];
const buscar = (ruta, m = MUNDO) => controles(m).find((c) => c.ruta === ruta);

// la lista de ajustes con su valor de ahora (la casita la dibuja tal cual)
function ajustes(A, m = MUNDO) {
  const poner = (c) => ({ ...c, valor: leer(A, c.ruta) }), clasico = require('./legacy').clasicoVisible(A.interfaz);
  const visible = (c) => clasico || c.ruta !== 'interfaz.mundo';   // 5.0.0: el selector de Legacy se esconde
  return m.grupos.map((g) => ({ id: g.id, nombre: g.nombre, cajas: g.cajas.map((c) => ({ titulo: c.titulo, controles: c.controles.filter(visible).map(poner) })) }));
}

// valida y acomoda un valor: solo rutas de la lista; devuelve { ok, valor } o { ok:false, error }
function validar(ruta, valor, m = MUNDO) {
  const c = buscar(String(ruta), m);
  if (!c) return { ok: false, error: 'Ese ajuste no está en la pantalla.' };
  if (c.tipo === 'bool') return { ok: true, valor: !!valor };
  if (c.tipo === 'rango') { const n = Number(valor); return Number.isFinite(n) ? { ok: true, valor: Math.min(c.max, Math.max(c.min, n)) } : { ok: false, error: 'Número raro.' }; }
  if (c.tipo === 'opciones') { const o = c.opciones.find((x) => String(x.v) === String(valor)); return o ? { ok: true, valor: c.numero ? Number(o.v) : o.v } : { ok: false, error: 'Esa opción no existe.' }; }
  if (c.tipo === 'hora') return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(valor)) ? { ok: true, valor: String(valor) } : { ok: false, error: 'Hora rara.' };
  return { ok: false, error: 'No se puede.' };
}

const mb = (b) => Math.round((b || 0) / 1e6);
const rellenar = (t, v) => String(t).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
// qué dice el compa al terminar (r = lo que devolvió salud.*)
function frase(tipo, r = {}, f = PANT.frases) {
  if (!r.ok && r.ocupado) return f.ocupado;
  if (!r.ok) return f.error;
  const n = mb(r.liberado);
  if (tipo === 'memoria') return n >= 50 ? rellenar(f.memoria, { mb: n }) : f.memoriaPoco;
  if (tipo === 'papelera') return n > 0 ? rellenar(f.papelera, { mb: n }) : f.papeleraVacia;
  if (tipo === 'temporales') return n > 0 ? rellenar(f.temporales, { mb: n }) : f.temporalesPoco;
  return '';
}

// resumen para el escritorio de la pantalla: números cortos y nada más
function resumen(e = {}) {
  const pct = e.memoria?.pct ?? null, d = (e.discos || []).map((x) => ({ nombre: x.nombre, libre: x.total ? Math.round((x.libre / x.total) * 100) : null }));
  return { memoriaPct: pct, discos: d, papeleraMb: e.papelera ? mb(e.papelera.bytes) : null, temporalesMb: e.temporales ? mb(e.temporales.bytes) : null, gpuTemp: e.gpu?.temp ?? null, tempZona: e.tempZona ?? null, dias: Math.floor((e.encendida || 0) / 86400) };
}

// guion de la animación de una limpieza (puro: el azar entra por rnd, así se puede probar). Devuelve partículas en píxeles
// relativos a la pantalla de la compu: { t (ms desde que empieza), emoji, desde:[x,y], hasta:[x,y], arco, dur, giro }.
// tipo 'lanzar' = cosas que salen de la pantalla y caen a un bote; 'burbujas' = suben de la pantalla; 'barrido' = polvo que la escoba arrastra.
function guion(anim, rnd = Math.random) {
  if (!anim) return [];
  const pick = () => anim.props[Math.floor(rnd() * anim.props.length)], j = (n) => (rnd() - .5) * 2 * n, r = [];
  const paso = { lanzar: 260, burbujas: 200, barrido: 170 }[anim.tipo] || 250, dur = { lanzar: 750, burbujas: 1200, barrido: 650 }[anim.tipo] || 700, n = Math.max(0, Math.floor((anim.ms - 450 - dur) / paso) + 1);
  for (let i = 0; i < n; i++) {
    const t = 450 + i * paso;
    if (anim.tipo === 'lanzar') r.push({ t, emoji: pick(), desde: [j(30), j(10)], hasta: [190 + j(10), 120], arco: -110 - rnd() * 40, dur: 750, giro: j(300) });
    else if (anim.tipo === 'burbujas') r.push({ t, emoji: pick(), desde: [j(50), 10], hasta: [j(70), -170 - rnd() * 40], arco: 0, dur: 1200, giro: j(40) });
    else if (anim.tipo === 'barrido') r.push({ t, emoji: pick(), desde: [-110, 70 + j(14)], hasta: [110, 70 + j(14)], arco: -25, dur: 650, giro: j(180) });
  }
  return r;
}

// ---- recordatorios: validaciones de lo que se escribe a mano (citas, cumpleaños, fechas) ----
const DIAS_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const diaMesOk = (dia, mes) => Number.isInteger(dia) && Number.isInteger(mes) && mes >= 1 && mes <= 12 && dia >= 1 && dia <= DIAS_MES[mes - 1];
const limpio = (t, n) => String(t ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
function cita(d, id = Date.now().toString(36)) {
  const fecha = String(d?.fecha || ''), hora = String(d?.hora || ''), texto = limpio(d?.texto, 60);
  if (!/^\d{4}-\d\d-\d\d$/.test(fecha) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora) || !texto) return { error: 'Pon la fecha, la hora y qué es 🙂' };
  return { ok: true, cita: { id, fecha, hora, texto } };
}
function fechaEspecial(d) {
  const dia = Number(d?.dia), mes = Number(d?.mes), texto = limpio(d?.texto, 40);
  return diaMesOk(dia, mes) && texto ? { ok: true, fecha: { dia, mes, texto } } : { error: 'Elige el día, el mes y qué se celebra 🙂' };
}
function cumple(d) {
  const dia = Number(d?.dia), mes = Number(d?.mes), nombre = limpio(d?.nombre, 30);
  if (!dia && !mes) return { ok: true, cumple: { dia: 0, mes: 0, nombre } };   // quitarlo
  return diaMesOk(dia, mes) ? { ok: true, cumple: { dia, mes, nombre } } : { error: 'Ese día no existe 🙂' };
}

module.exports = { JUEGOS, cita, fechaEspecial, cumple, diaMesOk, guion, PANT, ACCIONES, ZONA, LIMPIEZAS, ajustes, validar, frase, resumen, controles, buscar };
