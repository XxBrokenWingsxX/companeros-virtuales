// Objetos de la sala de compañeros (4.30.0): guirnalda (fiesta), cajita (adoptar), corcho (notas) y baúl (juguetes).
// Solo dibuja menús dentro de la casita; las reglas viven en ../src/objetos-sala.js (main: ipc objetos:accion). Norma 3.
export function crearObjetos(ctx) {
  const { app, abrirCaja, cerrarCaja, crear, avisar } = ctx;
  const nombreEspecie = (k) => globalThis.SPECIES?.[k]?.nombre || k;
  const pedir = async (accion, args) => { const r = await app.objetos(accion, args); if (r?.error) avisar(r.error); return r; };

  async function adoptar() {
    const e = await pedir('estado'); if (e.error) return;
    const botones = e.especies.map((k) => crear('button', { textContent: nombreEspecie(k), onclick: async () => { const r = await pedir('adoptar', { kind: k }); if (r.ok) { cerrarCaja(); avisar(`📦 ¡Llegó ${nombreEspecie(k)}! 🎉`); } } }));
    abrirCaja('', crear('h2', { textContent: '📦 ¿A quién adoptas?' }), crear('div', { className: 'fila' }, ...botones));
  }

  async function notas() {
    const e = await pedir('estado'); if (e.error) return;
    let color = e.colores[0];
    const texto = crear('input', { type: 'text', maxLength: e.maxTexto, placeholder: 'Escribe una nota…', ariaLabel: 'Nota' });
    texto.onkeydown = (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') pegar.click(); };
    const quien = crear('select', { ariaLabel: 'Quién la sostiene' }, new Option('Pegada en el escritorio', ''), ...e.compas.map((c) => new Option(`La sostiene ${c.nombre}`, c.id)));
    const colores = crear('div', { className: 'fila' }, ...e.colores.map((c) => { const b = crear('button', { title: 'Color', ariaLabel: 'Color de la nota', onclick: () => { color = c; for (const x of colores.children) x.style.outline = x === b ? '3px solid #4a2c3a' : ''; } }); b.style.background = c; b.style.width = '28px'; b.style.height = '28px'; return b; }));
    colores.children[0].style.outline = '3px solid #4a2c3a';
    const pegar = crear('button', { textContent: '📌 Pegar', className: 'primario', onclick: async () => { const r = await pedir('nota', { texto: texto.value, color, mascotaId: quien.value || null }); if (r.ok) notas(); } });
    const lista = e.notas.length ? e.notas.map((n) => crear('div', { className: 'fila' }, crear('span', { textContent: '📝 ' + n.texto }), crear('button', { textContent: 'Quitar', onclick: async () => { await pedir('quitarNota', { id: n.id }); notas(); } }))) : [crear('p', { className: 'pista', textContent: 'El corcho está vacío.' })];
    abrirCaja('', crear('h2', { textContent: '📌 Notas del corcho' }), ...lista, crear('div', { className: 'fila' }, texto, quien), colores, crear('div', { className: 'fila' }, pegar));
  }

  async function juguetes() {
    const e = await pedir('estado'); if (e.error) return;
    const filas = Object.entries(e.etiquetasJuguetes).map(([cual, etiqueta]) => crear('label', { className: 'fila' }, crear('input', { type: 'checkbox', checked: !!e.juguetes[cual], onchange: async (ev) => { await pedir('juguete', { cual, valor: ev.target.checked }); } }), ' ' + etiqueta));
    abrirCaja('', crear('h2', { textContent: '🧸 Juguetes del escritorio' }), ...filas, crear('p', { className: 'pista', textContent: 'Los sacan al escritorio y los compas juegan con ellos.' }));
  }

  function fiesta() { app.accion('party'); avisar('🎉 ¡Fiesta! Todos a saltar'); }

  const acciones = { adoptar, notas, juguetes, fiesta };
  return { tocar: (o) => acciones[o.accion]?.(), conoce: (accion) => accion in acciones };
}
