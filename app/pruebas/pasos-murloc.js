// Murlocito caminando a izquierda y derecha (escritorio y casita): fotos y que no se vea chueco.
module.exports = async (ctx) => {
  const { BrowserWindow } = require('electron');
  const t = require('./lib')(ctx);
  await t.listo();
  await t.mascotas(['murloc', 'bolita']);
  for (const [lado, dir] of [['derecha', 1], ['izquierda', -1]]) {
    // quietos en su lugar pero en pose de caminar (sin contoneo), para ver solo el giro
    await t.O(`(() => { const w = __mascotas; w.pets.forEach((p, i) => { p.update = () => {}; p.x = 400 + i * 300; p.y = w.ground; p.air = false; p.state = 'walk'; p.walkPhase = 0; p.dir = ${dir}; p.bubble = null; }); })(); 0`);
    await t.espera(1500);
    await t.foto(ctx.ventanas().overlay, 'escritorio-' + lado);
  }
  await t.P(`app.accion('esconder', true); document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; await t.hasta(async () => (cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html'))));
  await t.espera(3000);
  const C = (c) => t.js(cw, c);
  await C(`app.cuarto.desbloquear('sala')`);
  for (const [lado, s] of [['derecha', 1], ['izquierda', -1]]) {
    await C(`(() => { const o = __cuarto.mascotas.get('h0'); o.dormida = false; o.cuarto = __cuarto.actual; o.espera = 0; o.pos.set(${-s * 2}, 0, ${s * 1.2 + 1}); o.g.position.copy(o.pos); o.ruta = [{ pos: o.pos.clone().set(${s * 2}, 0, ${-s * 1.2 + 1}) }]; })(); 0`);
    await t.espera(1300);
    await t.foto(cw, 'casita-' + lado);
  }
  const [cx, alto] = await C(`(async () => { const T = await import('three'), P = await import('../renderer/personajes.js'); const b = new T.Box3().setFromObject(P.makePeluche('murloc').userData.rig.log); return [b.getCenter(new T.Vector3()).x, b.max.y - b.min.y]; })()`);
  t.ok('la lanza va derecha (sin inclinación propia)', alto < .3, alto);
  t.ok('la lanza va centrada en el cuerpo', Math.abs(cx) < .05, cx);
  t.resumen();
};
