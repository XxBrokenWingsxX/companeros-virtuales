// Ventana "Mis compañeros": todo lo que la dueña puede elegir, sin nada técnico.
import { miniatura, olvidarExterno } from './miniaturas.js';
import { pintarAdornos } from '../adornos-dibujo.js';
import { nombreRopa, ropaDe } from '../renderer/ropa-nombres.js';
import { NIVELES, NIVEL_MAX, PREMIOS, nivelDe } from '../renderer/vida.js';

const app = window.app;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (tag, props = {}, ...hijos) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of hijos.flat()) if (c != null) e.append(c instanceof Node ? c : document.createTextNode(c));
  return e;
};

let A = null, estado = {}, vida = {}, equipos = [];
const ESPECIES = ['capi', 'tibu', 'zana', 'cala', 'flan', 'yemita', 'bolita', 'serpi', 'murloc', 'mailo', 'capiScan', 'capiScan2'];
const DESCRIPCION = { capi: 'castor constructor', capiScan: 'el peluche escaneado (original)', capiScan2: 'el peluche escaneado, nuevo', tibu: 'tiburón', zana: 'zanahoria con osito', cala: 'calabaza', flan: 'Pompompurin', yemita: 'huevito con yemita', bolita: 'ballenita', serpi: 'serpiente de peluche', murloc: 'baby murloc', mailo: 'perrito manchado' };
const ACCESORIOS = [['ninguno', '🚫 Nada'], ['moño', '🎀 Moño'], ['gorrito', '🧶 Gorrito'], ['lentes', '👓 Lentes'], ['bufanda', '🧣 Bufanda'], ['orejitasGato', '🐱 Orejitas de gato'], ['sombreroJardinero', '👒 Sombrero de jardinero'], ['floresPelo', '🌸 Flores en el pelo'], ['pomPom', '🧶 Pompón']];
const CUERPO = [['ninguno', '🚫 Nada'], ['bata', '🥋 Bata']], PIES = [['ninguno', '🚫 Nada'], ['pantuflas', '🥿 Pantuflas']];
const PREMIOS_NOMBRE = { corona: '👑 Corona', capita: '🦸 Capita', alitas: '🪽 Alitas', aureola: '😇 Aureola' };
const xpDe = (id) => vida?.pets?.[id]?.xp || 0;
function barraNivel(xp) {
  const n = nivelDe(xp), desde = NIVELES[n], hasta = NIVELES[n + 1];
  const pct = hasta ? Math.round(((xp - desde) / (hasta - desde)) * 100) : 100;
  return { n, pct, falta: hasta ? hasta - xp : 0 };
}
const TAMANOS = [['chico', 'Chico'], ['mediano', 'Mediano'], ['grande', 'Grande']];
const ZONAS = [['todo', 'Todo el escritorio'], ['izquierda', 'A la izquierda'], ['centro', 'En medio'], ['derecha', 'A la derecha']];
const PERSONALIDADES = [['normal', '😊 Normal'], ['tranquilo', '😌 Tranquilo'], ['jugueton', '🤸 Juguetón'], ['dormilon', '😴 Dormilón']];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// ---------- avisos ----------
function aviso(texto) {
  const d = h('div', {}, texto);
  $('#avisos').append(d);
  setTimeout(() => d.remove(), 3500);
}

// ---------- pestañas ----------
function irA(tab) {
  if (!$(`#tab-${tab}`)) return;
  $$('#menu button[data-tab]').forEach((b) => b.classList.toggle('activo', b.dataset.tab === tab));
  $$('.tab').forEach((t) => t.classList.toggle('visible', t.id === `tab-${tab}`));
  if (tab === 'album') pintarAlbum();
  if (tab === 'red') pintarRed();
  if (tab === 'compu') { revisarCompu(true); app.gaming.info().then(pintarGaming); pintarOrden(); app.gaming.semana().then(pintarSemana); }
  if (tab === 'recordatorios') app.calendario.estado().then(pintarCalendario);
  if (tab === 'diario') pintarDiario();
}
$$('#menu button[data-tab]').forEach((b) => b.addEventListener('click', () => irA(b.dataset.tab)));

// ---------- controles conectados a una "ruta" de los ajustes ----------
const leer = (ruta) => ruta.split('.').reduce((o, k) => o?.[k], A);
async function poner(ruta, valor) { A = await app.poner(ruta, valor); }

function enlazarControles() {
  for (const el of $$('[data-ruta]')) {
    const ruta = el.dataset.ruta, v = leer(ruta);
    if (el.type === 'checkbox') el.checked = !!v;
    else if (document.activeElement !== el) el.value = v ?? '';
    if (el.dataset.enlazado) continue;
    el.dataset.enlazado = '1';
    el.addEventListener('change', () => {
      let val = el.type === 'checkbox' ? el.checked : el.value;
      if ('num' in el.dataset) val = Number(val);
      poner(ruta, val);
    });
  }
}

// ---------- Ajustes por grupos (3.4.0) ----------
function irAGrupo(g) {
  $$('#ajustes-chips button').forEach((b) => b.classList.toggle('activo', b.dataset.grupo === g));
  $$('#tab-ajustes .grupo').forEach((d) => d.classList.toggle('visible', d.dataset.grupo === g));
  try { localStorage.setItem('ajustes-grupo', g); } catch {}
}
$$('#ajustes-chips button').forEach((b) => b.addEventListener('click', () => irAGrupo(b.dataset.grupo)));
try { const g = localStorage.getItem('ajustes-grupo'); if (g && $(`#ajustes-chips [data-grupo="${g}"]`)) irAGrupo(g); } catch {}
$$('[data-ir]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); irA(a.dataset.ir); }));
// botones con varias opciones (poca / normal / mucha)
function pintarSegmentados() {
  for (const seg of $$('.segmentado')) {
    const ruta = seg.dataset.seg, v = leer(ruta);
    for (const b of $$('button', seg)) {
      b.classList.toggle('on', b.dataset.valor === v);
      if (!b.dataset.enlazado) { b.dataset.enlazado = '1'; b.addEventListener('click', () => poner(ruta, b.dataset.valor)); }
    }
  }
  $('#hab-lista')?.classList.toggle('apagado', A?.habitat?.activo === false);
}
// "Lo que ven ahorita": se refresca mientras el grupo está a la vista
async function pintarVivo() {
  const ul = $('#hab-vivo-lista');
  if (!ul || !ul.offsetParent) return;
  let e; try { e = await app.habitatEstado(); } catch { return; }
  const li = (t, peque) => `<li>${t}${peque ? `<small>${peque}</small>` : ''}</li>`;
  const lista = [];
  if (!e.activo) lista.push(li('💤 Apagaste "Viven en tu PC": los compas no miran nada.'));
  else {
    if (e.cpu == null) lista.push(li('🌡️ Todavía no tengo ninguna lectura de la compu', 'Dame unos segundos.'));
    else lista.push(li(`🌡️ Procesador ${Math.round(e.cpu)}% · memoria ${e.ram == null ? '?' : Math.round(e.ram)}% · disco ${Math.round(e.disco || 0)}%`, 'Se asustan o sudan cuando pasan de 85–95%; con todo tranquilo se echan a descansar.'));
    const v = e.ventanasUsables;
    lista.push(li(v ? `🪟 ${v} ventana${v === 1 ? '' : 's'} donde pueden subirse` : '🪟 Ninguna ventana donde subirse', v ? '' : 'Solo cuentan las ventanas que NO están maximizadas y que son lo bastante grandes. Si todo lo tienes a pantalla completa, no hay dónde subirse.'));
    lista.push(li(e.app ? `💬 Programa al frente: ${e.app}` : '💬 Aún no han visto qué programa tienes al frente', 'Solo ven el nombre del programa, nunca el contenido.'));
    if (e.minutos) lista.push(li(`🕗 Llevas ${e.minutos} min usando la compu sin parar`));
    if (e.callados) lista.push(li(`🤫 Ahorita están calladitos: ${e.callados}`));
  }
  ul.innerHTML = lista.join('');
}
setInterval(() => { if (!document.hidden) pintarVivo(); }, 3000); setTimeout(pintarVivo, 600);
$$('#ajustes-chips button').forEach((b) => b.addEventListener('click', () => setTimeout(pintarVivo, 100)));

// "Ver cómo se ve": los compañeros enseñan cada cosa sin esperar a que pase
$$('[data-probar]').forEach((b) => b.addEventListener('click', () => { app.accion('habitat', { tipo: 'probar', que: b.dataset.probar }); aviso('👀 ¡Mira a tus compañeros!'); }));

// ---------- barra rápida ----------
function pintarRapidas() {
  const rf = $('#ritmo-fuente'); if (rf) rf.textContent = estado.ritmoFuente === 'real' ? '· ahora: ritmo real 🎵' : estado.ritmoFuente === 'estimado' ? '· ahora: ritmo estimado' : '';
  $('#btn-esconder').textContent = estado.escondidos ? '👀 Mostrar a todos' : '🙈 Esconder a todos';
  const dnd = estado.noMolestar?.manual || estado.noMolestar?.horario;
  $('#btn-dnd').classList.toggle('on', !!A?.noMolestar.manual);
  $('#btn-dnd').textContent = A?.noMolestar.manual ? '🌙 No molestar: sí' : dnd ? '🌙 No molestar (por horario)' : '🌙 No molestar';
  $('#btn-pomodoro').textContent = estado.pomodoro ? '■ Terminar' : '▶ Empezar';
  pintarPomodoro();
}
$('#btn-esconder').onclick = () => app.accion('esconder', !estado.escondidos);
$('#btn-dnd').onclick = () => poner('noMolestar.manual', !A.noMolestar.manual);
$('#btn-foto').onclick = () => { app.accion('foto'); aviso('📸 ¡Sonrían!'); };
$('#btn-foto2').onclick = () => { app.accion('foto'); aviso('📸 ¡Sonrían!'); setTimeout(pintarAlbum, 2500); };
$('#btn-fiesta').onclick = () => app.accion('party');
$('#btn-cuarto').onclick = () => app.accion('cuarto');

// ---------- Mis compañeros ----------
async function pintarMascotas() {
  const cont = $('#tarjetas');
  const lista = A.mascotas.filter((m) => SPECIES[m.kind]);
  // reusamos tarjetas para que no parpadeen
  const vistas = new Set();
  for (const m of lista) {
    vistas.add(m.id);
    let t = cont.querySelector(`[data-id="${m.id}"]`);
    if (!t) {
      t = h('div', { class: 'tarjeta', 'data-id': m.id },
        h('label', { class: 'interruptor switch', title: 'Mostrar en el escritorio' }, h('input', { type: 'checkbox', onchange: (e) => cambiarMascota(m.id, { activo: e.target.checked }) }), h('i')),
        h('div', { class: 'foto' }, h('img', { alt: '' })),
        h('div', { class: 'nombre' }),
        h('div', { class: 'especie' }),
        h('div', { class: 'nivel' }, h('span', { class: 'num' }), h('div', { class: 'barra' }, h('i'))),
        h('label', { class: 'interruptor encasa' }, h('input', { type: 'checkbox', onchange: (e) => cambiarMascota(m.id, { enCasa: e.target.checked }) }), h('i'), ' 🏠 En la casita'),
        h('div', { class: 'acciones' },
          h('button', { onclick: () => personalizar(m.id) }, '✏️ Cambiar'),
          h('button', { class: 'llamar', onclick: () => app.accion('llamar', m.id), title: 'Que brinque para encontrarla' }, '📣'),
          h('button', { onclick: () => otroIgual(m.id), title: 'Adoptar otro igual' }, '➕')));
      cont.append(t);
    }
    t.classList.toggle('activa', m.activo);
    $('input', t).checked = m.activo;
    $('.encasa input', t).checked = m.enCasa ?? m.activo;
    $('.nombre', t).textContent = m.nombre;
    const desc = DESCRIPCION[m.kind] || (SPECIES[m.kind]?.ext ? 'compa con modelo propio' : '');
    $('.especie', t).textContent = desc.charAt(0).toUpperCase() + desc.slice(1);
    $('.llamar', t).disabled = !m.activo;
    const b = barraNivel(xpDe(m.id));
    $('.nivel .num', t).textContent = `⭐ Nivel ${b.n}`;
    $('.nivel', t).title = b.falta ? `Le faltan ${b.falta} puntos para el nivel ${b.n + 1}` : '¡Nivel máximo!';
    $('.nivel .barra i', t).style.width = b.pct + '%';
    const img = $('img', t), clave = m.kind + ropaDe(m);
    if (img.dataset.clave !== clave) { img.dataset.clave = clave; miniatura(m.kind, ropaDe(m)).then((u) => { img.src = u; }); }
  }
  for (const t of $$('.tarjeta', cont)) if (!vistas.has(t.dataset.id)) t.remove();
  // catálogo para adoptar
  const cat = $('#catalogo');
  const todas = [...ESPECIES, ...Object.keys(SPECIES).filter((k) => SPECIES[k].ext)];
  if (cat.dataset.clave !== todas.join()) {
    cat.dataset.clave = todas.join(); cat.replaceChildren();
    for (const k of todas) {
      const img = h('img', { alt: '' });
      miniatura(k).then((u) => { img.src = u; });
      cat.append(h('button', { onclick: async () => { await app.nuevaMascota(k); aviso(`¡Llegó ${SPECIES[k].nombre}! 🎉`); } }, img, SPECIES[k].nombre));
    }
  }
}

async function cambiarMascota(id, cambios) {
  const lista = A.mascotas.map((m) => (m.id === id ? { ...m, ...cambios } : m));
  await poner('mascotas', lista);
}

async function otroIgual(id) {
  const m = A.mascotas.find((x) => x.id === id);
  const iguales = A.mascotas.filter((x) => x.kind === m.kind).length;
  await app.nuevaMascota(m.kind, { nombre: `${SPECIES[m.kind].nombre} ${iguales + 1}`, tam: m.tam, accesorio: m.accesorio, cuerpo: m.cuerpo, pies: m.pies, personalidad: m.personalidad });   // el premio no se hereda: cada una gana el suyo
  aviso(`¡Llegó otro ${SPECIES[m.kind].nombre}! 🎉`);
}

// ---------- ventanitas ----------
function abrirModal(...contenido) {
  const v = $('#modal-contenido');
  v.replaceChildren(...contenido);
  $('#modal').classList.remove('oculto');
}
function cerrarModal() { $('#modal').classList.add('oculto'); }
$('#modal').addEventListener('mousedown', (e) => { if (e.target.id === 'modal' && !$('#modal').dataset.fijo) cerrarModal(); });

function opciones(lista, actual, alElegir) {
  const cont = h('div', { class: 'opciones' });
  for (const [v, t] of lista) {
    const b = h('button', { class: v === actual ? 'elegido' : '', onclick: () => { $$('button', cont).forEach((x) => x.classList.remove('elegido')); b.classList.add('elegido'); alElegir(v); } }, t);
    cont.append(b);
  }
  return cont;
}

// lista de prendas que trae puesta ahora (disfraces, clima, premios…), cada una con su interruptor para quitarla
function cajaRopaPuesta(m, puestas, alCambiar) {
  m.quitar = [...(m.quitar || [])];
  const claves = [...new Set([...puestas, ...m.quitar])];
  const caja = h('div', { class: 'ropa-puesta' });
  const pintar = () => {
    caja.replaceChildren();
    if (!claves.length) caja.append(h('div', { class: 'pista' }, 'Ahorita no trae nada puesto.'));
    for (const k of claves) {
      const quitada = m.quitar.includes(k), fuera = !puestas.includes(k);
      caja.append(h('label', { class: 'interruptor' },
        h('input', { type: 'checkbox', 'data-ropa': k, checked: !quitada, onchange: (e) => { m.quitar = e.target.checked ? m.quitar.filter((x) => x !== k) : [...m.quitar, k]; alCambiar(); } }),
        h('i'), ` ${nombreRopa(k)}`, fuera ? h('small', { class: 'pista' }, ' (ahorita no la trae, pero está quitada)') : null));
    }
    if (claves.length) caja.append(h('div', { class: 'fila' },
      h('button', { class: 'suave chico', 'data-ropa-todo': 'quitar', onclick: () => { m.quitar = [...claves]; alCambiar(); pintar(); } }, 'Quitarle todo'),
      h('button', { class: 'suave chico', 'data-ropa-todo': 'poner', onclick: () => { m.quitar = []; alCambiar(); pintar(); } }, 'Dejar que se vista sola')));
  };
  pintar();
  return caja;
}

async function personalizar(id) {
  const m = { ...A.mascotas.find((x) => x.id === id) };
  const puestas = (await app.ropaActual().catch(() => ({})))?.[id] || [];
  const previa = h('img', { alt: '' });
  const actualizarPrevia = () => miniatura(m.kind, ropaDe(m)).then((u) => { previa.src = u; });
  const xp = xpDe(id), nv = nivelDe(xp);
  const premios = [['ninguno', '🚫 Nada'], ...Object.entries(PREMIOS).map(([n, k]) => [k, nv >= +n ? PREMIOS_NOMBRE[k] : `🔒 ${PREMIOS_NOMBRE[k]} (nivel ${n})`, nv < +n])];
  const cajaPremios = opciones(premios.map(([v, t]) => [v, t]), m.premio || 'ninguno', (v) => { m.premio = v; actualizarPrevia(); });
  premios.forEach(([, , bloqueado], i) => { if (bloqueado) cajaPremios.children[i].disabled = true; });
  const b = barraNivel(xp);
  actualizarPrevia();
  const nombre = h('input', { type: 'text', value: m.nombre, maxlength: 20, oninput: (e) => { m.nombre = e.target.value; } });
  const volumen = h('input', { type: 'range', min: 0, max: 100, value: m.volumen, oninput: (e) => { m.volumen = Number(e.target.value); } });
  abrirModal(
    h('h2', {}, `✏️ ${m.nombre}`),
    h('div', { class: 'vista' },
      h('div', { class: 'previa' }, previa),
      h('div', {}, h('label', {}, 'Nombre ', nombre), h('div', { class: 'pista' }, `Es un${m.kind === 'zana' || m.kind === 'cala' || m.kind === 'bolita' || m.kind === 'serpi' ? 'a' : ''} ${DESCRIPCION[m.kind] || 'compa con modelo propio'}.`))),
    h('div', { class: 'nivel grande' }, h('span', { class: 'num' }, `⭐ Nivel ${b.n}`), h('div', { class: 'barra' }, h('i', { style: `width:${b.pct}%` })),
      h('span', { class: 'pista' }, b.falta ? `Le faltan ${b.falta} puntos. Gana puntos jugando, comiendo y con cariño.` : '¡Llegó al nivel máximo! 🏆')),
    h('h3', {}, 'Ropa'), opciones(ACCESORIOS, m.accesorio, (v) => { m.accesorio = v; actualizarPrevia(); }),
    h('h3', {}, 'En el cuerpo'), opciones(CUERPO, m.cuerpo || 'ninguno', (v) => { m.cuerpo = v; actualizarPrevia(); }),
    h('h3', {}, 'En los pies'), opciones(PIES, m.pies || 'ninguno', (v) => { m.pies = v; actualizarPrevia(); }),
    h('h3', {}, 'Lo que trae puesto ahora'),
    h('div', { class: 'pista' }, 'Apaga la prenda que no quieras ver (disfraz de Navidad, ropa del clima, premios…). Se queda quitada hasta que la vuelvas a prender.'),
    cajaRopaPuesta(m, puestas, actualizarPrevia),
    h('h3', {}, 'Premios por nivel'), cajaPremios,
    h('h3', {}, 'Tamaño'), opciones(TAMANOS, m.tam, (v) => { m.tam = v; }),
    h('h3', {}, '¿Dónde vive?'), opciones(ZONAS, m.zona, (v) => { m.zona = v; }),
    h('h3', {}, 'Personalidad'), opciones(PERSONALIDADES, m.personalidad, (v) => { m.personalidad = v; }),
    h('label', {}, 'Volumen de sus soniditos ', volumen),
    h('div', { class: 'pie' },
      h('button', { class: 'peligro', onclick: async () => {
        if (!confirm(`¿Seguro que quieres despedirte de ${m.nombre}? Puedes adoptar otro cuando quieras.`)) return;
        await poner('mascotas', A.mascotas.filter((x) => x.id !== id)); cerrarModal();
      } }, 'Despedirme'),
      h('div', { style: 'flex:1' }),
      h('button', { class: 'suave', onclick: cerrarModal }, 'Cancelar'),
      h('button', { class: 'primario', onclick: async () => { m.nombre = m.nombre.trim() || SPECIES[m.kind].nombre; await cambiarMascota(id, m); cerrarModal(); aviso('¡Guardado! ✨'); } }, 'Guardar')));
  nombre.focus();
}

// ---------- modelos propios (.glb) ----------
let modelosExt = [];
const GIROS = [[0, 'De frente'], [90, 'Mira a la derecha'], [180, 'De espaldas'], [270, 'Mira a la izquierda']];
function ponerModelos(lista) {
  const cambiados = modelosExt.filter((v) => { const n = lista.find((x) => x.id === v.id); return !n || JSON.stringify(n) !== JSON.stringify(v); });
  for (const v of cambiados) olvidarExterno('ext_' + v.id);
  modelosExt = lista || [];
  registrarModelosExternos(modelosExt);
  pintarModelos(); if (A) pintarMascotas();
}
function pintarModelos() {
  const cont = $('#modelos-lista'); if (!cont) return;
  cont.replaceChildren();
  if (!modelosExt.length) cont.append(h('div', { class: 'pista' }, 'Todavía no has cargado ninguno.'));
  for (const m of modelosExt) {
    const img = h('img', { alt: '' }); miniatura('ext_' + m.id).then((u) => { img.src = u; }).catch(() => {});
    const nombre = h('input', { type: 'text', maxlength: 24, value: m.nombre, 'data-modelo-nombre': m.id, onchange: (e) => app.modelos.editar(m.id, { nombre: e.target.value }) });
    const giro = h('select', { 'data-modelo-giro': m.id, onchange: (e) => app.modelos.editar(m.id, { giro: Number(e.target.value) }) }, GIROS.map(([v, t]) => h('option', { value: v, selected: v === m.giro }, t)));
    cont.append(h('div', { class: 'modelo-fila', 'data-modelo': m.id }, img,
      h('label', {}, 'Nombre ', nombre), m.tipo === 'sprite' ? h('span', { class: 'pista' }, '🖼️ Imagen 2D') : h('label', {}, '¿Hacia dónde mira? ', giro),
      h('button', { class: 'primario chico', onclick: async () => { await app.nuevaMascota('ext_' + m.id, { nombre: m.nombre }); aviso(`¡Llegó ${m.nombre}! 🎉`); } }, '➕ Adoptar'),
      h('button', { class: 'peligro chico', onclick: async () => { if (confirm(`¿Quitar el modelo "${m.nombre}" de esta compu? También se despiden los compas que lo usan.`)) await app.modelos.quitar(m.id); } }, 'Quitar')));
  }
}
$('#modelos-agregar')?.addEventListener('click', async () => {
  const r = await app.modelos.importar();
  if (r.nuevos.length) aviso(`¡Listo! Cargué ${r.nuevos.length} modelo${r.nuevos.length > 1 ? 's' : ''} 🧸`);
  if (r.errores.length) aviso(`No pude cargar ${r.errores.map((e) => e.archivo).join(', ')}: ${r.errores[0].error}`);
});

// ---------- recordatorios ----------
function llenarFechas(dia, mes) {
  dia.replaceChildren(h('option', { value: 0 }, 'día'), ...Array.from({ length: 31 }, (_, i) => h('option', { value: i + 1 }, i + 1)));
  mes.replaceChildren(h('option', { value: 0 }, 'mes'), ...MESES.map((n, i) => h('option', { value: i + 1 }, n)));
}
llenarFechas($('#cumple-dia'), $('#cumple-mes'));
llenarFechas($('#fecha-dia'), $('#fecha-mes'));

function pintarRecordatorios() {
  const ul = $('#citas');
  const citas = [...A.recordatorios.citas].sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  ul.replaceChildren(...citas.map((c) => h('li', {}, '📅', h('b', {}, new Date(`${c.fecha}T${c.hora}`).toLocaleString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })), h('span', { class: 'relleno' }, c.texto),
    h('button', { onclick: () => poner('recordatorios.citas', A.recordatorios.citas.filter((x) => x.id !== c.id)) }, 'Quitar'))));
  if (!citas.length) ul.append(h('li', { class: 'pista' }, 'Sin citas por ahora'));
  const c = A.fechas.cumple;
  if (document.activeElement?.closest?.('#tab-recordatorios .fila') == null) {
    $('#cumple-dia').value = c.dia || 0; $('#cumple-mes').value = c.mes || 0; $('#cumple-nombre').value = c.nombre || '';
  }
  $('#fechas').replaceChildren(...A.fechas.especiales.map((f, i) => h('li', {}, '🎉', h('b', {}, `${f.dia} de ${MESES[f.mes - 1]}`), h('span', { class: 'relleno' }, f.texto),
    h('button', { onclick: () => poner('fechas.especiales', A.fechas.especiales.filter((_, j) => j !== i)) }, 'Quitar'))));
}
$('#btn-cita').onclick = () => {
  const fecha = $('#cita-fecha').value, hora = $('#cita-hora').value, texto = $('#cita-texto').value.trim();
  if (!fecha || !hora || !texto) { aviso('Pon la fecha, la hora y qué es 🙂'); return; }
  poner('recordatorios.citas', [...A.recordatorios.citas, { id: Date.now().toString(36), fecha, hora, texto }]);
  $('#cita-texto').value = '';
  aviso('📅 ¡Anotado!');
};
$('#btn-cumple').onclick = () => { poner('fechas.cumple', { dia: Number($('#cumple-dia').value), mes: Number($('#cumple-mes').value), nombre: $('#cumple-nombre').value.trim() }); aviso('🎂 ¡Guardado!'); };
$('#btn-fecha').onclick = () => {
  const dia = Number($('#fecha-dia').value), mes = Number($('#fecha-mes').value), texto = $('#fecha-texto').value.trim();
  if (!dia || !mes || !texto) { aviso('Elige el día, el mes y qué se celebra 🙂'); return; }
  poner('fechas.especiales', [...A.fechas.especiales, { dia, mes, texto }]);
  $('#fecha-texto').value = '';
};
$('#btn-pomodoro').onclick = () => app.accion('pomodoro', !estado.pomodoro);
let timerPomodoro = null;
function pintarPomodoro() {
  clearInterval(timerPomodoro);
  const el = $('#pomodoro-estado');
  const p = estado.pomodoro;
  if (!p) { el.textContent = ''; return; }
  const tic = () => { const f = Math.max(0, p.fin - Date.now()); el.textContent = `${p.fase === 'trabajo' ? '🍅 Trabajando' : '☕ Descanso'}: faltan ${Math.floor(f / 60000)}:${String(Math.floor((f % 60000) / 1000)).padStart(2, '0')}`; };
  tic(); timerPomodoro = setInterval(tic, 1000);
}

// ---------- red de casa ----------
async function pintarRed() {
  equipos = await app.red.lista();
  const yo = await app.red.yo();
  $('#mis-ips').textContent = yo.ips?.join(', ') || 'sin red';
  if (document.activeElement !== $('#nombre-equipo')) $('#nombre-equipo').value = A.red.nombreEquipo || '';
  const ul = $('#equipos');
  ul.replaceChildren(...equipos.map((e) => h('li', {},
    h('i', { class: 'punto ' + (e.ocupado ? 'ocupado' : e.conectado ? 'on' : '') }),
    h('b', {}, e.nombre),
    h('span', { class: 'relleno pista' }, !e.emparejado ? 'cerca, sin conectar' : e.ocupado ? 'en "no molestar"' : e.conectado ? 'conectada' : 'apagada o lejos'),
    e.emparejado ? h('button', { onclick: () => { if (confirm(`¿Desconectar de ${e.nombre}? Tendrán que volver a emparejarse.`)) app.red.olvidar(e.id); } }, 'Olvidar')
      : h('button', { class: 'primario', onclick: () => { app.red.emparejar(e.id); aviso('Conectando…'); } }, 'Conectar'))));
  if (!equipos.length) ul.append(h('li', { class: 'pista' }, 'Buscando otras compus con Compañeros virtuales… 🔎'));
  // a quién mandar y quién lo lleva
  const para = $('#env-para'), antes = para.value;
  const listas = equipos.filter((e) => e.emparejado);
  para.replaceChildren(...listas.map((e) => h('option', { value: e.id }, `${e.nombre}${e.conectado ? '' : ' (no conectada)'}`)));
  if (antes) para.value = antes;
  const mas = $('#env-mascota'), antesM = mas.value;
  mas.replaceChildren(...A.mascotas.filter((m) => m.activo).map((m) => h('option', { value: m.id }, m.nombre)));
  if (antesM) mas.value = antesM;
  $('#caja-enviar').style.opacity = listas.length ? 1 : 0.5;
}

function datosEnvio() {
  const para = $('#env-para').value, m = A.mascotas.find((x) => x.id === $('#env-mascota').value);
  if (!para) { aviso('Primero conecta otra compu 🏡'); return null; }
  if (!m) { aviso('Activa una mascota para que lo lleve 🐾'); return null; }
  return { para, mascota: { id: m.id, kind: m.kind, nombre: m.nombre, accesorio: m.accesorio, cuerpo: m.cuerpo, pies: m.pies, tam: m.tam } };
}
$('#btn-carta').onclick = async () => {
  const d = datosEnvio(); const texto = $('#env-texto').value.trim();
  if (!d) return;
  if (!texto) { aviso('Escribe algo en la carta ✉️'); return; }
  if (await app.red.mensaje({ ...d, texto })) { $('#env-texto').value = ''; aviso(`✉️ ${d.mascota.nombre} va en camino`); }
};
$('#btn-cartitas').onclick = async () => {
  const para = $('#env-para').value;
  if (!para) { aviso('Primero conecta otra compu 🏡'); return; }
  const r = await app.red.cartitas({ para });
  if (r.ok) aviso(`💌 Mandando ${r.n} cartitas… te aviso cuando lleguen`);
};
app.red.cartitas({}).then((r) => { $('#btn-cartitas').hidden = !r.n; });
$('#btn-archivo').onclick = async () => { const d = datosEnvio(); if (d) enviarArchivos(d, null); };
$('#btn-visita').onclick = async () => {
  const d = datosEnvio(); if (!d) return;
  if (await app.red.visita({ ...d, minutos: Number($('#env-minutos').value) })) aviso(`🧳 ${d.mascota.nombre} se fue de visita`);
};
async function enviarArchivos(d, rutas) {
  const r = await app.red.archivo({ ...d, rutas });
  if (r?.length) aviso(`📦 ${d.mascota.nombre} lleva ${r.length === 1 ? r[0].nombre : r.length + ' archivos'}`);
}
const zona = $('#soltar');
zona.addEventListener('dragover', (e) => { e.preventDefault(); zona.classList.add('encima'); });
zona.addEventListener('dragleave', () => zona.classList.remove('encima'));
zona.addEventListener('drop', (e) => {
  e.preventDefault(); zona.classList.remove('encima');
  const d = datosEnvio(); if (!d) return;
  const rutas = [...e.dataTransfer.files].map((f) => app.rutaDe(f)).filter(Boolean);
  if (rutas.length) enviarArchivos(d, rutas);
});
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => e.preventDefault());
$('#btn-ip').onclick = () => { const ip = $('#ip-manual').value.trim(); if (ip) { app.red.emparejar(ip); aviso('Conectando…'); } };
// 4.14: buzón con "sin leer": insignia en el menú, lo nuevo resaltado, y se marca como leído al abrirlo
function ponerInsignia(n) {
  const i = $('#insignia-buzon'); i.hidden = !n; i.textContent = n > 99 ? '99+' : String(n);
  $('#buzon-cuenta').textContent = n ? `(${n} ${n === 1 ? 'nuevo' : 'nuevos'})` : '';
  $('#buzon-leidos').hidden = !n;
}
async function pintarBuzon() {
  const l = await app.buzon(), icono = { mensaje: '✉️', archivo: '📦', cartita: '' };
  $('#buzon-lista').replaceChildren(...(l.length ? l.map((x) => h('p', { class: x.leido ? '' : 'buzon-nuevo' }, h('small', { class: 'pista' }, `${new Date(x.t).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}${x.de ? ' · ' + x.de : ''}${x.leido ? '' : ' · nuevo'}`), h('br'), `${icono[x.tipo] ?? ''} ${x.texto}`)) : [h('p', { class: 'pista' }, 'Todavía no hay nada aquí.')]));
  return l.some((x) => !x.leido);
}
$('#buzon').ontoggle = async () => {
  if (!$('#buzon').open) return;
  if (await pintarBuzon()) setTimeout(() => $('#buzon').open && app.buzonLeer(), 2500);   // lo nuevo se ve resaltado un ratito y luego queda como leído
};
$('#buzon-leidos').onclick = async () => { await app.buzonLeer(); if ($('#buzon').open) pintarBuzon(); };
app.buzon().then((l) => ponerInsignia(l.filter((x) => !x.leido).length));
app.on.buzon(({ nuevos }) => { ponerInsignia(nuevos); if ($('#buzon').open) pintarBuzon(); });
$('#btn-recibidos').onclick = (e) => { e.preventDefault(); app.abrirDescargas(); };
$('#nombre-equipo').addEventListener('change', (e) => { poner('red.nombreEquipo', e.target.value.trim() || 'Mi compu'); aviso('Nombre guardado. Las otras compus lo verán la próxima vez que se conecten.'); });

const progresos = new Map();
app.on.progreso((d) => {
  progresos.set(d.fid, d);
  if (d.hecho >= d.tam) setTimeout(() => { progresos.delete(d.fid); pintarProgresos(); }, 3000);
  pintarProgresos();
});
function pintarProgresos() {
  $('#progresos').replaceChildren(...[...progresos.values()].map((d) => h('div', {},
    h('div', { class: 'pista' }, `${d.sentido === 'sale' ? '📤' : '📥'} ${d.nombre} · ${Math.round((d.hecho / (d.tam || 1)) * 100)}%`),
    h('div', { class: 'progreso' }, h('div', { style: `width:${(d.hecho / (d.tam || 1)) * 100}%` })))));
}

app.on.equipos(() => { if ($('#tab-red').classList.contains('visible')) pintarRed(); });
app.on.emparejar((d) => {
  $('#modal').dataset.fijo = '1';
  irA('red');
  abrirModal(
    h('h2', {}, '🤝 Conectar con ' + d.nombre),
    h('p', {}, d.pidio ? `${d.nombre} quiere conectarse con esta compu. ¿Ves este mismo número en su pantalla?` : `Revisa que en la pantalla de ${d.nombre} aparezca este mismo número:`),
    h('div', { class: 'codigo' }, d.codigo),
    h('p', { class: 'pista' }, 'Si los números son iguales, dale "Sí, coinciden" en las dos compus. Así nadie más se puede colar.'),
    h('div', { class: 'pie' },
      h('button', { class: 'suave', onclick: () => { app.red.confirmar(false); cerrarModal(); delete $('#modal').dataset.fijo; } }, 'No coinciden'),
      h('button', { class: 'primario', onclick: (e) => { app.red.confirmar(true); e.target.disabled = true; e.target.textContent = 'Esperando a la otra compu…'; } }, 'Sí, coinciden')));
});
app.on.emparejado((d) => {
  delete $('#modal').dataset.fijo;
  cerrarModal();
  aviso(d.ok ? `🤝 ¡Listo! Ya están conectadas con ${d.nombre}` : 'No se conectaron. Pueden intentarlo otra vez.');
  pintarRed();
});

// ---------- juegos y notas ----------
$('#btn-escondidas').onclick = () => app.accion('escondidas');
$('#btn-carreras').onclick = () => app.accion('carreras');
for (const j of ['parejas', 'simon', 'vasitos', 'estrellitas', 'pesca']) $('#btn-' + j).onclick = () => app.accion(j);
$('#btn-galleta').onclick = () => app.accion('galleta');
function pintarNotas() {
  const sel = $('#nota-mascota'), antes = sel.value;
  sel.replaceChildren(h('option', { value: '' }, 'Pegada en el escritorio'), ...A.mascotas.filter((m) => m.activo).map((m) => h('option', { value: m.id }, `La sostiene ${m.nombre}`)));
  sel.value = antes;
  $('#notas').replaceChildren(...A.notas.map((n) => h('li', {}, '📝', h('span', { class: 'relleno' }, n.texto),
    h('button', { onclick: () => poner('notas', A.notas.filter((x) => x.id !== n.id)) }, 'Quitar'))));
}
$('#btn-nota').onclick = () => {
  const texto = $('#nota-texto').value.trim();
  if (!texto) { aviso('Escribe la nota primero 📝'); return; }
  const n = A.notas.length;
  poner('notas', [...A.notas, { id: Date.now().toString(36), texto, color: $('#nota-color').value, mascotaId: $('#nota-mascota').value || null, x: 0.62 + (n % 3) * 0.1, y: 0.12 + (n % 4) * 0.08 }]);
  $('#nota-texto').value = '';
  aviso('📝 ¡Pegada!');
};

// ---------- Mi compu ----------
const GB = (b) => (b / 1e9).toFixed(b >= 1e10 ? 0 : 1) + ' GB';
const tamBonito = (b) => (b >= 1e9 ? GB(b) : b >= 1e6 ? Math.round(b / 1e6) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');
const barra = (el, pct) => { el.style.width = pct + '%'; el.className = pct >= 90 ? 'lleno' : pct >= 75 ? 'alto' : ''; };
let compu = null, revisando = false;
async function revisarCompu(completo) {
  if (revisando) return; revisando = true;
  try {
    const r = await app.compu.estado(completo);
    compu = { ...(compu || {}), ...r };
    if (!completo) { for (const k of ['apps', 'tempZona', 'papelera', 'gpu', 'temporales']) if (!(k in r) && compu[k] !== undefined) r[k] = compu[k]; }
    pintarCompu(compu);
  } finally { revisando = false; }
}
function pintarCompu(c) {
  const m = c.memoria;
  $('#mem-texto').textContent = `${GB(m.usada)} de ${GB(m.total)} en uso (${m.pct}%)`;
  barra($('#mem-barra'), m.pct);
  if (c.apps) $('#apps').replaceChildren(...c.apps.map((a) => h('li', {}, h('span', { class: 'relleno' }, a.nombre), h('span', { class: 'num' }, a.mb >= 1024 ? (a.mb / 1024).toFixed(1) + ' GB' : a.mb + ' MB'))));
  else if ('apps' in c) $('#apps').replaceChildren(h('li', { class: 'pista' }, 'No pude ver la lista de apps esta vez'));
  else if (!$('#apps').children.length) $('#apps').replaceChildren(h('li', { class: 'pista' }, 'Revisando…'));
  $('#discos').replaceChildren(...c.discos.map((d) => {
    const b = h('div'); barra(b, d.pct);
    return h('div', { class: 'disco' }, h('div', { class: 'fila', style: 'margin:0' }, h('b', {}, `Disco ${d.nombre}`), h('span', { class: 'pista' }, `${GB(d.libre)} libres de ${GB(d.total)}`)), h('div', { class: 'progreso grande' }, b));
  }));
  $('#papelera-tam').textContent = c.papelera ? (c.papelera.archivos ? `${tamBonito(c.papelera.bytes)} en ${c.papelera.archivos} archivo${c.papelera.archivos === 1 ? '' : 's'}` : 'ya está vacía') : '';
  $('#temporales-tam').textContent = c.temporales ? (c.temporales.archivos ? `${tamBonito(c.temporales.bytes)} se pueden borrar` : 'no hay nada que borrar') : '';
  const temps = [];
  const color = (t, alto) => (t >= alto ? '🔥' : t >= alto - 15 ? '🙂' : '😎');
  if (c.tempZona != null) temps.push(h('li', {}, h('span', { class: 'relleno' }, `Procesador (según Windows)`), h('span', { class: 'num' }, `${Math.round(c.tempZona)}° ${color(c.tempZona, 90)}`)));
  else if ('tempZona' in c) temps.push(h('li', { class: 'pista' }, 'Windows no comparte la temperatura del procesador en esta compu 🤷'));
  if (c.gpu) temps.push(h('li', {}, h('span', { class: 'relleno' }, c.gpu.nombre), h('span', { class: 'num' }, `${c.gpu.temp}° ${color(c.gpu.temp, 85)} · ${c.gpu.uso}% en uso`)));
  else if ('gpu' in c) temps.push(h('li', { class: 'pista' }, 'No encontré una tarjeta de video NVIDIA para medir'));
  $('#temps').replaceChildren(...(temps.length ? temps : [h('li', { class: 'pista' }, 'Revisando…')]));
  const dias = Math.floor(c.encendida / 86400), horas = Math.floor((c.encendida % 86400) / 3600);
  $('#salud').replaceChildren(
    h('li', {}, h('span', { class: 'relleno' }, 'Encendida desde hace'), h('span', { class: 'num' }, dias ? `${dias} día${dias === 1 ? '' : 's'} ${dias >= 7 ? '🔄' : ''}` : `${horas} h`)),
    ...(dias >= 7 ? [h('li', { class: 'pista' }, 'Reiniciar de vez en cuando ayuda a que ande rapidito.')] : []),
    h('li', {}, h('span', { class: 'relleno' }, 'Procesador'), h('span', { class: 'pista' }, `${c.cpuNombre || ''} (${c.cpus} núcleos)`)));
}
function confirmar(titulo, texto, si, alSi) {
  abrirModal(h('h2', {}, titulo), h('p', {}, texto),
    h('div', { class: 'pie' }, h('div', { style: 'flex:1' }),
      h('button', { class: 'suave', onclick: cerrarModal }, 'Mejor no'),
      h('button', { class: 'primario', onclick: () => { cerrarModal(); alSi(); } }, si)));
}
async function limpiar(tipo, boton) {
  const antes = boton.textContent;
  boton.disabled = true; boton.textContent = '⏳ Trabajando…';
  aviso('Una de tus mascotas ya va a limpiar 🧹');
  try {
    const r = await app.compu.accion(tipo);
    if (r?.ocupado) aviso('Ya están limpiando otra cosa, espera tantito 🙂');
    else if (!r?.ok) aviso('No se pudo esta vez 😕');
    else aviso(tipo === 'memoria' ? (r.liberado > 50e6 ? `✨ Se liberaron ${tamBonito(r.liberado)} de memoria` : '✨ Listo, la memoria ya estaba bastante bien') : r.liberado > 0 ? `✨ Se liberaron ${tamBonito(r.liberado)}` : '✨ Listo, ya estaba limpio');
  } finally { boton.disabled = false; boton.textContent = antes; revisarCompu(true); }
}
$('#btn-memoria').onclick = (e) => confirmar('🧽 Liberar memoria', 'Le vamos a pedir a las apps abiertas que suelten la memoria que no están usando. No se cierra nada ni se pierde nada de lo que estés haciendo.', 'Sí, libérala', () => limpiar('memoria', e.target));
$('#btn-papelera').onclick = (e) => {
  const p = compu?.papelera;
  if (p && !p.archivos) { aviso('La papelera ya está vacía ✨'); return; }
  confirmar('🗑️ Vaciar papelera', `Se van a borrar para siempre ${p ? `${p.archivos} archivo${p.archivos === 1 ? '' : 's'} (${tamBonito(p.bytes)})` : 'los archivos'} de la papelera. Ya no se podrán recuperar. ¿Seguro?`, 'Sí, vacíala', () => limpiar('papelera', e.target));
};
$('#btn-temporales').onclick = (e) => {
  const t = compu?.temporales;
  if (t && !t.archivos) { aviso('No hay temporales que borrar ✨'); return; }
  confirmar('🧹 Borrar archivos temporales', `Se van a borrar ${t ? `${t.archivos} archivos temporales (${tamBonito(t.bytes)})` : 'los archivos temporales'} que las apps dejaron y que nadie ha usado en más de un día. Tus documentos, fotos y descargas no se tocan.`, 'Sí, bórralos', () => limpiar('temporales', e.target));
};
$('#btn-revisar').onclick = () => { aviso('🔎 Revisando…'); revisarCompu(true); };
setInterval(() => { if ($('#tab-compu').classList.contains('visible') && !document.hidden) revisarCompu(false); }, 5000);

// ---------- Descargas: ordenar (siempre preguntando, nunca borrando) ----------
const CARPETA_EMOJI = { Fotos: '🖼️', Documentos: '📄', Instaladores: '💿', 'Música': '🎵', Videos: '🎬', Comprimidos: '🗜️', Otros: '📦' };
async function pintarOrden() {
  const d = await app.descargas.plan();
  $('#btn-ordenar-deshacer').hidden = !d.deshacer;
  $('#ordenar-estado').textContent = d.total ? `${d.total} archivo${d.total === 1 ? '' : 's'} suelto${d.total === 1 ? '' : 's'}` : 'Todo ordenadito ✨';
  return d;
}
$('#btn-ordenar-ver').onclick = async () => {
  const d = await pintarOrden();
  if (!d.total) { aviso('Tus Descargas ya están ordenaditas ✨'); return; }
  const grupos = Object.entries(d.resumen).map(([c, n]) => {
    const ejemplos = d.plan.filter((p) => p.destino === c).slice(0, 4).map((p) => p.nombre);
    return h('li', {}, h('span', {}, CARPETA_EMOJI[c] || '📁'), h('span', { class: 'relleno' }, h('b', {}, c), h('br'), h('small', { class: 'pista' }, ejemplos.join(', ') + (n > ejemplos.length ? ` y ${n - ejemplos.length} más` : ''))), h('span', { class: 'num' }, String(n)));
  });
  abrirModal(h('h2', {}, '📥 Así quedarían tus Descargas'),
    h('p', {}, `Se van a mover ${d.plan.length} archivo${d.plan.length === 1 ? '' : 's'} a estas carpetas dentro de Descargas. No se borra nada, lo que se está bajando o llegó hace un momento se queda donde está, y después lo puedes deshacer.`),
    h('ul', { class: 'lista compacta' }, grupos),
    h('div', { class: 'pie' }, h('div', { style: 'flex:1' }),
      h('button', { class: 'suave', onclick: cerrarModal }, 'Mejor no'),
      h('button', { class: 'primario', onclick: async (e) => {
        e.target.disabled = true;
        const r = await app.descargas.ordenar(d.plan.map((p) => p.nombre));
        cerrarModal();
        aviso(r.movidos ? `📂 Listo: ${r.movidos} archivo${r.movidos === 1 ? '' : 's'} en su lugar${r.fallos.length ? ` (${r.fallos.length} estaban abiertos y se quedaron)` : ''}` : 'No se movió nada 🤔');
        pintarOrden();
      } }, 'Sí, ordénalas')));
};
$('#btn-ordenar-deshacer').onclick = () => confirmar('↩️ Deshacer el orden', 'Todo lo que se movió la última vez regresa a Descargas, como estaba antes.', 'Sí, regrésalo', async () => {
  const r = await app.descargas.deshacer();
  aviso(r.regresados ? `↩️ Regresaron ${r.regresados} archivo${r.regresados === 1 ? '' : 's'}${r.faltan ? ` (${r.faltan} ya no estaban donde los dejé)` : ''}` : 'No había nada que regresar');
  pintarOrden();
});
$('#btn-descargas-abrir').onclick = () => app.descargas.abrir();

// ---------- Guardián de Descargas: duplicados e instaladores viejos (siempre preguntando; todo va a la Papelera) ----------
$('#btn-guardian-ver').onclick = async () => {
  const d = await app.guardian.plan();
  $('#guardian-estado').textContent = d.total ? `${d.total} sugerencia${d.total === 1 ? '' : 's'}` : 'Nada que limpiar ✨';
  if (!d.total) { aviso('No encontré duplicados ni instaladores viejos ✨'); return; }
  const marcas = d.plan.map((p) => h('input', { type: 'checkbox', checked: true }));
  const filas = d.plan.map((p, i) => h('li', {}, marcas[i], h('span', { class: 'relleno' }, h('b', {}, p.nombre), h('br'), h('small', { class: 'pista' }, `${p.motivo === 'duplicado' ? '👯 Duplicado' : '💿 Instalador'} · ${p.detalle} · ${tamBonito(p.tam)}`))));
  abrirModal(h('h2', {}, '🧹 Cosas que sobran en Descargas'),
    h('p', {}, `Marca lo que quieras mandar a la Papelera (${tamBonito(d.bytes)} en total). No se borra nada para siempre: lo puedes sacar de la Papelera cuando quieras.`),
    h('ul', { class: 'lista compacta' }, filas),
    h('div', { class: 'pie' }, h('div', { style: 'flex:1' }),
      h('button', { class: 'suave', onclick: cerrarModal }, 'Mejor no'),
      h('button', { class: 'primario', onclick: async (e) => {
        e.target.disabled = true;
        const r = await app.guardian.limpiar(d.plan.filter((_p, i) => marcas[i].checked).map((p) => p.nombre));
        cerrarModal();
        aviso(r.enviados ? `🗑️ ${r.enviados} archivo${r.enviados === 1 ? '' : 's'} en la Papelera (${tamBonito(r.bytes)})${r.fallos.length ? ` · ${r.fallos.length} estaban abiertos y se quedaron` : ''}` : 'No mandé nada a la Papelera 🤔');
      } }, 'Mandar a la Papelera')));
};

// ---------- Diario de pareja ----------
let diarioFoto = null;
async function pintarDiario(entradas) {
  const d = await app.diario.lista();
  entradas ||= d.entradas;
  $('#diario-compartido').textContent = d.compartido.length
    ? `Se comparte solito con ${d.compartido.join(' y ')}${d.conectadas ? ' 💞' : ' (cuando esa compu esté prendida)'}. Cada quien puede borrar solo lo que escribió.`
    : 'Para compartirlo, empareja la otra compu en "Otras compus". Mientras, se queda guardado aquí.';
  const fecha = (ms) => new Date(ms).toLocaleString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  $('#diario-entradas').replaceChildren(...(entradas.length ? entradas.map((e) => h('article', { class: 'entrada' + (e.mia ? '' : ' suya') },
    h('div', { class: 'cabeza' }, h('b', {}, e.autorNombre || 'Alguien'), h('span', { class: 'pista' }, fecha(e.cuando)),
      e.mia ? h('button', { class: 'suave', title: 'Borrar', onclick: () => confirmar('🗑️ Borrar del diario', 'Se borra de las dos compus. No se puede deshacer.', 'Sí, bórrala', async () => { const r = await app.diario.borrar(e.id); pintarDiario(r.entradas); }) }, '🗑️') : null),
    e.texto ? h('p', {}, e.texto) : null,
    e.foto ? h('img', { src: e.foto, alt: 'foto del diario', loading: 'lazy' }) : e.fotoPendiente ? h('div', { class: 'esperando' }, '🖼️ la foto viene en camino…') : null))
    : [h('div', { class: 'vacio' }, 'Todavía no hay nada. ¡Escriban lo primero! 💞')]));
}
// las fotos se achican aquí (máx. 1600 px) y viajan como JPEG
function achicarFoto(archivo) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('No pude abrir esa imagen')); };
    img.src = url;
  });
}
function ponerFoto(dataURL) {
  diarioFoto = dataURL;
  $('#diario-previa').hidden = !dataURL;
  if (dataURL) $('#diario-previa img').src = dataURL;
}
$('#diario-foto').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { ponerFoto(await achicarFoto(f)); } catch (err) { aviso(err.message + ' 😕'); }
};
$('#diario-quitar-foto').onclick = () => ponerFoto(null);
$('#btn-diario-guardar').onclick = async (e) => {
  const texto = $('#diario-texto').value.trim();
  if (!texto && !diarioFoto) { aviso('Escribe algo o elige una foto 🙂'); return; }
  e.target.disabled = true;
  try {
    const r = await app.diario.agregar({ texto, foto: diarioFoto });
    if (!r.ok) { aviso((r.error || 'No se pudo guardar') + ' 😕'); return; }
    $('#diario-texto').value = ''; ponerFoto(null); aviso('💞 Guardado en el diario');
    pintarDiario(r.entradas);
  } finally { e.target.disabled = false; }
};
app.on.diario((entradas) => { if ($('#tab-diario').classList.contains('visible')) pintarDiario(entradas); });

// ---------- Calendario de Google ----------
function pintarCalendario(c) {
  if (!c) return;
  const on = A?.avisos?.calendario?.activo, url = A?.avisos?.calendario?.url;
  $('#cal-estado').textContent = !on ? 'Apagado.' : !url ? 'Falta pegar la dirección de tu calendario.' : c.error ? `😕 ${c.error}` : c.ultimaBajada ? `✔ Conectado: ${c.cuantos} evento${c.cuantos === 1 ? '' : 's'} en tu calendario.` : 'Conectando…';
  const fmt = (e) => new Date(e.cuando).toLocaleString('es-MX', e.todoElDia ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  $('#cal-proximos').replaceChildren(...(on && !c.error ? c.siguientes : []).map((e) => h('li', {}, h('span', { class: 'relleno' }, e.titulo), h('span', { class: 'pista' }, fmt(e)))));
}
$('#btn-cal-probar').onclick = async () => {
  const u = $('#cal-url').value.trim();
  if (u !== (A.avisos.calendario.url || '')) await poner('avisos.calendario.url', u);
  if (!A.avisos.calendario.activo && u) await poner('avisos.calendario.activo', true);
  enlazarControles();
  $('#cal-estado').textContent = 'Conectando…';
  pintarCalendario(await app.calendario.probar());
};
app.on.calendario(pintarCalendario);

// ---------- Modo gaming ----------
function pintarGaming(g) {
  const el = $('#gaming-estado');
  if (g?.activo) {
    const min = Math.max(0, Math.round((Date.now() - g.desde) / 60000));
    const hecho = [g.plan && 'Alto rendimiento', g.prioridad && 'prioridad al juego', g.cerrados?.length && g.cerrados.join(', ') + ' en pausa'].filter(Boolean);
    el.textContent = `🎮 Jugando ${g.juego} (${min} min)${hecho.length ? ' · ' + hecho.join(' · ') : ''}`;
  } else el.textContent = A?.gaming?.activo === false ? 'Apagado' : 'Esperando a que abras un juego…';
  el.classList.toggle('on', !!g?.activo);
  $('#btn-quitar-gaming').hidden = !g?.activo;
}
function pintarJuegos() {
  const js = A?.gaming?.juegos || [];
  $('#juegos-marcados').replaceChildren(...(js.length ? js.map((j) => h('li', {}, '🎮', h('span', { class: 'relleno' }, j), h('button', { onclick: () => poner('gaming.juegos', A.gaming.juegos.filter((x) => x !== j)) }, 'Quitar'))) : [h('li', { class: 'pista' }, 'Ninguno marcado a mano')]));
}
$('#btn-quitar-gaming').onclick = async () => { pintarGaming(await app.gaming.quitar()); aviso('Listo, todo regresó como estaba ✨'); };
$('#btn-marcar-juego').onclick = async () => { const n = await app.gaming.elegirJuego(); if (n) aviso(`🎮 ${n} marcado como juego`); };
app.on.gaming((g) => pintarGaming(g));

// ---------- Mi semana jugando ----------
const DIAS_CORTOS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], DIAS_LARGOS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const horas = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);
function pintarSemana(s) {
  if (!s) return;
  $('#semana-total').textContent = horas(s.total);
  $('#semana-racha').textContent = s.racha >= 2 ? `🔥 ${s.racha} días seguidos jugando` : '';
  $('#semana-lol').textContent = s.lol.ganadas + s.lol.perdidas ? `🏆 LoL: ${s.lol.ganadas} ganada${s.lol.ganadas === 1 ? '' : 's'} · ${s.lol.perdidas} perdida${s.lol.perdidas === 1 ? '' : 's'}` : '';
  const max = Math.max(60, ...s.dias);
  $('#semana-barras').replaceChildren(...s.dias.map((m, i) => h('div', { class: 'dia' + (m ? '' : ' sin') + (i === s.hoy ? ' hoy' : '') },
    h('span', { class: 'tip' }, `${DIAS_LARGOS[i]}: ${m ? horas(m) : 'nada'}`),
    h('i', { style: `height:${m ? Math.max(3, Math.round((m / max) * 100)) : 0}%` }), h('b', {}, DIAS_CORTOS[i]))));
  $('#semana-juegos').replaceChildren(...(s.juegos.length ? s.juegos.map((j) => h('li', {}, '🎮', h('span', { class: 'relleno' }, j.juego), h('span', { class: 'num' }, horas(j.min)))) : [h('li', { class: 'pista' }, 'Esta semana todavía no hay partidas')]));
}
app.on.estadisticas(pintarSemana);

// ---------- álbum ----------
// 4.10: "tu año con los compas" (ajuste fechas.albumAnual); se arma con anual.json
// 4.23: "un día como hoy" (la cajita de la Sala de recuerdos); sin recuerdos o con la sala apagada no se ve
async function pintarHoy() {
  const cont = $('#album-hoy'), r = await app.recuerdos.hoy();
  if (!r?.length) { cont.hidden = true; return; }
  cont.hidden = false;
  cont.replaceChildren(h('h3', {}, '🎁 Un día como hoy'), ...r.map((x) => h('div', { class: 'fila' },
    x.url ? h('img', { src: x.url, alt: '', style: 'height:48px;border-radius:8px' }) : null,
    h('b', {}, x.hace), h('span', { class: 'relleno' }, x.texto || x.titulo))));
}
async function pintarAnual() {
  const cont = $('#album-anual'), r = await app.anual.album();
  if (!r || r.apagado) { cont.hidden = true; return; }
  const horas = r.minutosJugados >= 60 ? `${Math.round(r.minutosJugados / 6) / 10} h` : `${r.minutosJugados} min`;
  const dato = (emoji, n, txt) => h('li', {}, emoji, h('b', {}, String(n)), h('span', { class: 'relleno' }, txt));
  cont.replaceChildren(h('h3', {}, `📖 Tu año ${r.anio} con los compas`),
    r.hayDatos ? h('ul', { class: 'lista' },
      dato('🍪', r.galletas, 'galletas ganadas'), dato('🖥️', r.diasEncendida, 'días con los compas en tu compu'),
      dato('🎮', r.minijuegos, 'veces que jugaron contigo'), dato('⏱️', horas, 'de juegos en la compu'), dato('🔥', r.racha, 'días seguidos, tu mejor racha'),
      ...(r.mejorMes ? [dato('🌟', r.mejorMes.mes, `tu mejor mes (${r.mejorMes.galletas} 🍪)`)] : []),
      ...r.top.map((t, i) => dato(['🥇', '🥈', '🥉'][i], t.nombre, `+${t.n} 🍪`)),
      ...(r.compas.length ? [h('li', { class: 'pista' }, `Compas: ${r.compas.map((c) => c.nombre).join(', ')}`)] : []))
      : h('p', { class: 'pista' }, 'Todavía no hay mucho que contar: vuelve en unos días 🙂'));
  cont.hidden = false;
}
async function pintarAlbum(lista) {
  pintarAnual().catch(() => {});
  pintarHoy().catch(() => {});
  lista ||= await app.album.lista();
  const cont = $('#fotos');
  if (!lista.length) { cont.replaceChildren(h('div', { class: 'vacio' }, 'Todavía no hay fotos. ¡Tómales una! 📸')); return; }
  cont.replaceChildren(...lista.map((f) => h('figure', {}, h('img', { src: f.url, alt: '' }),
    h('button', { class: 'suave', onclick: async () => { pintarAlbum(await app.album.borrar(f.nombre)); } }, '🗑'))));
}
app.on.album((l) => pintarAlbum(l));
$('#btn-album').onclick = () => app.album.abrir();
$('#btn-stickers').onclick = async () => {
  aviso('✨ Haciendo stickers…');
  const lista = [];
  for (const m of A.mascotas.filter((x) => x.activo)) lista.push({ nombre: m.nombre, dataURL: await miniatura(m.kind, ropaDe({ ...m, premio: null, quitar: null }), 512) });
  await app.stickers(lista);
  aviso(`✨ ${lista.length} stickers listos en la carpeta del álbum`);
};

// ---------- ajustes ----------
$('#btn-ciudad').onclick = async () => {
  const n = $('#ciudad').value.trim(); if (!n) return;
  const r = await app.clima.buscar(n);
  const ul = $('#ciudades');
  if (!r) { ul.replaceChildren(h('li', { class: 'pista' }, 'No pude buscar ahorita (¿hay internet?)')); return; }
  if (!r.length) { ul.replaceChildren(h('li', { class: 'pista' }, 'No encontré esa ciudad 🤔')); return; }
  ul.replaceChildren(...r.map((c) => h('li', {}, '📍', h('span', { class: 'relleno' }, c.nombre), h('button', { class: 'primario', onclick: async () => {
    await poner('clima', { ...A.clima, activo: true, ciudad: c.nombre, nombreLugar: c.nombre, lat: c.lat, lon: c.lon });
    ul.replaceChildren(); app.clima.ahora(); aviso('⛅ ¡Listo! Ya se visten según el clima');
  } }, 'Esta'))));
};
app.on.clima((c) => { $('#clima-actual').textContent = `Ahora en ${A.clima.nombreLugar}: ${c.temp}° · ${{ lluvia: 'lluvia ☔', nieve: 'nieve ❄️', frio: 'frío 🧣', calor: 'calor 😎', sol: 'soleado ☀️', nublado: 'nublado ⛅' }[c.tipo]}`; });
$('#btn-protector').onclick = () => app.accion('protector');
$('#btn-actualizar').onclick = () => { app.actualizar(); aviso('Buscando…'); };
$('#btn-bitacora').onclick = () => app.bitacora();
$('#btn-salir').onclick = () => { if (confirm('¿Cerrar Compañeros virtuales? Tus mascotas se van a dormir hasta que la vuelvas a abrir.')) app.salir(); };

// ---------- bienvenida (primera vez) ----------
function bienvenida() {
  const pasos = [
    ['🐾', '¡Hola! Estos son tus compañeros', 'Viven en tu escritorio, pasean, platican entre ellos y bailan cuando suena música. Prende o apaga a los que quieras en esta ventana.'],
    ['👆', 'Así se juega con ellos', 'Un clic: brincan felices. Doble clic: se duermen. Arrástralos para cargarlos (¡y aviéntalos!). Pasa el ratón encima para acariciarlos.'],
    ['🙈', 'Así los escondes', 'Botón "Esconder a todos" aquí arriba, o Ctrl + Alt + P. Cuando juegas o ves algo en pantalla completa se esconden solitos.'],
    ['🏠', 'Siempre están en la bandeja', 'Abajo a la derecha, junto al reloj, está su iconito. Dale clic para volver a esta ventana. Se abren solas al prender la compu.'],
  ];
  let i = 0;
  $('#modal').dataset.fijo = '1';
  const pintar = () => {
    const [e, t, d] = pasos[i];
    abrirModal(h('div', { class: 'bienvenida' },
      h('div', { class: 'grande-emoji' }, e), h('h2', {}, t), h('p', {}, d),
      h('div', { class: 'puntos' }, pasos.map((_, j) => h('i', { class: j === i ? 'on' : '' }))),
      h('div', { class: 'pie', style: 'justify-content:center' },
        i > 0 ? h('button', { class: 'suave', onclick: () => { i--; pintar(); } }, 'Atrás') : null,
        h('button', { class: 'primario', onclick: () => {
          if (++i < pasos.length) pintar();
          else { delete $('#modal').dataset.fijo; cerrarModal(); app.accion('bienvenida-lista'); }
        } }, i < pasos.length - 1 ? 'Siguiente' : '¡Listo!'))));
  };
  pintar();
}

// ---------- novedades de la versión ----------
async function verNovedades(todas) {
  if (!todas && !$('#modal').classList.contains('oculto')) return;   // no pisa otra ventanita
  const l = await app.novedades(todas);
  if (!l.length) return;
  abrirModal(h('div', { class: 'novedades' },
    h('h2', {}, '✨ ¿Qué hay de nuevo?'),
    l.flatMap((n) => [h('h3', {}, `${n.titulo} `, h('small', { class: 'pista' }, 'versión ' + n.version)), h('ul', {}, n.cambios.map((c) => h('li', {}, c))),
      // 4.18: una novedad puede ofrecer probarse con un toque (novedades.json → probar: { texto, ruta, valor } = un ajuste)
      ...(n.probar ? [h('p', {}, h('button', { class: 'probar', 'data-probar': n.probar.ruta, onclick: async () => { cerrarModal(); await app.poner(n.probar.ruta, n.probar.valor); } }, n.probar.texto))] : [])]),
    h('div', { class: 'pie' }, h('button', { class: 'primario', onclick: cerrarModal }, '¡Listo!'))));
  $('#modal-contenido').scrollTop = 0;
}
$('#btn-novedades').onclick = () => verNovedades(true);
app.on.novedades(() => verNovedades());

// ---------- todo junto ----------
function pintarTodo() {
  enlazarControles();
  pintarSegmentados();
  pintarRapidas();
  pintarMascotas();
  pintarRecordatorios();
  pintarNotas();
  pintarJuegos();
  $('#version').textContent = 'v' + (estado.version || '');
  const f = A.ultimaFirma;
  $('#firma').textContent = f ? `Última actualización revisada el ${new Date(f.cuando).toLocaleDateString('es-MX')}: ${f.bien ? 'trae nuestra firma 🔏' : 'NO traía nuestra firma ⚠️'}` : '';
  if ($('#tab-red').classList.contains('visible')) pintarRed();
}

(async () => {
  const ini = await app.inicio();
  A = ini.ajustes; estado = ini.estado; vida = ini.vida;
  ponerModelos(ini.modelos || []);
  $('#galletas b').textContent = vida.galletas;
  pintarTodo();
  if (location.hash.length > 1) irA(location.hash.slice(1));
  if (estado.primeraVez) bienvenida(); else verNovedades();
  setInterval(async () => { if (document.hidden) return; vida = await app.vida(); $('#galletas b').textContent = vida.galletas; if (!document.hidden && $('#tab-mascotas')?.classList.contains('visible')) pintarMascotas(); }, 5000);
})();
// 4.14: tema de color por temporada (variables que manda el proceso principal; ver src/temas.js)
let temaPuesto = [];
function aplicarTema(t) {
  const r = document.documentElement;
  for (const k of temaPuesto) r.style.removeProperty(k);
  const v = (matchMedia('(prefers-color-scheme: dark)').matches && Object.keys(t.panelOscuro || {}).length) ? t.panelOscuro : (t.panel || {});
  temaPuesto = Object.keys(v);
  for (const k of temaPuesto) r.style.setProperty(k, v[k]);
  r.dataset.tema = t.id; r.dataset.quieto = t.quieto ? '1' : '';
  pintarAdornos(document.getElementById('adorno'), t, 'panel');   // 4.25
}
let temaVisto = null; const aplicarTema2 = (t) => { temaVisto = t; aplicarTema(t); };
app.tema().then(aplicarTema2); app.on.tema(aplicarTema2);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => temaVisto && aplicarTema(temaVisto));
app.on.ajustes((a) => { A = a; pintarTodo(); });
app.on.modelos((l) => ponerModelos(l));
app.on.estado((e) => { estado = e; pintarRapidas(); });
app.on.aviso((t) => aviso(t));
app.on.irA((t) => irA(t));

// 4.18 (mundo único): este panel es una vista en lista encima de la casita; se cierra para volver al cuarto
if (new URLSearchParams(location.search).get('mundo') === '1') {
  document.documentElement.dataset.mundo = '1';
  const b = Object.assign(document.createElement('button'), { id: 'volver-casita', textContent: '🏠 Volver a la casita', title: 'Cerrar esta lista y volver al cuarto' });
  b.addEventListener('click', () => window.close());
  document.body.prepend(b);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) window.close(); });
}
