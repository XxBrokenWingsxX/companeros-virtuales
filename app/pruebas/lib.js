// Pasos comunes de las pruebas (así cada pasos-*.js no repite la preparación).
//   const t = require('./lib')({ ventanas, foto, js, espera });
//   await t.listo();                          // espera, cierra la bienvenida
//   await t.mascotas(['capi','tibu']);        // pone esas mascotas (por defecto, los 9 compas con KINDS)
//   await t.reloj(12);                        // fija la hora del mundo (para ropa de noche/día)
//   t.ok('nombre', condicion, 'detalle'); t.resumen();   // imprime OK/FALLA y "TODO BIEN n/m"
// Las pruebas viejas siguen funcionando igual; las nuevas (y cv lab) usan esto.
const KINDS = ['capi', 'tibu', 'zana', 'cala', 'flan', 'yemita', 'bolita', 'murloc', 'serpi'];

module.exports = ({ ventanas, foto, js, espera }) => {
  const res = [];
  const t = {
    KINDS, foto, js, espera,
    O: (c) => js(ventanas().overlay, c),       // JS en la ventana de los compas
    P: (c) => js(ventanas().panel, c),         // JS en el panel
    ok(nombre, cond, extra = '') { res.push(!!cond); console.log(cond ? 'OK   ' : 'FALLA', nombre, extra); return !!cond; },
    resumen() { console.log(res.every(Boolean) ? 'TODO BIEN' : 'HAY FALLAS', res.filter(Boolean).length + '/' + res.length); return res.every(Boolean); },
    async hasta(cond, ms = 15000, cada = 150) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await cond()) return true; await espera(cada); } return false; },
    async bienvenida() { for (let i = 0; i < 4; i++) { await t.P(`document.querySelector('.bienvenida .primario')?.click()`).catch(() => {}); await espera(150); } },
    async listo(ms = 1500) { await espera(ms); await t.bienvenida(); await t.sinDisfrazDeTemporada(); },
    // en diciembre (Santa), Halloween, etc. el disfraz de fecha tapa ropa y premios: las pruebas lo apagan para no depender del calendario
    async sinDisfrazDeTemporada() { await t.P(`app.poner('fechas.disfraces', false).then(() => 0)`).catch(() => {}); await t.O(`(__mascotas.disfraz = null, 0)`).catch(() => {}); },
    // pone mascotas: kinds = lista de especies; extra = campos para todas (tam, accesorio, personalidad…)
    async mascotas(kinds = KINDS, extra = {}) {
      await t.P(`(async () => { const d = await app.inicio(); await app.poner('rutinas.activo', false); const base = d.ajustes.mascotas[0]; await app.poner('mascotas', ${JSON.stringify(kinds)}.map((k, i) => ({ ...base, id: 'h' + i, kind: k, nombre: k, activo: true, tam: 'mediano', accesorio: 'ninguno', ...${JSON.stringify(extra)} }))); await app.poner('juguetes', { pelota: false, camita: false, comedero: false, pos: {} }); })(); 0`);
      await espera(Math.max(3000, kinds.length * 600));
    },
    async ajuste(ruta, valor) { return t.P(`app.poner(${JSON.stringify(ruta)}, ${JSON.stringify(valor)}).then(() => 0)`); },
    // fija la hora del mundo: horas (0-23.99)
    async reloj(hora = 12) { return t.O(`(() => { const w = __mascotas; const n = new Date(); w.relojExtra = new Date(n.getFullYear(), n.getMonth(), n.getDate(), ${Math.floor(hora)}, ${Math.round((hora % 1) * 60)}, 0) - n; return 0; })()`); },
    async clima(c) { return t.O(`(() => { const w = __mascotas; w.clima = ${JSON.stringify({ temp: 20, sens: 20, viento: 0, code: 0, dia: true, tipo: 'sol', ...c })}; return 0; })()`); },
    // deja a todos quietos en fila, de frente, listos para foto; en 1280 px caben ~6, así que `desde` corre la fila (los de antes quedan fuera de pantalla)
    async enFila(ropa, desde = 0) {
      return t.O(`(() => { const w = __mascotas; w.pets.forEach((p, i) => { ${ropa ? `p.ropa = () => ${JSON.stringify(Array.isArray(ropa) ? ropa : [ropa])};` : ''} p.x = 105 + (i - ${desde}) * 200; p.y = w.ground; p.air = false; p.vx = 0; p.setState('espera', 999); p.ocupada = true; p.dir = 1; p.bubble = null; }); return 0; })()`);
    },
    estadoMascotas: () => t.O(`JSON.stringify(__mascotas.pets.map(p => ({ id: p.id, kind: p.kind, nombre: p.nombre, estado: p.state, x: Math.round(p.x), y: Math.round(p.y), ropa: (p.ropa ? p.ropa() : []).join('+') })))`).then(JSON.parse),
  };
  return t;
};
