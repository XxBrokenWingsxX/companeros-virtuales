// Zona Tienda de la casita (4.20.0): vendedores, plática de compra y encargos que los compas cargan.
// Solo dibuja y mueve; las reglas viven en ../src/tienda.mjs y los datos en tienda.json (Norma 3: migrable a nativo).
import * as THREE from 'three';
import { vendedores, cargador, charla, llenar, estantes } from '../src/tienda.mjs';

const TIENDA = await (await fetch('tienda.json')).json();
const ID_CUARTO = 'tienda';

// ctx lo arma cuarto.js: { app, $, PIEZAS, CUARTOS, estado(), actual(), mascotas, rutaA, avisar, actualizar, verLista, pedirCuadro, ajuste(nombre) }
export function crearZonaTienda(ctx) {
  const { app, $, PIEZAS, CUARTOS, mascotas } = ctx;
  const pendientes = new Map();   // id de caja → { cuarto, timer }
  let paso = null, quien = null;

  const lista = () => ctx.estado().mascotas.filter((m) => !m.fija);
  const atienden = () => vendedores(TIENDA, lista());
  const v3 = ([x, y, z]) => new THREE.Vector3(x, y, z);
  const nombreDe = (id) => ctx.estado().mascotas.find((m) => m.id === id)?.nombre || TIENDA.vendedor.nombreRespaldo;

  // ---- vendedores en el mostrador ----
  // El paso que da quien atiende: caminar al lugar libre detrás del mostrador (lo usa elegirViaje en cuarto.js)
  function pasoVendedor(id) {
    if (ctx.ajuste('tiendaAtendida') === false) return null;
    const a = atienden();
    if (a.respaldo || !a.ids.includes(id)) return null;
    const ocupados = new Set([...mascotas.values()].flatMap((o) => [o.uso, ...o.ruta.map((p) => p.uso)]).filter((u) => u?.id === 'tienda').map((u) => u.i));
    const i = TIENDA.lugares.vendedores.findIndex((_, n) => !ocupados.has(n));
    return i < 0 ? null : { pos: v3(TIENDA.lugares.vendedores[i]), uso: { id: 'tienda', tipo: 'mostrador', i, mira: 0 } };
  }
  function irAlMostrador(o, id) {
    const p = pasoVendedor(id), ruta = p && ctx.rutaA(o.cuarto, ID_CUARTO);
    if (!p || !ruta) return false;
    o.ruta = [...ruta, p]; o.espera = 0; return true;
  }
  // el respaldo (Capi) solo se para en el mostrador mientras platicas con él
  function llamarRespaldo() {
    const a = atienden(); if (!a.respaldo || !a.ids[0]) return;
    const o = mascotas.get(a.ids[0]); if (!o || o.dormida || o.agarrada) return;
    const ruta = ctx.rutaA(o.cuarto, ID_CUARTO), i = Math.min(1, TIENDA.lugares.vendedores.length - 1);
    if (!ruta) return;
    o.ruta = [...ruta, { pos: v3(TIENDA.lugares.vendedores[i]), uso: { id: 'tienda', tipo: 'mostrador', i, mira: 0 } }]; o.espera = 0;
  }

  // ---- la plática ----
  const caja = () => $('#charla');
  function cerrar() { caja().classList.add('oculto'); paso = null; ctx.pedirCuadro(); }
  function datosCharla() {
    const e = ctx.estado();
    return {
      tienda: TIENDA, piezas: PIEZAS, temporadas: e.temporadas, galletas: e.galletas,
      cuartos: Object.entries(CUARTOS).filter(([id, c]) => !c.fijo && e.cuartos[id]?.abierto).map(([id, c]) => ({ id, nombre: c.nombre, emoji: c.emoji, lleno: e.piezas.filter((p) => p.cuarto === id).length >= 60 })),
    };
  }
  // Tienda "clara" (ajuste del cel, estado.tiendaClara): artículos como tarjetas con precio y estado (cuántos tienes, te faltan N 🍪),
  // y la compra pide confirmar con el precio a la vista. En la PC no cambia nada.
  const clara = () => !!ctx.estado().tiendaClara;
  const tienes = (tipo) => ctx.estado().piezas.filter((m) => m.tipo === tipo).length;
  function opcionesClaras(p, r, d) {
    const carta = (i, accion) => {
      const falta = i.precio - (d.galletas || 0), b = document.createElement('button');
      b.className = 'articulo' + (i.fuera || falta > 0 ? ' no' : ''); b.disabled = !!i.fuera;
      const n = tienes(i.tipo);
      const estado = i.fuera ? `🔒 Llega en ${i.temporada}` : falta > 0 ? `Te faltan ${falta} 🍪` : n ? `Ya tienes ${n} · toca para comprar otro` : 'Toca para comprar';
      b.innerHTML = '<span class="e"></span><span class="n"></span><span class="pr"></span><span class="es"></span>';
      b.querySelector('.e').textContent = i.emoji; b.querySelector('.n').textContent = i.nombre; b.querySelector('.pr').textContent = `🍪 ${i.precio}`; b.querySelector('.es').textContent = estado;
      b.onclick = () => hacer(accion); return b;
    };
    if (p.en === 'estante') {
      const e = estantes(TIENDA, PIEZAS, d.temporadas).find((x) => x.id === p.estante);
      if (!e || !e.items.length) return null;
      const rej = document.createElement('div'); rej.className = 'articulos'; rej.append(...e.items.map((i) => carta(i, { ir: 'destino', tipo: i.tipo, estante: p.estante })));
      const otro = Object.assign(document.createElement('button'), { textContent: '← Otro estante', className: 'otro', onclick: () => hacer({ ir: 'estantes' }) });
      return [rej, otro];
    }
    if (p.en === 'destino' && r.opciones.some((o) => o.accion.comprar)) {
      const pz = PIEZAS[p.tipo], e = document.createElement('div'); e.className = 'resumen';
      e.innerHTML = '<span class="e"></span><span class="n"></span><span class="pr"></span>'; e.querySelector('.e').textContent = pz.emoji; e.querySelector('.n').textContent = pz.nombre; e.querySelector('.pr').textContent = `🍪 ${pz.precio} · tienes 🍪 ${d.galletas}`;
      const cont = document.createElement('div'); cont.className = 'opciones';
      cont.append(...r.opciones.map((o) => { const b = Object.assign(document.createElement('button'), { textContent: o.accion.comprar ? `${o.etiqueta}` : o.etiqueta }); b.onclick = () => (o.accion.comprar ? confirmarCompra(o.accion, pz, o.etiqueta) : hacer(o.accion)); return b; }));
      return [e, cont];
    }
    return null;
  }
  function confirmarCompra(a, pz, donde) {
    const c = caja(), pregunta = Object.assign(document.createElement('p'), { textContent: `¿Comprar ${pz.emoji} ${pz.nombre} por 🍪 ${pz.precio} y llevarlo a «${donde}»?` });
    const si = Object.assign(document.createElement('button'), { textContent: `Comprar por 🍪 ${pz.precio}`, className: 'confirmar', onclick: () => comprar(a.comprar, a.cuarto) });
    const no = Object.assign(document.createElement('button'), { textContent: 'Mejor no', onclick: () => pintar({ en: 'destino', tipo: a.comprar }) });
    const x = Object.assign(document.createElement('button'), { textContent: '✕', className: 'cerrar', ariaLabel: 'Cerrar', onclick: cerrar });
    const cont = Object.assign(document.createElement('div'), { className: 'opciones' }); cont.append(si, no);
    c.replaceChildren(x, pregunta, cont);
  }
  function pintar(p) {
    paso = p;
    const r = charla(p, datosCharla()), c = caja();
    const a = atienden(), quien = a.respaldo ? a.nombre : nombreDe(a.ids[Math.floor(Math.random() * a.ids.length)]);
    const nombre = Object.assign(document.createElement('b'), { textContent: quien });
    const dice = Object.assign(document.createElement('p'), { textContent: r.dice });
    const ops = r.opciones.map((o) => { const b = Object.assign(document.createElement('button'), { textContent: o.etiqueta, disabled: !!o.apagada }); b.onclick = () => hacer(o.accion); return b; });
    const x = Object.assign(document.createElement('button'), { textContent: '✕', className: 'cerrar', ariaLabel: 'Cerrar', onclick: cerrar });
    const cont = Object.assign(document.createElement('div'), { className: 'opciones' }); cont.append(...ops);
    c.classList.toggle('clara', clara());
    const claras = clara() ? opcionesClaras(p, r, datosCharla()) : null;
    c.replaceChildren(x, nombre, dice, ...(claras || [cont]));
    c.classList.remove('oculto'); ctx.pedirCuadro();
  }
  async function hacer(a) {
    if (a.ir === 'lista') { cerrar(); ctx.verLista(); return; }
    if (a.ir) { pintar({ en: a.ir, estante: a.estante, tipo: a.tipo }); return; }
    if (a.comprar) await comprar(a.comprar, a.cuarto);
  }
  async function comprar(tipo, cuarto) {
    const r = await app.cuarto.comprar(tipo, 'baul');
    if (r.error) { pintar({ en: 'destino', tipo }); caja().querySelector('p').textContent = r.error; return; }
    ctx.actualizar(r);
    const nombre = PIEZAS[tipo].nombre;
    if (!cuarto) { ctx.avisar(`📦 ${nombre} te espera en el baúl.`); pintar({ en: 'fin' }); setTimeout(cerrar, 1800); return; }
    llevar(r.nuevo, cuarto);
    pintar({ en: 'fin' }); caja().querySelector('p').textContent = llenar(TIENDA.dice.cargar, { compa: nombreCargador() });
    setTimeout(cerrar, 2200);
  }

  // ---- encargos: un compa carga la caja de la Tienda al cuarto ----
  const nombreCargador = () => quien ? nombreDe(quien) : 'compa';
  function cajaMesh() {
    const g = new THREE.Group(), parte = (w, h, d, c, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, flatShading: true })); m.position.y = y; return m; };
    g.add(parte(.4, .3, .4, 0xd9a066, .1), parte(.42, .06, .12, 0xe8577a, .26));
    return g;
  }
  function entregar(id, cuarto) {
    const p = pendientes.get(id); if (!p) return;
    clearTimeout(p.timer); pendientes.delete(id);
    const pieza = ctx.estado().piezas.find((m) => m.id === id);
    if (pieza && pieza.cuarto) return;                      // ya la pusieron a mano
    app.cuarto.poner(id, cuarto).then((r) => { if (r && !r.error) ctx.actualizar(r); });
  }
  function llevar(id, cuarto) {
    const e = ctx.estado(), atienden_ = atienden().ids;
    const quienEs = cargador(e.mascotas.filter((m) => !m.fija && mascotas.get(m.id) && !mascotas.get(m.id).dormida), atienden_);
    quien = quienEs?.id || null;
    const o = quien && mascotas.get(quien), llega = () => entregar(id, cuarto);
    // pase lo que pase (nadie despierto, se cerró la casita, lo distrajeron), la caja llega sola
    pendientes.set(id, { cuarto, timer: setTimeout(llega, TIENDA.encargo.segundos * 3000) });
    if (!o) { pendientes.get(id).timer = (clearTimeout(pendientes.get(id).timer), setTimeout(llega, TIENDA.encargo.segundos * 1000)); return; }
    const aTienda = ctx.rutaA(o.cuarto, ID_CUARTO), aCuarto = ctx.rutaA(ID_CUARTO, cuarto);
    if (!aTienda || !aCuarto) return;
    const mesh = cajaMesh(); mesh.position.set(0, 1.15, .3);
    const recoger = { pos: v3(TIENDA.lugares.cargador), alLlegar: () => { o.g.add(mesh); o.caja = mesh; } };
    const dejar = { pos: new THREE.Vector3(0, 0, 1.4), alLlegar: () => { o.caja?.removeFromParent(); o.caja = null; llega(); } };
    o.ruta = [...aTienda, recoger, ...aCuarto, dejar]; o.espera = 0;
  }

  // ---- lo que cuarto.js llama ----
  function alTocar(zona) {
    if (ctx.ajuste('comprarHablando') === false) { ctx.verLista(); return; }
    llamarRespaldo();
    pintar(zona.estante ? { en: 'estante', estante: zona.estante } : { en: 'saludo' });
  }
  const tintaDe = (estante) => parseInt((TIENDA.estantes[estante]?.color || '#ff9ec4').slice(1), 16);
  return { alTocar, llevar, irAlMostrador, tintaDe, cerrar, vendedorIds: () => atienden().ids, enEncargo: () => pendientes.size };
}
