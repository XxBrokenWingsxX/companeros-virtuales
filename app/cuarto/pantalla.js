// Pantalla de la compu DENTRO de la casita (4.29). Solo DIBUJA y mueve al monito: qué hay, qué se puede cambiar y qué dice
// lo decide src/pantalla.js (main). Reemplaza abrir la ventana vieja (panel.html) desde los objetos "compu" y "ajustes".
// cuarto.js la vincula con Pantalla.vincular({...}) y llama Pantalla.abrir('escritorio'|'ajustes'|'salud').
import { correr as animar } from './efectos-limpieza.js';
const ZONA = 'pantalla';
let par = {}, parSeguro = null, nov = [], anual = null, desc = null, guar = null, gam = null, tel = null, tTel = 0, cal = null, juegosL = [], rec = null, tPomo = 0, cartas = [], diarioDatos = null, fotos = [], foto = null, ctx = null, vista = 'escritorio', raiz = 'escritorio', datos = null, grupo = null, ocupado = false;   // raíz = lo que abrió el objeto: cada objeto abre SOLO su sección
const $ = (s) => document.querySelector(s);
const el = (tag, props, ...hijos) => { const e = Object.assign(document.createElement(tag), props); e.append(...hijos); return e; };

export function vincular(c) { ctx = c; }
export const abierta = () => !$('#pantalla').classList.contains('oculto');

export async function abrir(a = 'escritorio') {
  const p = $('#pantalla'); vista = raiz = a; p.classList.remove('oculto');
  p.onpointerdown = (e) => { if (e.target === p) cerrar(); };
  p.replaceChildren(marco('💻 ' + (datos?.titulo || 'Mi compu'), el('p', { className: 'pant-carga', textContent: '🖥️ Encendiendo la compu…' })));
  ctx.pedirCuadro();
  if (a === 'juegos') { juegosL = (await ctx.app.zona(ZONA, 'juegos'))?.juegos || []; pintar(); return; }
  if (a === 'telefono') { tel = await ctx.app.zona('telefono', 'lista'); pintar(); return; }
  if (a === 'recordatorios') { rec = await ctx.app.zona('recordatorios', 'abrir'); cal = await ctx.app.zona('recordatorios', 'calendario'); pintar(); return; }
  if (a === 'diario') { diarioDatos = await ctx.app.zona('diario', 'lista'); foto = null; pintar(); return; }
  if (a === 'album') { fotos = (await ctx.app.zona('album', 'lista'))?.fotos || []; anual = await ctx.app.zona('album', 'anual').catch(() => null); pintar(); return; }
  if (a === 'buzon') { const r = await ctx.app.zona('buzon', 'lista'); cartas = r?.cartas || []; pintar(); return; }
  const r = await ctx.app.zona(ZONA, 'abrir');
  if (r?.error || !r?.iconos) { cerrar(); ctx.avisar(r?.error || 'No pude prender la compu.'); return; }
  datos = r; pintar();
}
export function cerrar() { clearInterval(tPomo); clearInterval(tTel); $('#pantalla').classList.add('oculto'); ctx?.pedirCuadro(); }

function marco(titulo, contenido, atras) {
  const barra = el('div', { className: 'pant-barra' }, ...(atras ? [el('button', { className: 'pant-atras', textContent: '←', title: 'Volver', onclick: () => { vista = raiz; pintar(); } })] : []),
    el('b', { textContent: titulo }), el('button', { className: 'pant-x', textContent: '✕', title: 'Apagar la pantalla', onclick: cerrar }));
  return el('div', { className: 'pant-monitor', role: 'dialog', ariaLabel: titulo }, el('div', { className: 'pant-pantalla' }, barra, el('div', { className: 'pant-cuerpo' }, contenido)), el('div', { className: 'pant-pie' }));
}

function pintar() {
  const p = $('#pantalla');
  clearInterval(tPomo); clearInterval(tTel);
  if (vista === 'telefono') { p.replaceChildren(telefono()); ctx.pedirCuadro(); return; }
  if (vista === 'juegos') { p.replaceChildren(maquina()); ctx.pedirCuadro(); return; }
  if (vista === 'recordatorios') { p.replaceChildren(recordatorios()); ctx.pedirCuadro(); return; }
  if (vista === 'diario') { p.replaceChildren(diario()); ctx.pedirCuadro(); return; }
  if (vista === 'album') { p.replaceChildren(album()); ctx.pedirCuadro(); return; }
  if (vista === 'buzon') { p.replaceChildren(buzon()); ctx.pedirCuadro(); return; }
  const r = vista === 'ajustes' ? ajustes() : vista === 'salud' ? salud() : vista === 'descargas' ? descargas() : vista === 'gaming' ? gaming() : vista === 'semana' ? semana() : vista === 'novedades' ? novedades() : vista === 'partida' ? partida() : escritorio();
  p.replaceChildren(marco(r.titulo, r.nodo, vista !== raiz)); ctx.pedirCuadro();
}

function escritorio() {
  const rs = datos.resumen || {}, dato = { memoria: rs.memoriaPct != null ? `${rs.memoriaPct} % usada` : '', papelera: rs.papeleraMb != null ? `${rs.papeleraMb} MB` : '', temporales: rs.temporalesMb != null ? `${rs.temporalesMb} MB` : '' };
  const iconos = datos.iconos.map((i) => el('button', { className: 'pant-icono', title: i.pista || i.nombre, disabled: ocupado && !!i.limpia, onclick: () => alIcono(i) },
    el('span', { className: 'e', textContent: i.emoji }), el('span', { className: 'n', textContent: i.nombre }), el('small', { textContent: dato[i.id] || '' })));
  return { titulo: '💻 ' + datos.titulo, nodo: el('div', {}, el('p', { className: 'pant-sub', textContent: 'Toca una limpieza y un compa se mete a la compu a hacerla. Nunca borro nada sin que tú lo pidas.' }), el('div', { className: 'pant-iconos' }, ...iconos)) };
}

async function alIcono(i) {
  if (i.limpia) return limpiarConMonito(i);   // tocar "Vaciar papelera" ya es el sí: la pantalla se cierra y se ve al compa trabajar
  vista = i.vista; guar = null;
  if (i.vista === 'descargas') desc = await ctx.app.zona('descargas', 'plan');
  if (i.vista === 'novedades') nov = (await ctx.app.zona('novedades', 'lista')) || [];
  if (i.vista === 'partida') { par = (await ctx.app.zona('partida', 'lista')) || {}; parSeguro = null; }
  if (i.vista === 'gaming' || i.vista === 'semana') gam = await ctx.app.zona('gaming', 'lista');
  pintar();
}

// el compa libre más cercano camina a la compu y trabaja a la vista (o se mete a la pantalla, si es la memoria) con una animación
// propia de cada limpieza (efectos-limpieza.js, guion de src/pantalla.js); al final dice cuánto limpió
async function limpiarConMonito(i) {
  if (ocupado) return; ocupado = true; cerrar();
  const a = i.anim || {}, est = ctx.estado(), ob = (est.zonas?.objetos?.[ctx.actual()] || []).find((o) => o.vista === 'compu');
  const libres = [...ctx.mascotas.values()].filter((o) => !o.dormida && !o.agarrada && !o.uso && !o.oculta), o = libres.find((x) => x.cuarto === ctx.actual()) || libres[0];
  const trabajar = async (m) => {
    const g = (await ctx.app.zona(ZONA, 'guion', i.limpia))?.guion || [], ancla = ob ? ctx.pantallaDe(ob.x, 1.1, ob.z) : { x: innerWidth / 2, y: innerHeight / 2 };
    if (m && a.modo === 'dentro') m.oculta = true;   // la memoria se arregla desde adentro: el compa se mete a la pantalla
    const [r] = await Promise.all([ctx.app.zona(ZONA, 'limpiar', i.limpia), animar({ guion: g, ancla, destino: a.destino, ms: a.ms || 4500 })]);
    if (m) { m.oculta = false; m.espera = .1; }
    ocupado = false; ctx.avisar(r?.frase || r?.error || '…'); ctx.pedirCuadro();
  };
  const ruta = o && ob ? ctx.rutaA(o.cuarto, ctx.actual()) : null;
  if (!o || !ob || !ruta) { await trabajar(null); return; }   // nadie libre o sin camino: la compu se limpia igual, sin compa
  ctx.dejar(o);
  const pos = new ctx.THREE.Vector3(ob.x, 0, ob.z + .95), plan = setTimeout(() => { if (ocupado && !o.oculta && !o.uso) trabajar(o); }, 20000);   // si no llega, se hace igual
  o.ruta = [...ruta, { pos, uso: { id: ob.id, tipo: 'zona', i: 0, mira: 0, espera: 600, emoji: a.herramienta || i.emoji }, alLlegar: () => { clearTimeout(plan); trabajar(o); } }];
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
  const cajas = g.cajas.map((c) => el('section', { className: 'pant-caja' }, ...(c.titulo ? [el('h3', { textContent: c.titulo })] : []), ...c.controles.map((x) => control(x))));
  const mas = el('button', { className: 'pant-mas', textContent: '📋 Lo menos común está en la lista clásica', onclick: () => { cerrar(); ctx.app.accion('panel', 'ajustes'); } });
  return { titulo: '⚙️ Ajustes', nodo: el('div', {}, chips, ...cajas, mas) };
}
async function poner(c, v) {
  const r = await ctx.app.zona(ZONA, 'poner', c.ruta, v);
  if (r?.error) ctx.avisar(r.error); else c.valor = r.valor;
}
function control(c, guardar = (v) => poner(c, v)) {
  if (c.tipo === 'bool') return el('label', { className: 'pant-sw' }, el('input', { type: 'checkbox', checked: !!c.valor, onchange: (e) => guardar(e.target.checked) }), el('i'), ' ' + c.texto);
  const ent = c.tipo === 'rango' ? el('input', { type: 'range', min: c.min, max: c.max, step: c.paso, value: c.valor ?? c.min, onchange: (e) => guardar(Number(e.target.value)) })
    : c.tipo === 'hora' ? el('input', { type: 'time', value: c.valor || '', onchange: (e) => e.target.value && guardar(e.target.value) })
    : el('select', { onchange: (e) => guardar(e.target.value) }, ...c.opciones.map((o) => el('option', { value: o.v, textContent: o.t, selected: String(o.v) === String(c.valor) })));
  return el('label', { className: 'pant-fila-ctl' }, c.texto + ' ', ent);
}

// ---------- Buzón: las cartas que llegaron, como sobres sobre una tabla (solo lo recibido; lo demás de "otras compus" sigue en la lista) ----------
const ICONO = { mensaje: '💌', archivo: '📦', cartita: '💖' };
const hora = (t) => new Date(t).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function buzon() {
  const sin = cartas.filter((c) => !c.leido).length;
  const tarjeta = (c) => {
    const e = el('article', { className: 'carta' + (c.leido ? '' : ' nueva'), tabIndex: 0, title: c.leido ? '' : 'Tócala para abrirla', onclick: () => abrirCarta(c, e) },
      el('span', { className: 'sobre', textContent: c.leido ? '📭' : '📬' }), el('div', { className: 'cuerpo' }, el('b', { textContent: `${ICONO[c.tipo] || '✉️'} ${c.de || 'Tus compas'}` }), el('p', { textContent: c.texto }), el('small', { textContent: hora(c.t) })));
    return e;
  };
  const lista = cartas.length ? cartas.map(tarjeta) : [el('p', { className: 'pant-sub', textContent: 'No ha llegado nada todavía. Cuando alguien te mande algo, un compa lo deja aquí.' })];
  const todo = el('button', { textContent: '📭 Marcar todo como leído', disabled: !sin, onclick: async () => { cartas = (await ctx.app.zona('buzon', 'leer'))?.cartas || cartas; pintar(); } });
  const mas = el('button', { textContent: '📞 Mandar cartas y visitas', title: 'Se hace desde el teléfono', onclick: () => abrir('telefono') });
  const barra = el('div', { className: 'pant-barra' }, el('b', { textContent: `📬 Buzón${sin ? ` · ${sin} sin leer` : ''}` }), el('button', { className: 'pant-x', textContent: '✕', title: 'Cerrar', onclick: cerrar }));
  return el('div', { className: 'pant-monitor buzon-tabla', role: 'dialog', ariaLabel: 'Buzón' }, el('div', { className: 'pant-pantalla' }, barra, el('div', { className: 'pant-cuerpo' }, ...lista, el('div', { className: 'pant-fila-botones' }, todo, mas))));
}
async function abrirCarta(c, nodo) {
  if (c.leido) return;
  c.leido = true; nodo.classList.remove('nueva'); nodo.classList.add('abriendo'); nodo.querySelector('.sobre').textContent = '📭';
  await ctx.app.zona('buzon', 'leer', [c.id]);
  setTimeout(() => pintar(), 500);
}

// ---------- Diario: un cuaderno sobre la mesita (nota nueva arriba, hojas de antes abajo) ----------
function achicarFoto(archivo) {   // máx. 1600 px, viaja como JPEG
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo), img = new Image();
    img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', .85)); };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('No pude abrir esa imagen')); };
    img.src = url;
  });
}
function diario() {
  const d = diarioDatos || { entradas: [] }, texto = el('textarea', { rows: 3, maxLength: 2000, placeholder: '¿Qué pasó hoy? Algo bonito, algo chistoso, algo para acordarnos…' });
  texto.onkeydown = (e) => e.stopPropagation();
  const previa = el('img', { className: 'diario-previa', alt: '', hidden: !foto, src: foto || '' });
  const archivo = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { foto = await achicarFoto(f); previa.src = foto; previa.hidden = false; } catch (err) { ctx.avisar(err.message + ' 😕'); } } });
  const guardar = el('button', { className: 'primario', textContent: '💞 Guardar en el diario', onclick: async (e) => {
    const t = texto.value.trim(); if (!t && !foto) { ctx.avisar('Escribe algo o elige una foto 🙂'); return; }
    e.target.disabled = true;
    const r = await ctx.app.zona('diario', 'agregar', { texto: t, foto });
    if (!r?.ok) { e.target.disabled = false; ctx.avisar((r?.error || 'No se pudo guardar') + ' 😕'); return; }
    foto = null; diarioDatos = { ...d, entradas: r.entradas }; ctx.avisar('💞 Guardado en el diario'); pintar();
  } });
  const hojas = d.entradas.length ? d.entradas.map((e) => el('article', { className: 'hoja' },
    el('small', { textContent: `${e.autorNombre || 'Alguien'} · ${hora(e.cuando)}` }),
    ...(e.foto ? [el('img', { src: e.foto, alt: '', loading: 'lazy' })] : e.fotoPendiente ? [el('p', { className: 'pant-sub', textContent: '🖼️ La foto aún viene en camino…' })] : []),
    el('p', { textContent: e.texto || '' }),
    ...(e.mia ? [el('button', { className: 'chico', textContent: '🗑', title: 'Borrar esta hoja', onclick: async () => { diarioDatos = { ...d, entradas: (await ctx.app.zona('diario', 'borrar', e.id))?.entradas || d.entradas }; pintar(); } })] : []))) : [el('p', { className: 'pant-sub', textContent: 'Todavía no hay nada. ¡Escriban lo primero! 💞' })];
  const barra = el('div', { className: 'pant-barra' }, el('b', { textContent: '📔 Nuestro diario' }), el('button', { className: 'pant-x', textContent: '✕', title: 'Cerrar', onclick: cerrar }));
  const nueva = el('div', { className: 'hoja nueva-hoja' }, texto, previa, el('div', { className: 'pant-fila-botones' }, el('button', { textContent: '🖼️ Agregar foto', onclick: () => archivo.click() }), archivo, guardar));
  const comp = d.compartido?.length ? el('p', { className: 'pant-sub', textContent: `Se comparte con: ${d.compartido.join(', ')}` }) : el('p', { className: 'pant-sub', textContent: 'Solo en esta compu (empareja otra para compartirlo).' });
  return el('div', { className: 'pant-monitor cuaderno', role: 'dialog', ariaLabel: 'Diario' }, el('div', { className: 'pant-pantalla' }, barra, el('div', { className: 'pant-cuerpo' }, comp, nueva, ...hojas)));
}

// ---------- Álbum: fotos tipo polaroid sobre el librero ----------
function album() {
  const barra = el('div', { className: 'pant-barra' }, el('b', { textContent: `📷 Álbum · ${fotos.length} foto${fotos.length === 1 ? '' : 's'}` }), el('button', { className: 'pant-x', textContent: '✕', title: 'Cerrar', onclick: cerrar }));
  const grande = el('div', { className: 'foto-grande oculto', onclick: (e) => e.currentTarget.classList.add('oculto') }, el('img', { alt: '' }));
  const polaroids = fotos.length ? fotos.map((f) => el('figure', { className: 'polaroid' },
    el('img', { src: f.url, alt: 'Foto de los compas', loading: 'lazy', onclick: () => { grande.querySelector('img').src = f.url; grande.classList.remove('oculto'); } }),
    el('figcaption', { textContent: (f.nombre.match(/foto-(\d{4})-(\d\d)-(\d\d)/) || []).slice(1).reverse().join('/') }),
    el('button', { className: 'chico', textContent: '🗑', title: 'Tirar esta foto', onclick: async () => { fotos = (await ctx.app.zona('album', 'borrar', f.nombre))?.fotos || []; pintar(); } }))) : [el('p', { className: 'pant-sub', textContent: 'Aún no hay fotos. ¡Tómales una!' })];
  const acciones = el('div', { className: 'pant-fila-botones' },
    el('button', { className: 'primario', textContent: '📸 Tomar foto ahora', onclick: () => { cerrar(); ctx.app.accion('foto'); ctx.avisar('📸 ¡Sonrían!'); } }),
    el('button', { textContent: '📂 Abrir carpeta', onclick: () => ctx.app.zona('album', 'abrir') }),
    el('button', { textContent: '✨ Stickers de mis compañeros', onclick: async () => { ctx.avisar('✨ Haciendo stickers…'); const r = await ctx.app.zona('album', 'stickers', await ctx.stickers()); ctx.avisar(r?.error || `✨ ${r.n} stickers listos en la carpeta del álbum`); } }));
  return el('div', { className: 'pant-monitor cuaderno', role: 'dialog', ariaLabel: 'Álbum' }, el('div', { className: 'pant-pantalla' }, barra, el('div', { className: 'pant-cuerpo' }, acciones, ...tuAnio(), el('div', { className: 'polaroids' }, ...polaroids)), grande));
}

// "Tu año con los compas" (resumen de diciembre; ajuste fechas.albumAnual): una hoja pegada arriba del álbum
function tuAnio() {
  const r = anual; if (!r || r.apagado || r.error) return [];
  const horas = r.minutosJugados >= 60 ? `${Math.round(r.minutosJugados / 6) / 10} h` : `${r.minutosJugados} min`;
  const dato = (e, n, t) => el('li', { textContent: `${e} ${n} · ${t}` });
  return [el('section', { className: 'pant-caja' }, el('h3', { textContent: `📖 Tu año ${r.anio} con los compas` }), r.hayDatos ? el('ul', { className: 'pant-lista' },
    dato('🍪', r.galletas, 'galletas ganadas'), dato('🖥️', r.diasEncendida, 'días con los compas en tu compu'), dato('🎮', r.minijuegos, 'veces que jugaron contigo'), dato('⏱️', horas, 'de juegos en la compu'), dato('🔥', r.racha, 'días seguidos, tu mejor racha'),
    ...(r.mejorMes ? [dato('🌟', r.mejorMes.mes, `tu mejor mes (${r.mejorMes.galletas} 🍪)`)] : []), ...r.top.map((t, i) => dato(['🥇', '🥈', '🥉'][i], t.nombre, `+${t.n} 🍪`)),
    ...(r.compas.length ? [el('li', { className: 'pant-sub', textContent: `Compas: ${r.compas.map((c) => c.nombre).join(', ')}` })] : []))
    : el('p', { className: 'pant-sub', textContent: 'Todavía no hay mucho que contar: vuelve en unos días 🙂' }))];
}

// ---------- Novedades de la versión (antes una ventanita del panel): el periódico de la compu ----------
function novedades() {
  const l = Array.isArray(nov) ? nov : [];
  return { titulo: '📰 ¿Qué hay de nuevo?', nodo: el('div', {}, ...(l.length ? l.map((n) => el('section', { className: 'pant-caja' }, el('h3', { textContent: `${n.titulo} · v${n.version}` }), el('ul', { className: 'pant-lista' }, ...n.cambios.map((c) => el('li', { textContent: c }))),
    ...(n.probar ? [el('button', { textContent: n.probar.texto, onclick: async () => { const r = await ctx.app.zona(ZONA, 'poner', n.probar.ruta, n.probar.valor); ctx.avisar(r?.error || '✨ Listo'); } })] : []))) : [el('p', { className: 'pant-sub', textContent: 'No hay novedades guardadas.' })])) };
}

// ---------- Mi partida (5.0): guardar todo en un archivo, devolverlo, o volver a una copia de antes de actualizar ----------
// Solo dibuja y pide; qué entra en la partida y cómo se restaura lo decide src/partida.js (main). Restaurar reinicia la app sola.
const fechaLinda = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('es-MX', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); };
const motivoDe = (c) => /^antes-de-restaurar/.test(c.motivo) ? 'Antes de devolver una partida' : /^antes-de-/.test(c.motivo) ? `Antes de actualizar a la ${c.motivo.slice(9)}` : 'Copia';
function partida() {
  const aviso = (t) => ctx.avisar(t);
  const resumenTxt = (r) => [r.compas != null ? `${r.compas} compa${r.compas === 1 ? '' : 's'} en casa` : '', r.galletas != null ? `${r.galletas} 🍪` : '', r.muebles != null ? `${r.muebles} muebles` : '', r.app ? `de la ${r.app}` : '', r.fecha ? `(${fechaLinda(r.fecha)})` : ''].filter(Boolean).join(' · ');
  const pedir = (tipo, valor, titulo, detalle) => { parSeguro = { tipo, valor, titulo, detalle }; pintar(); };
  const copias = par?.copias || [];
  const caja = parSeguro ? el('section', { className: 'pant-caja' }, el('h3', { textContent: '¿Seguro?' }), el('p', { className: 'pant-sub', textContent: `${parSeguro.titulo}${parSeguro.detalle ? ' — ' + parSeguro.detalle : ''}` }),
    el('p', { className: 'pant-sub', textContent: 'Antes guardo una copia de lo que tienes ahorita, y la app se reinicia sola para ponerlo.' }),
    el('div', { className: 'pant-fila-botones' },
      el('button', { className: 'primario', textContent: 'Sí, devolver', onclick: async () => { const p = parSeguro; parSeguro = null; const r = await ctx.app.zona('partida', p.tipo, p.valor); if (r?.error) { aviso(r.error); pintar(); } else aviso('💾 Devolviendo tu partida… la app se reinicia en un momento'); } }),
      el('button', { textContent: 'No, dejarlo como está', onclick: () => { parSeguro = null; pintar(); } }))) : null;
  return { titulo: '💾 Mi partida', nodo: el('div', {},
    el('p', { className: 'pant-sub', textContent: 'Tus compas, ajustes, galletas y casita caben en un solo archivo. Guárdalo en un lugar seguro (o llévalo a otra compu). Las fotos del álbum, las del diario y los modelos propios (.glb) NO van dentro porque pesan cientos de MB y harían el archivo enorme y lento: para llevarlas a otra compu copia la carpeta de fotos a mano.' }),
    ...(caja ? [caja] : []),
    el('section', { className: 'pant-caja' }, el('h3', { textContent: 'En un archivo' }), el('div', { className: 'pant-fila-botones' },
      el('button', { className: 'primario', textContent: '💾 Guardar mi partida', onclick: async () => { const r = await ctx.app.zona('partida', 'guardar'); if (r?.cancelado) return; aviso(r?.error || '💾 ¡Listo! Tu partida quedó guardada'); } }),
      el('button', { textContent: '📷 Abrir carpeta de fotos', title: 'Para copiarlas a mano a otra compu', onclick: () => ctx.app.zona('album', 'abrir') }),
      el('button', { textContent: '📂 Devolver una partida guardada', onclick: async () => { const r = await ctx.app.zona('partida', 'elegir'); if (r?.cancelado) return; if (r?.error) return aviso(r.error); pedir('restaurarArchivo', r.ruta, 'Voy a reemplazar lo de ahorita por la partida del archivo', resumenTxt(r.resumen)); } }))),
    el('section', { className: 'pant-caja' }, el('h3', { textContent: 'Copias de antes de actualizar' }),
      el('p', { className: 'pant-sub', textContent: 'Cada vez que la app se actualiza guarda sola una copia de cómo estaba todo. Si algo no te gusta, puedes volver.' }),
      ...(copias.length ? copias.map((c) => el('div', { className: 'pant-fila-botones' }, el('span', { textContent: `${motivoDe(c)} · ${fechaLinda(c.fecha)}` }),
        el('button', { textContent: 'Volver a esta', onclick: () => pedir('restaurarCopia', c.nombre, `Voy a volver a como estaba el ${fechaLinda(c.fecha)}`, c.app ? `era la versión ${c.app}` : '') }))) : [el('p', { className: 'pant-sub', textContent: 'Todavía no hay copias: aparecen en la próxima actualización.' })]))) };
}

// ---------- Recordatorios: el pizarrón de corcho del reloj (agua, estirarse, pomodoro, citas, fechas) ----------
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const valorRec = (ruta) => ruta.split('.').reduce((o, k) => o?.[k], rec);
const aplicar = (r) => { if (r?.error) { ctx.avisar(r.error); return false; } rec = r; pintar(); return true; };
const llamar = async (accion, ...args) => aplicar(await ctx.app.zona('recordatorios', accion, ...args));
function calendario() {
  const url = el('input', { type: 'text', value: cal?.url || '', placeholder: 'Pega aquí la dirección secreta (formato iCal)', spellcheck: false, autocomplete: 'off', style: 'flex:1;min-width:200px' }); url.onkeydown = (e) => e.stopPropagation();
  const c = cal?.estado || {}, texto = !cal?.activo ? 'Apagado.' : !cal.url ? 'Falta pegar la dirección de tu calendario.' : c.error ? `😕 ${c.error}` : c.ultimaBajada ? `✔ Conectado: ${c.cuantos} evento${c.cuantos === 1 ? '' : 's'}.` : 'Conectando…';
  const prox = (cal?.activo && !c.error ? c.siguientes || [] : []).slice(0, 5);
  return el('section', { className: 'nota azul ancha' }, el('h3', { textContent: '📅 Mi calendario de Google' }),
    el('div', { className: 'pant-fila-botones' }, url, el('button', { textContent: '🔄 Probar', onclick: async () => { const r = await ctx.app.zona('recordatorios', 'calendarioProbar', url.value); if (r?.error) ctx.avisar(r.error); else { cal = r; pintar(); } } })),
    el('p', { className: 'pant-sub', textContent: texto }),
    el('ul', { className: 'pant-lista' }, ...prox.map((e) => el('li', { textContent: `${e.titulo} · ${new Date(e.cuando).toLocaleString('es-MX', e.todoElDia ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}` }))));
}
function recordatorios() {
  const ctl = (c) => control({ ...c, valor: valorRec(c.ruta) }, async (v) => { const r = await ctx.app.zona('recordatorios', 'poner', c.ruta, v); if (r?.error) ctx.avisar(r.error); else rec = r; });
  const caja = (t) => rec.catalogo.find((c) => c.titulo.includes(t));
  const nota = (clase, ...h) => el('section', { className: 'nota ' + clase }, ...h);
  const sel = (op, val, id) => el('select', { id }, ...op.map(([v, t]) => el('option', { value: v, textContent: t, selected: String(v) === String(val) })));
  const dias = [[0, 'día'], ...Array.from({ length: 31 }, (_, i) => [i + 1, String(i + 1)])], meses = [[0, 'mes'], ...MESES.map((m, i) => [i + 1, m])];
  // pomodoro con cuenta regresiva
  const estadoPomo = el('span', { className: 'pant-sub' }), pomo = rec.pomodoroAhora;
  const tic = () => { if (!pomo) { estadoPomo.textContent = ''; return; } const f = Math.max(0, pomo.fin - Date.now()); estadoPomo.textContent = `${pomo.fase === 'trabajo' ? '🍅 Trabajando' : '☕ Descanso'}: faltan ${Math.floor(f / 60000)}:${String(Math.floor((f % 60000) / 1000)).padStart(2, '0')}`; };
  tic(); if (pomo) tPomo = setInterval(tic, 1000);
  // citas
  const citas = [...rec.recordatorios.citas].sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  const f = el('input', { type: 'date' }), h = el('input', { type: 'time' }), tx = el('input', { type: 'text', maxLength: 60, placeholder: '¿Qué es? (ej. dentista)' });
  for (const i of [tx]) i.onkeydown = (e) => e.stopPropagation();
  // fechas
  const cm = rec.fechas.cumple || {}, dD = sel(dias, cm.dia || 0), dM = sel(meses, cm.mes || 0), nom = el('input', { type: 'text', maxLength: 30, placeholder: 'Mi nombre', value: cm.nombre || '' });
  const eD = sel(dias, 0), eM = sel(meses, 0), eT = el('input', { type: 'text', maxLength: 40, placeholder: '¿Qué se celebra?' });
  for (const i of [nom, eT]) i.onkeydown = (e) => e.stopPropagation();
  const barra = el('div', { className: 'pant-barra' }, el('b', { textContent: '⏰ Recordatorios' }), el('button', { className: 'pant-x', textContent: '✕', title: 'Cerrar', onclick: cerrar }));
  const cuerpo = [
    ...[['agua', 'amarilla'], ['Estirarse', 'rosa']].map(([t, c]) => caja(t === 'agua' ? 'agua' : t) && nota(c, el('h3', { textContent: caja(t === 'agua' ? 'agua' : t).titulo }), ...caja(t === 'agua' ? 'agua' : t).controles.map(ctl))),
    nota('verde ancha', el('h3', { textContent: '🍅 Pomodoro' }), ...caja('Pomodoro').controles.map(ctl), el('div', { className: 'pant-fila-botones' }, el('button', { className: 'primario', textContent: pomo ? '■ Terminar' : '▶ Empezar', onclick: () => llamar('pomodoro', !pomo) }), estadoPomo)),
    nota('azul ancha', el('h3', { textContent: '📅 Citas' }), el('div', { className: 'pant-fila-botones' }, f, h, tx, el('button', { className: 'primario', textContent: 'Agregar', onclick: () => llamar('agregarCita', { fecha: f.value, hora: h.value, texto: tx.value }) })),
      el('ul', { className: 'pant-lista' }, ...(citas.length ? citas.map((c) => el('li', { textContent: `📅 ${new Date(`${c.fecha}T${c.hora}`).toLocaleString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · ${c.texto} ` }, el('button', { className: 'chico', textContent: 'Quitar', onclick: () => llamar('quitarCita', c.id) }))) : [el('li', { className: 'pant-sub', textContent: 'Sin citas por ahora' })])),
      el('p', { className: 'pant-sub', textContent: 'Te avisan 10 minutos antes y a la hora.' })),
    nota('rosa ancha', el('h3', { textContent: '🎂 Fechas especiales' }), ...caja('Fechas').controles.map(ctl),
      el('div', { className: 'pant-fila-botones' }, '🎂 Mi cumple:', dD, dM, nom, el('button', { textContent: 'Guardar', onclick: () => llamar('guardarCumple', { dia: dD.value, mes: dM.value, nombre: nom.value }) })),
      el('div', { className: 'pant-fila-botones' }, '🎉 Otra fecha:', eD, eM, eT, el('button', { textContent: 'Agregar', onclick: () => llamar('agregarFecha', { dia: eD.value, mes: eM.value, texto: eT.value }) })),
      el('ul', { className: 'pant-lista' }, ...rec.fechas.especiales.map((x, i) => el('li', { textContent: `🎉 ${x.dia} de ${MESES[x.mes - 1]} · ${x.texto} ` }, el('button', { className: 'chico', textContent: 'Quitar', onclick: () => llamar('quitarFecha', i) }))))),
    calendario(),
  ].filter(Boolean);
  return el('div', { className: 'pant-monitor corcho', role: 'dialog', ariaLabel: 'Recordatorios' }, el('div', { className: 'pant-pantalla' }, barra, el('div', { className: 'pant-cuerpo' }, el('div', { className: 'notas' }, ...cuerpo))));
}

// ---------- Descargas, modo gaming y la semana jugando (antes solo en la lista clásica) ----------
const CARPETA_EMOJI = { Fotos: '🖼️', Documentos: '📄', Instaladores: '💿', 'Música': '🎵', Videos: '🎬', Comprimidos: '🗜️', Otros: '📦' };
const tamBonito = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${Math.round(b / 1e6)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
const horasTxt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);
function descargas() {
  const d = desc || { total: 0, resumen: {}, plan: [] }, otra = async (accion, ...a) => { const r = await ctx.app.zona('descargas', accion, ...a); return r; };
  const recargar = async () => { desc = await otra('plan'); pintar(); };
  const grupos = Object.entries(d.resumen || {}).map(([c, n]) => { const ej = d.plan.filter((p) => p.destino === c).slice(0, 4).map((p) => p.nombre); return el('li', { textContent: `${CARPETA_EMOJI[c] || '📁'} ${c}: ${ej.join(', ')}${n > ej.length ? ` y ${n - ej.length} más` : ''}` }); });
  const ordenar = el('div', { className: 'pant-caja' }, el('h3', { textContent: '📥 Ordenar mis Descargas' }),
    el('p', { className: 'pant-sub', textContent: d.total ? `Hay ${d.total} archivo${d.total === 1 ? '' : 's'} suelto${d.total === 1 ? '' : 's'}. Se moverían a estas carpetas dentro de Descargas; no se borra nada y lo puedes deshacer.` : 'Todo ordenadito ✨' }),
    el('ul', { className: 'pant-lista' }, ...grupos),
    el('div', { className: 'pant-fila-botones' },
      ...(d.total ? [el('button', { className: 'primario', textContent: 'Sí, ordénalas', onclick: async (e) => { e.target.disabled = true; const r = await otra('ordenar', d.plan.map((p) => p.nombre)); ctx.avisar(r.movidos ? `📂 Listo: ${r.movidos} archivo${r.movidos === 1 ? '' : 's'} en su lugar` : 'No se movió nada 🤔'); recargar(); } })] : []),
      ...(d.deshacer ? [el('button', { textContent: '↩️ Deshacer el último orden', onclick: async () => { const r = await otra('deshacer'); ctx.avisar(r.regresados ? `↩️ Regresaron ${r.regresados} archivo${r.regresados === 1 ? '' : 's'}` : 'No había nada que regresar'); recargar(); } })] : []),
      el('button', { textContent: '📂 Abrir Descargas', onclick: () => otra('abrir') })));
  const marcas = (guar?.plan || []).map(() => el('input', { type: 'checkbox', checked: true }));
  const guardian = el('div', { className: 'pant-caja' }, el('h3', { textContent: '🧹 Lo que sobra en Descargas' }),
    ...(guar ? [el('p', { className: 'pant-sub', textContent: guar.total ? `Marca lo que quieras mandar a la Papelera (${tamBonito(guar.bytes)}). Nada se borra para siempre.` : 'No encontré duplicados ni instaladores viejos ✨' }),
      el('ul', { className: 'pant-lista' }, ...guar.plan.map((p, i) => el('li', {}, marcas[i], el('span', { textContent: ` ${p.nombre} · ${p.motivo === 'duplicado' ? '👯 duplicado' : '💿 instalador'} · ${tamBonito(p.tam)}` })))),
      ...(guar.total ? [el('button', { className: 'primario', textContent: 'Mandar a la Papelera', onclick: async (e) => { e.target.disabled = true; const r = await otra('guardianLimpiar', guar.plan.filter((_p, i) => marcas[i].checked).map((p) => p.nombre)); ctx.avisar(r.enviados ? `🗑️ ${r.enviados} en la Papelera (${tamBonito(r.bytes)})` : 'No mandé nada a la Papelera 🤔'); guar = null; pintar(); } })] : [])]
      : [el('button', { textContent: '🔎 Buscar duplicados e instaladores viejos', onclick: async () => { guar = await otra('guardianPlan'); pintar(); } })]));
  return { titulo: '📥 Descargas', nodo: el('div', {}, ordenar, guardian) };
}
function gaming() {
  const g = gam || { info: {}, juegos: [], encendido: true }, i = g.info || {};
  const min = i.activo ? Math.max(0, Math.round((Date.now() - i.desde) / 60000)) : 0, hecho = [i.plan && 'Alto rendimiento', i.prioridad && 'prioridad al juego', i.cerrados?.length && i.cerrados.join(', ') + ' en pausa'].filter(Boolean);
  const dime = async (accion, ...a) => { const r = await ctx.app.zona('gaming', accion, ...a); if (r?.aviso) ctx.avisar(r.aviso); gam = r; pintar(); };
  return { titulo: '🎮 Modo gaming', nodo: el('div', {},
    el('div', { className: 'pant-caja' }, el('h3', { textContent: i.activo ? `🎮 Jugando ${i.juego} (${min} min)${hecho.length ? ' · ' + hecho.join(' · ') : ''}` : (g.encendido ? 'Esperando a que abras un juego…' : 'Apagado (se prende en Ajustes)') }),
      ...(i.activo ? [el('button', { textContent: 'Quitar modo gaming ya', onclick: async () => { await dime('quitar'); ctx.avisar('Listo, todo regresó como estaba ✨'); } })] : [])),
    el('div', { className: 'pant-caja' }, el('h3', { textContent: '🎮 Mis juegos marcados' }),
      el('ul', { className: 'pant-lista' }, ...(g.juegos.length ? g.juegos.map((j) => el('li', { textContent: `🎮 ${j} ` }, el('button', { className: 'chico', textContent: 'Quitar', onclick: () => dime('quitarJuego', j) }))) : [el('li', { className: 'pant-sub', textContent: 'Aún no marcas ninguno; reconozco los más comunes solito.' })])),
      el('button', { textContent: '➕ Marcar un juego', onclick: () => dime('elegir') }))) };
}
function semana() {
  const s = gam?.semana; if (!s) return { titulo: '📊 Mi semana jugando', nodo: el('p', { className: 'pant-sub', textContent: 'Todavía no hay datos.' }) };
  const DC = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], DL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'], max = Math.max(60, ...s.dias);
  const barras = el('div', { style: 'display:flex;gap:8px;align-items:flex-end;height:110px;margin:8px 0' }, ...s.dias.map((m, i) => el('div', { style: 'flex:1;text-align:center', title: `${DL[i]}: ${m ? horasTxt(m) : 'nada'}` },
    el('div', { style: `height:${m ? Math.max(4, Math.round((m / max) * 90)) : 0}px;background:var(--rosa);border-radius:6px 6px 0 0;opacity:${i === s.hoy ? 1 : .7}` }), el('b', { textContent: DC[i], style: i === s.hoy ? 'color:var(--rosa)' : '' }))));
  return { titulo: '📊 Mi semana jugando', nodo: el('div', {}, el('div', { className: 'pant-caja' }, el('h3', { textContent: `${horasTxt(s.total)} esta semana` }), el('p', { className: 'pant-sub', textContent: [s.racha >= 2 && `🔥 ${s.racha} días seguidos jugando`, (s.lol.ganadas + s.lol.perdidas) && `🏆 LoL: ${s.lol.ganadas} ganada${s.lol.ganadas === 1 ? '' : 's'} · ${s.lol.perdidas} perdida${s.lol.perdidas === 1 ? '' : 's'}`].filter(Boolean).join('  ') }), barras),
    el('ul', { className: 'pant-lista' }, ...(s.juegos.length ? s.juegos.map((j) => el('li', { textContent: `🎮 ${j.juego} · ${horasTxt(j.min)}` })) : [el('li', { className: 'pant-sub', textContent: 'Esta semana todavía no hay juegos.' })]))) };
}

// ---------- Teléfono: otras compus (conectar, mandar carta, archivo o visita) sobre la mesita de la Sala de recuerdos ----------
function telefono() {
  const ul = el('ul', { className: 'pant-lista' }), para = el('select', { ariaLabel: '¿A qué compu?' }), quien = el('select', { ariaLabel: '¿Quién lo lleva?' });
  const texto = el('textarea', { rows: 2, maxLength: 500, placeholder: 'Escribe una cartita…' }); texto.onkeydown = (e) => e.stopPropagation();
  const minutos = el('select', { ariaLabel: 'Tiempo de visita' }, ...[[5, '5 minutos'], [15, '15 minutos'], [30, '30 minutos'], [60, '1 hora']].map(([v, t]) => el('option', { value: v, textContent: t, selected: v === 15 })));
  const ip = el('input', { type: 'text', placeholder: 'ej. 192.168.1.20' }); ip.onkeydown = (e) => e.stopPropagation();
  const nombre = el('input', { type: 'text', maxLength: 30, value: tel.opciones.nombreEquipo }); nombre.onkeydown = (e) => e.stopPropagation();
  const dime = async (accion, ...args) => { const r = await ctx.app.zona('telefono', accion, ...args); if (r?.error) ctx.avisar(r.error); else if (r?.aviso) ctx.avisar(r.aviso); return r; };
  const pintaEquipos = () => {
    ul.replaceChildren(...(tel.equipos.length ? tel.equipos.map((e) => el('li', {}, el('b', { textContent: `${e.ocupado ? '🔕' : e.conectado ? '🟢' : '⚪'} ${e.nombre}` }), el('span', { className: 'pant-sub', textContent: !e.emparejado ? ' cerca, sin conectar' : e.ocupado ? ' en "no molestar"' : e.conectado ? ' conectada' : ' apagada o lejos' }),
      e.emparejado ? el('button', { className: 'chico', textContent: 'Olvidar', onclick: async () => { tel = (await dime('olvidar', e.id)) || tel; pintar(); } }) : el('button', { className: 'primario chico', textContent: 'Conectar', onclick: () => dime('emparejar', e.id) })))
      : [el('li', { className: 'pant-sub', textContent: 'Buscando otras compus con Compañeros virtuales… 🔎' })]));
    const antes = para.value, antesQ = quien.value, listas = tel.equipos.filter((e) => e.emparejado);
    para.replaceChildren(...listas.map((e) => el('option', { value: e.id, textContent: `${e.nombre}${e.conectado ? '' : ' (no conectada)'}` })));
    quien.replaceChildren(...tel.compas.map((m) => el('option', { value: m.id, textContent: m.nombre })));
    if (antes) para.value = antes; if (antesQ) quien.value = antesQ;
  };
  pintaEquipos();
  tTel = setInterval(async () => { const r = await ctx.app.zona('telefono', 'lista'); if (r?.equipos) { tel = r; pintaEquipos(); } }, 4000);
  const sw = (ruta, clave, t) => el('label', { className: 'pant-sw' }, el('input', { type: 'checkbox', checked: !!tel.opciones[clave], onchange: (e) => dime('opcion', ruta, e.target.checked) }), el('i'), ' ' + t);
  const barra = el('div', { className: 'pant-barra' }, el('b', { textContent: '📞 Otras compus de la casa' }), el('button', { className: 'pant-x', textContent: '✕', title: 'Cerrar', onclick: cerrar }));
  const cuerpo = el('div', {},
    el('p', { className: 'pant-sub', textContent: 'Tus compas pueden llevar cartas, archivos y hasta irse de visita a otra compu de la casa que tenga Compañeros virtuales.' }),
    el('section', { className: 'pant-caja' }, el('h3', { textContent: 'Compus' }), ul,
      el('details', {}, el('summary', { textContent: '¿No aparece la otra compu?' }), el('p', { className: 'pant-sub', textContent: `Revisa que las dos estén en el mismo internet y con la app abierta. Si no sale, escribe aquí la dirección de la otra compu (la de esta es: ${tel.yo.ips?.join(', ') || 'sin red'}).` }),
        el('div', { className: 'pant-fila-botones' }, ip, el('button', { textContent: 'Conectar', onclick: () => ip.value.trim() && dime('emparejar', ip.value.trim()) })))),
    el('section', { className: 'pant-caja' }, el('h3', { textContent: 'Mandar algo' }),
      el('div', { className: 'pant-fila-botones' }, '¿A qué compu?', para, '¿Quién lo lleva?', quien),
      el('div', { className: 'pant-fila-botones' }, texto, el('button', { className: 'primario', textContent: '✉️ Mandar carta', onclick: async () => { const r = await dime('mensaje', para.value, quien.value, texto.value); if (r?.ok) texto.value = ''; } }),
        ...(tel.cartitas ? [el('button', { textContent: '💌 Mandar cartitas sorpresa', onclick: () => dime('cartitas', para.value) })] : [])),
      el('div', { className: 'pant-fila-botones' }, el('button', { textContent: '📦 Mandar un archivo…', onclick: () => dime('archivo', para.value, quien.value) }), 'o de visita por', minutos, el('button', { textContent: '🧳 Mandar de visita', onclick: () => dime('visita', para.value, quien.value, Number(minutos.value)) })),
      el('p', { className: 'pant-sub', textContent: 'Lo que te manden llega al buzón (Descargas › Compañeros).' })),
    el('section', { className: 'pant-caja' }, el('h3', { textContent: 'Opciones' }),
      el('div', { className: 'pant-fila-ctl' }, 'Esta compu se llama', nombre, el('button', { textContent: 'Guardar', onclick: () => dime('opcion', 'red.nombreEquipo', nombre.value) })),
      sw('red.portapapeles', 'portapapeles', 'Portapapeles compartido: lo que copies (texto) se puede pegar en la otra compu'),
      sw('red.sincronizarProgreso', 'sincronizarProgreso', 'Sincronizar el progreso con mi celular (casita y galletas; no el diario ni las fotos)'),
      sw('red.activo', 'activo', 'Usar la red de casa')));
  return el('div', { className: 'pant-monitor telefono', role: 'dialog', ariaLabel: 'Otras compus' }, el('div', { className: 'pant-pantalla' }, barra, el('div', { className: 'pant-cuerpo' }, cuerpo)), el('div', { className: 'pant-pie' }));
}

// ---------- Juegos: la maquinita arcade, un botón luminoso por juego ----------
function maquina() {
  const barra = el('div', { className: 'pant-barra' }, el('b', { textContent: '🕹️ Maquinita de juegos' }), el('button', { className: 'pant-x', textContent: '✕', title: 'Apagar la máquina', onclick: cerrar }));
  const juegos = juegosL.map((j) => el('button', { className: 'ficha-juego', onclick: () => { cerrar(); ctx.app.accion(j.id); if (j.id === 'galleta') ctx.avisar('🍪 ¡Galleta para todos!'); } },
    el('span', { className: 'e', textContent: j.emoji }), el('b', { textContent: j.nombre }), el('small', { textContent: j.texto }), el('i', { textContent: j.boton || 'Jugar' })));
  return el('div', { className: 'pant-monitor arcade', role: 'dialog', ariaLabel: 'Juegos' }, el('div', { className: 'pant-pantalla' }, barra, el('div', { className: 'pant-cuerpo' }, el('div', { className: 'fichas' }, ...juegos))), el('div', { className: 'pant-pie' }));
}
