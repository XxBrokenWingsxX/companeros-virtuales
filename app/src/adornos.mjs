// Adornos animados de temporada (4.25.0, puro: sin Electron ni pantalla). Datos: app/adornos.json.
// plan() dice QUÉ adornos van en una zona y DÓNDE (porcentajes de la pantalla); adornos-dibujo.js solo los pinta.
// Es determinista (misma semilla = mismas posiciones) para que las capturas y las pruebas siempre den lo mismo.
const LUGARES = ['cae', 'suelo', 'arriba'];

// número pseudoaleatorio con semilla (mulberry32)
function azar(semilla) {
  let a = semilla >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const semillaDe = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// ids de temporadas festivas activas hoy (catalogo.json → temporadas con desde/hasta MM-DD) que tienen adornos propios
function festivosDe(fecha, temporadas, datos) {
  const h = String(fecha.getMonth() + 1).padStart(2, '0') + '-' + String(fecha.getDate()).padStart(2, '0');
  return Object.keys(datos?.festivos || {}).filter((id) => { const t = temporadas?.[id]; return t && (t.desde <= t.hasta ? h >= t.desde && h <= t.hasta : h >= t.desde || h <= t.hasta); });
}

// o = { tema, zona, quieto?, festivos?: [ids], activo?: false apaga todo, ancho?: % de la ventana que es escena (el resto es un panel; por defecto 100) }
// → [{ forma, lugar, x, y, tam, rot, dur, ret, amp, color, anima }]   (x e y en % de la ventana; tam en px; dur/ret en s)
function plan(datos, o) {
  if (!datos || o.activo === false) return [];
  const tema = datos.temas?.[o.tema]; if (!tema) return [];
  const z = tema[o.zona] || tema._base || {};
  const grupos = Object.fromEntries(LUGARES.map((l) => [l, [...(z[l] || [])]]));
  for (const f of o.festivos || []) for (const l of LUGARES) grupos[l].push(...(datos.festivos?.[f]?.[l] || []));
  const rnd = azar(semillaDe(o.tema + '|' + o.zona)), r = (a, b) => a + (b - a) * rnd();
  const out = [];
  for (const lugar of LUGARES) for (const g of grupos[lugar]) {
    const f = datos.formas[g.forma]; if (!f) continue;
    // en modo quieto no cae nada (se queda en cero), lo demás se dibuja sin moverse
    if (o.quieto && lugar === 'cae') continue;
    for (let i = 0; i < g.n; i++) {
      const color = f.colores[Math.floor(rnd() * f.colores.length)];
      const base = { forma: g.forma, lugar, color, anima: !o.quieto, rot: 0, tam: f.w };
      if (lugar === 'cae') out.push({ ...base, x: r(2, 96), y: -6, tam: Math.round(f.w * r(1.3, 2.2)), rot: Math.round(r(-40, 40)), dur: +r(9, 18).toFixed(1), ret: +(-r(0, 18)).toFixed(1), amp: Math.round(r(14, 46)) });
      else if (lugar === 'suelo') { const lado = rnd() < .5; out.push({ ...base, x: lado ? r(2, 22) : r(76, 96), y: r(9, 17), tam: Math.round(f.w * r(1.7, 2.5)), rot: Math.round(r(-8, 8)) }); }
      else out.push({ ...base, x: +((i + .5) / g.n * 100 + r(-2, 2)).toFixed(1), y: +(r(2, 7) + (i % 2) * 2.5).toFixed(1), tam: Math.round(f.w * 1.4), dur: +r(1.6, 3.2).toFixed(1), ret: +(-r(0, 3)).toFixed(1) });
    }
  }
  const k = (o.ancho || 100) / 100;
  return out.slice(0, datos.max || 24).map((a) => ({ ...a, x: +(a.x * k).toFixed(1) }));
}

// errores del contrato: [] si todo cuadra (lo corre cv chequeo)
function validar(datos, cuartos) {
  const e = [];
  for (const [t, zonas] of Object.entries(datos?.temas || {})) {
    if (!zonas._base) e.push(`tema ${t}: falta _base`);
    for (const [z, g] of Object.entries(zonas)) {
      if (z !== '_base' && z !== 'panel' && cuartos && !cuartos[z]) e.push(`tema ${t}: la zona ${z} no es un cuarto`);
      for (const l of Object.keys(g)) { if (!LUGARES.includes(l)) e.push(`tema ${t}/${z}: lugar raro ${l}`); for (const x of g[l]) if (!datos.formas[x.forma]) e.push(`tema ${t}/${z}: forma ${x.forma} no existe`); }
    }
  }
  for (const [id, f] of Object.entries(datos?.formas || {})) if (!f.svg || !f.colores?.length) e.push(`forma ${id}: sin svg o sin colores`);
  return e;
}
export { plan, validar, festivosDe, azar, LUGARES };
