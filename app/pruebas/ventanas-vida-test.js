// 3.17.0: lógica de sentarse / asomarse / esconderse detrás de ventanas (sin Electron: mundo y compas de mentira).
const assert = require('assert');
let n = 0;
const ok = (nombre, f) => Promise.resolve().then(f).then(() => { n++; console.log('OK   ', nombre); }, (e) => { console.log('FALLA', nombre, e.message); process.exitCode = 1; });

const mkPet = (o = {}) => ({
  x: 100, y: 800, w: 100, h: 120, state: 'idle', timer: 0, targetX: null, air: false, dragged: false, oculto: false, ocupada: false,
  say() {}, kick() {}, setState(s, t = 0) { this.state = s; this.timer = t; if (s !== 'walk') { this.targetX = null; this.onArrive = null; } },
  goTo(x, cb) { this.state = 'walk'; this.targetX = x; this.onArrive = cb; }, free() { return this.state === 'idle' && !this.air && !this.ocupada; }, ...o,
});
const mkWorld = (pets, plataformas) => ({ W: 1920, H: 900, ground: 800, pets, plataformas, protector: false });

(async () => {
  const { tapado, ventanaParaEsconderse, crearVentanasVida } = await import('../renderer/ventanas-vida.js');
  const mk = (w, ajustes = {}) => crearVentanasVida(w, { on: (k) => ajustes[k] !== false, calmado: () => true, visibles: () => w.pets });

  await ok('tapado: izq, der y arriba cortan el lado correcto', () => {
    assert.ok(tapado({ lado: 'izq', v: 500 }, 600, 0) && !tapado({ lado: 'izq', v: 500 }, 400, 0));
    assert.ok(tapado({ lado: 'der', v: 500 }, 400, 0) && !tapado({ lado: 'der', v: 500 }, 600, 0));
    assert.ok(tapado({ lado: 'arriba', v: 300 }, 0, 400) && !tapado({ lado: 'arriba', v: 300 }, 0, 200));
    assert.ok(!tapado(null, 1, 1));
  });
  await ok('ventanaParaEsconderse: pide ventana que llegue al piso, alta y con sitio afuera', () => {
    const p = mkPet({ x: 100 });
    assert.strictEqual(ventanaParaEsconderse({ x: 600, y: 200, w: 800, h: 620 }, p, 800, 1920), 'izq');
    assert.strictEqual(ventanaParaEsconderse({ x: 600, y: 200, w: 800, h: 300 }, p, 800, 1920), null, 'no llega al piso');
    assert.strictEqual(ventanaParaEsconderse({ x: 600, y: 760, w: 800, h: 100 }, p, 800, 1920), null, 'más baja que el compa');
    assert.strictEqual(ventanaParaEsconderse({ x: 0, y: 200, w: 900, h: 620 }, mkPet({ x: 1000 }), 800, 1920), 'der');
    assert.strictEqual(ventanaParaEsconderse({ x: 50, y: 200, w: 900, h: 620 }, mkPet({ x: 300 }), 800, 1920), null, 'ya está enfrente: no se mete de golpe');
  });
  await ok('asomarse: se hunde, recorta por arriba y vuelve a salir', () => {
    const r = { x: 300, y: 300, w: 600, h: 500 };
    const p = mkPet({ x: 500, y: 300, sobre: r, vida: { tipo: 'asomo', hasta: Date.now() + 5000 } });
    const w = mkWorld([p], [r]); const v = mk(w);
    for (let i = 0; i < 120; i++) v.actualizar(1 / 30);
    assert.ok(p.hundido > p.h * 0.5, 'hundido ' + p.hundido);
    assert.deepStrictEqual(p.recorte, { lado: 'arriba', v: 300 });
    p.vida.hasta = Date.now() - 1; p.proximoVida = Date.now() + 9e6;
    for (let i = 0; i < 200; i++) v.actualizar(1 / 30);
    assert.strictEqual(p.recorte, null); assert.strictEqual(p.vida, null); assert.ok(p.hundido === 0);
  });
  await ok('sentado: marca sentado y lo suelta al acabar o si lo agarran', () => {
    const r = { x: 300, y: 300, w: 600, h: 500 };
    const p = mkPet({ y: 300, sobre: r, sentado: true, vida: { tipo: 'sentado', hasta: Date.now() + 5000 } });
    const w = mkWorld([p], [r]); const v = mk(w);
    v.actualizar(0.03); assert.ok(p.sentado);
    p.dragged = true; v.actualizar(0.03);
    assert.ok(!p.sentado && !p.vida);
  });
  await ok('esconderse: entra, queda detrás con recorte, sale por el mismo lado', () => {
    const r = { x: 600, y: 200, w: 800, h: 620 };
    const p = mkPet({ x: 100 });
    const w = mkWorld([p], [r]); const v = mk(w);
    for (let i = 0; i < 400 && !p.detras; i++) v.pensar();
    assert.ok(p.detras && p.detras.lado === 'izq', 'no empezó');
    assert.deepStrictEqual(p.recorte, undefined);   // todavía no corrió actualizar
    v.actualizar(0.03); assert.deepStrictEqual(p.recorte, { lado: 'izq', v: 600 });
    p.x = 700; p.onArrive(p); v.actualizar(0.03);
    assert.strictEqual(p.detras.fase, 'oculto');
    p.detras.hasta = Date.now() - 1; v.actualizar(0.03);
    assert.strictEqual(p.detras.fase, 'saliendo'); assert.ok(p.targetX < 600);
    p.x = p.targetX; p.onArrive(p); v.actualizar(0.03);
    assert.ok(!p.detras && !p.recorte);
  });
  await ok('esconderse: si la ventana se va, el compa queda libre; si se mueve, lo sigue', () => {
    const r = { x: 600, y: 200, w: 800, h: 620 };
    const p = mkPet({ x: 700, detras: { r, lado: 'izq', fase: 'oculto', hasta: Date.now() + 99999 } });
    const w = mkWorld([p], [r]); const v = mk(w);
    v.ventanasCambiaron([{ x: 650, y: 200, w: 800, h: 620 }]);
    assert.strictEqual(p.x, 750); assert.strictEqual(p.detras.r.x, 650);
    v.ventanasCambiaron([]);
    assert.ok(!p.detras);
  });
  await ok('apagado: sin ajuste no se esconde ni se asoma', () => {
    const r = { x: 600, y: 200, w: 800, h: 620 };
    const p = mkPet({ x: 100 }); const w = mkWorld([p], [r]);
    const v = mk(w, { ventanasEsconderse: false });
    for (let i = 0; i < 500; i++) v.pensar();
    assert.ok(!p.detras);
    const q = mkPet({ y: 200, x: 700, sobre: r }); const w2 = mkWorld([q], [r]);
    const v2 = mk(w2, { ventanasAsomarse: false, ventanasSentarse: false });
    for (let i = 0; i < 500; i++) v2.actualizar(0.5);
    assert.ok(!q.vida);
    const v3 = mk(w2, { ventanas: false }); q.vida = { tipo: 'sentado', hasta: Date.now() + 9e3 }; q.sentado = true;
    v3.actualizar(0.03); assert.ok(!q.vida && !q.sentado);
  });
  console.log(n === 7 ? 'todo bien' : `solo ${n} de 7`);
})();
