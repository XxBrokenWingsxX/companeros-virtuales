// Pantalla de la compu DENTRO de la casita (4.29). Solo DIBUJA y mueve al monito: qué hay, qué se puede cambiar y qué dice
// lo decide src/pantalla.js (main). Reemplaza abrir la ventana vieja (panel.html) desde los objetos "compu" y "ajustes".
// cuarto.js la vincula con Pantalla.vincular({...}) y llama Pantalla.abrir('escritorio'|'ajustes'|'salud').
const ZONA = 'pantalla';
let ctx = null, vista = 'escritorio', datos = null, grupo = null, ocupado = false;
const $ = (s) => document.querySelector(s);
const el = (tag, props, ...hijos) => { const e = Object.assign(document.createElement(tag), props); e.append(...hijos); return e; };

export function vincular(c) { ctx = c; }
export const abierta = () => !$('#pantalla').classList.contains('oculto');

export async function abrir(a = 'escritorio') {
  const p = $('#pantalla'); vista = a; p.classList.remove('oculto');
  p.onpointerdown = (e) => { if (e.target === p) cerrar(); };
  p.replaceChildren(marco('💻 ' + (datos?.titulo || 'Mi compu'), el('p', { className: 'pant-carga', textContent: '🖥️ Encendiendo la compu…' })));
  ctx.pedirCuadro();
  const r = await ctx.app.zona(ZONA, 'abrir');
  if (r?.error || !r?.iconos) { cerrar(); ctx.avisar(r?.error || 'No pude prender la compu.'); return; }
  datos = r; pintar();
}
export function cerrar() { $('#pantalla').classList.add('oculto'); ctx?.pedirCuadro(); }

function marco(titulo, contenido, atras) {
  const barra = el('div', { className: 'pant-barra' }, ...(atras ? [el('button', { className: 'pant-atras', textContent: '←', title: 'Volver al escritorio', onclick: () => { vista = 'escritorio'; pintar(); } })] : []),
    el('b', { textContent: titulo }), el('button', { className: 'pant-x', textContent: '✕', title: 'Apagar la pantalla', onclick: cerrar }));
  return el('div', { className: 'pant-monitor', role: 'dialog', ariaLabel: titulo }, el('div', { className: 'pant-pantalla' }, barra, el('div', { className: 'pant-cuerpo' }, contenido)), el('div', { className: 'pant-pie' }));
}

function pintar() {
  const p = $('#pantalla');
  const r = vista === 'ajustes' ? ajustes() : vista === 'salud' ? salud() : escritorio();
  p.replaceChildren(marco(r.titulo, r.nodo, vista !== 'escritorio')); ctx.pedirCuadro();
}

function escritorio() {
  const rs = datos.resumen || {}, dato = { memoria: rs.memoriaPct != null ? `${rs.memoriaPct} % usada` : '', papelera: rs.papeleraMb != null ? `${rs.papeleraMb} MB` : '', temporales: rs.temporalesMb != null ? `${rs.temporalesMb} MB` : '' };
  const iconos = datos.iconos.map((i) => el('button', { className: 'pant-icono', title: i.pista || i.nombre, disabled: ocupado && !!i.limpia, onclick: () => alIcono(i) },
    el('span', { className: 'e', textContent: i.emoji }), el('span', { className: 'n', textContent: i.nombre }), el('small', { textContent: dato[i.id] || '' })));
  return { titulo: '💻 ' + datos.titulo, nodo: el('div', {}, el('p', { className: 'pant-sub', textContent: 'Toca un icono. Si es una limpieza, un compa se mete a la compu a hacerla. Nunca borro nada sin que tú lo pidas.' }), el('div', { className: 'pant-iconos' }, ...iconos)) };
}

function alIcono(i) {
  if (i.limpia) return confirmar(i);
  if (i.vista === 'clasico') { cerrar(); ctx.app.accion('panel', 'compu'); return; }
  vista = i.vista; pintar();
}

// "¿Le digo al compa que la haga?" → la pantalla se apaga, el compa camina a la compu, se mete y hace la limpieza
function confirmar(i) {
  const p = $('#pantalla');
  p.replaceChildren(marco(`${i.emoji} ${i.nombre}`, el('div', { className: 'pant-confirma' },
    el('p', { textContent: i.pista }),
    el('div', { className: 'pant-fila' }, el('button', { className: 'primario', textContent: `🐾 ${i.boton}`, onclick: () => limpiarConMonito(i) }), el('button', { textContent: 'Ahorita no', onclick: () => { vista = 'escritorio'; pintar(); } }))), true));
}

// el compa libre más cercano camina al objeto de la compu del cuarto, se mete (desaparece) y sale con el resultado
async function limpiarConMonito(i) {
  if (ocupado) return; ocupado = true; cerrar();
  const est = ctx.estado(), ob = (est.zonas?.objetos?.[ctx.actual()] || []).find((o) => o.vista === 'compu'), libres = [...ctx.mascotas.values()].filter((o) => !o.dormida && !o.agarrada && !o.uso && !o.oculta);
  const o = libres.find((x) => x.cuarto === ctx.actual()) || libres[0];
  const correr = async (m) => {
    const [r] = await Promise.all([ctx.app.zona(ZONA, 'limpiar', i.limpia), new Promise((res) => setTimeout(res, m ? 3500 : 0))]);
    if (m) { m.oculta = false; m.espera = .1; }
    ocupado = false; ctx.avisar(r?.frase || r?.error || '…'); ctx.pedirCuadro();
  };
  const ruta = o && ob ? ctx.rutaA(o.cuarto, ctx.actual()) : null;
  if (!o || !ob || !ruta) { await correr(null); return; }   // nadie libre o sin camino: se hace igual, sin monito
  ctx.dejar(o);
  const pos = new ctx.THREE.Vector3(ob.x, 0, ob.z + .95), aviso = setTimeout(() => { if (ocupado && !o.oculta) { o.oculta = true; ctx.avisar(datos.frases?.entrando || '¡Voy!'); correr(o); } }, 20000);
  o.ruta = [...ruta, { pos, uso: { id: ob.id, tipo: 'zona', i: 0, mira: 0, espera: 6, emoji: i.emoji }, alLlegar: () => { clearTimeout(aviso); if (o.oculta) return; o.oculta = true; ctx.avisar('¡Me meto a la compu!'); correr(o); } }];
  o.espera = 0; ctx.avisar(`${ctx.nombreDe(o.id)} va para la compu…`);
}

function salud() {
  const rs = datos.resumen || {}, li = (t) => el('li', { textContent: t });
  const filas = [rs.memoriaPct != null && `🧠 Memoria: ${rs.memoriaPct} % en uso`, ...(rs.discos || []).map((d) => `💾 Disco ${d.nombre}: ${d.libre} % libre`), rs.gpuTemp != null && `🌡️ Tarjeta de video: ${rs.gpuTemp}°`, rs.tempZona != null && `🌡️ Procesador: ${Math.round(rs.tempZona)}°`, `🔌 Llevas ${rs.dias || 0} día(s) sin reiniciar`].filter(Boolean);
  return { titulo: '💖 Cómo anda', nodo: el('ul', { className: 'pant-lista' }, ...filas.map(li)) };
}

// ---------- Ajustes: la lista sale de ajustes-mundo.json (generado de panel.html); cada cambio se guarda solo ----------
function ajustes() {
  const gs = datos.ajustes; grupo = gs.find((g) => g.id === grupo)?.id || gs[0].id;
  const g = gs.find((x) => x.id === grupo);
  const chips = el('nav', { className: 'pant-chips' }, ...gs.map((x) => el('button', { className: x.id === grupo ? 'activo' : '', textContent: x.nombre, onclick: () => { grupo = x.id; pintar(); } })));
  const cajas = g.cajas.map((c) => el('section', { className: 'pant-caja' }, ...(c.titulo ? [el('h3', { textContent: c.titulo })] : []), ...c.controles.map(control)));
  const mas = el('button', { className: 'pant-mas', textContent: '📋 Lo menos común está en la lista clásica', onclick: () => { cerrar(); ctx.app.accion('panel', 'ajustes'); } });
  return { titulo: '⚙️ Ajustes', nodo: el('div', {}, chips, ...cajas, mas) };
}
async function poner(c, v) {
  const r = await ctx.app.zona(ZONA, 'poner', c.ruta, v);
  if (r?.error) ctx.avisar(r.error); else c.valor = r.valor;
}
function control(c) {
  if (c.tipo === 'bool') return el('label', { className: 'pant-sw' }, el('input', { type: 'checkbox', checked: !!c.valor, onchange: (e) => poner(c, e.target.checked) }), el('i'), ' ' + c.texto);
  const ent = c.tipo === 'rango' ? el('input', { type: 'range', min: c.min, max: c.max, step: c.paso, value: c.valor ?? c.min, onchange: (e) => poner(c, Number(e.target.value)) })
    : c.tipo === 'hora' ? el('input', { type: 'time', value: c.valor || '', onchange: (e) => e.target.value && poner(c, e.target.value) })
    : el('select', { onchange: (e) => poner(c, e.target.value) }, ...c.opciones.map((o) => el('option', { value: o.v, textContent: o.t, selected: String(o.v) === String(c.valor) })));
  return el('label', { className: 'pant-fila-ctl' }, c.texto + ' ', ent);
}
