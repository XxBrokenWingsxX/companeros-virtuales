// Cuarto fijo Tienda (4.20.0). Lógica pura, sin Electron ni pantalla: lo usa cuarto/cuarto.js para dibujar y las pruebas.
// Datos: cuarto/tienda.json (objetos fijos, estantes rotulados, lo que dicen los vendedores) y catalogo.json (piezas).

// Qué hay en cada estante: las piezas a la venta de esa categoría (el mueble fijo de la tienda no se vende).
// temporadas = [{ id, activa, nombre, emoji, faltan }] (como las da la casa); lo de otra temporada sale con candadito.
function estantes(tienda, piezas, temporadas = []) {
  const temp = Object.fromEntries(temporadas.map((t) => [t.id, t]));
  return Object.entries(tienda.estantes).map(([id, e]) => {
    const tipos = Object.entries(piezas).filter(([, p]) => !p.fijo && (id === 'temporada' ? !!p.temporada : p.cat === id && !p.temporada));
    const items = tipos.map(([tipo, p]) => { const t = p.temporada && temp[p.temporada]; return { tipo, nombre: p.nombre, emoji: p.emoji, precio: p.precio, fuera: !!(t && !t.activa), temporada: t ? t.nombre : null }; });
    items.sort((a, b) => a.fuera - b.fuera || a.precio - b.precio);
    return { id, letrero: e.letrero, emoji: e.emoji, color: e.color, dice: e.dice, items };
  });
}

// Quién atiende: los compas con «vendedor/a» en el nombre (David y Lizbeth con su traje). Si no hay, atiende el respaldo (Capi).
// mascotas = [{ id, nombre, kind, activo }]. Devuelve hasta 2 ids, o [] y respaldo:true.
function vendedores(tienda, mascotas = []) {
  const re = new RegExp(tienda.vendedor.nombre, 'i');
  const ids = mascotas.filter((m) => re.test(m.nombre || '')).map((m) => m.id).slice(0, tienda.lugares.vendedores.length);
  if (ids.length) return { ids, respaldo: false };
  const capi = mascotas.find((m) => m.kind === tienda.vendedor.respaldo);
  return { ids: capi ? [capi.id] : [], respaldo: true, nombre: tienda.vendedor.nombreRespaldo };
}

// Quién carga la caja: un compa que no esté atendiendo (el primero que esté en casa); si no hay nadie, la caja llega sola.
function cargador(mascotas = [], atienden = []) {
  return mascotas.find((m) => !atienden.includes(m.id) && m.activo !== false) || null;
}

const llenar = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (v[k] ?? ''));

// La plática de compra, paso a paso. paso = { en, estante?, tipo? }; ctx = { tienda, piezas, temporadas, galletas, cuartos, azar }
// cuartos = [{ id, nombre, emoji, lleno }] (solo los abiertos y no fijos). Devuelve { dice, opciones:[{ etiqueta, accion }] }.
// accion = { ir: 'estantes'|'estante'|'destino'|'lista'|'fin', estante?, tipo?, cuarto? } o { comprar: tipo, cuarto }.
function charla(paso, ctx) {
  const { tienda } = ctx, D = tienda.dice;
  const azar = ctx.azar ?? Math.random;
  if (!paso || paso.en === 'saludo') {
    return { dice: D.saludo[Math.floor(azar() * D.saludo.length)], opciones: [{ etiqueta: 'Ver estantes', accion: { ir: 'estantes' } }, { etiqueta: 'Ver lista', accion: { ir: 'lista' } }] };
  }
  const lista = estantes(tienda, ctx.piezas, ctx.temporadas);
  if (paso.en === 'estantes') {
    return { dice: '¿Qué estante te enseño?', opciones: lista.map((e) => ({ etiqueta: `${e.emoji} ${e.letrero}`, accion: { ir: 'estante', estante: e.id } })) };
  }
  if (paso.en === 'estante') {
    const e = lista.find((x) => x.id === paso.estante);
    if (!e || !e.items.length) return { dice: D.nada, opciones: [{ etiqueta: 'Otro estante', accion: { ir: 'estantes' } }] };
    return {
      dice: e.dice,
      opciones: e.items.map((i) => ({ etiqueta: `${i.emoji} ${i.nombre} · 🍪 ${i.precio}`, accion: { ir: 'destino', tipo: i.tipo, estante: e.id }, apagada: i.fuera || i.precio > (ctx.galletas || 0) })).concat([{ etiqueta: 'Otro estante', accion: { ir: 'estantes' } }]),
    };
  }
  if (paso.en === 'destino') {
    const p = ctx.piezas[paso.tipo], i = lista.flatMap((e) => e.items).find((x) => x.tipo === paso.tipo);
    if (!p || !i) return { dice: D.nada, opciones: [{ etiqueta: 'Otro estante', accion: { ir: 'estantes' } }] };
    if (i.fuera) return { dice: llenar(D.fuera, { temporada: i.temporada }), opciones: [{ etiqueta: 'Otro estante', accion: { ir: 'estantes' } }] };
    if (p.precio > (ctx.galletas || 0)) return { dice: llenar(D.faltan, { n: p.precio - (ctx.galletas || 0) }), opciones: [{ etiqueta: 'Otro estante', accion: { ir: 'estantes' } }] };
    const libres = (ctx.cuartos || []).filter((c) => !c.lleno);
    return {
      dice: D.elegir,
      opciones: libres.map((c) => ({ etiqueta: `${c.emoji} ${c.nombre}`, accion: { comprar: paso.tipo, cuarto: c.id } }))
        .concat([{ etiqueta: '📦 Al baúl', accion: { comprar: paso.tipo, cuarto: null } }, { etiqueta: 'Mejor no', accion: { ir: 'estante', estante: paso.estante } }]),
    };
  }
  return { dice: D.adios, opciones: [] };
}

// Encargos: la caja comprada viaja con un compa y aparece en su cuarto cuando llega (o sola, tras unos segundos, si no se está viendo).
function encargoListo(encargo, ahoraMs, tienda) {
  return ahoraMs - encargo.desde >= tienda.encargo.segundos * 1000;
}

export { estantes, vendedores, cargador, charla, encargoListo, llenar };
