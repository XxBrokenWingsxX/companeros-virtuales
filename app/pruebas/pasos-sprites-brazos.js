// 4.12.0: brazos con balanceo en sprites (cajas hechas a mano en la hoja). Sprite falso generado aquí; nada privado.
module.exports = async (ctx) => {
  const { BrowserWindow, dialog, nativeImage } = require('electron');
  const fs = require('fs'), os = require('os'), path = require('path');
  const t = require('./lib')(ctx);
  const { normalizar } = require('../src/modelos');
  const caja = { x: 0.1, y: 0.4, w: 0.2, h: 0.3 };
  t.ok('modelos: cajas válidas se conservan', !!normalizar({ tipo: 'sprite', hoja: { cw: 100, ch: 100, n: 2, brazos: { izq: caja, der: { ...caja, x: 0.7 } } } }).hoja.brazos);
  t.ok('modelos: caja rota → sin balanceo', !normalizar({ tipo: 'sprite', hoja: { cw: 100, ch: 100, n: 2, brazos: { izq: caja, der: { x: 0.9, y: 0, w: 0.5, h: 1 } } } }).hoja.brazos);
  await t.listo();
  const cw = 100, ch = 100, n = 3, px = Buffer.alloc(cw * n * ch * 4);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw * n; x++) if (Math.hypot((x % cw - 50) / 45, (y - 50) / 48) <= 1) px.set([200, 120, 90, 255], (y * cw * n + x) * 4);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sprite-brazos-')), png = path.join(dir, 'brazos.png');
  fs.writeFileSync(png, nativeImage.createFromBitmap(px, { width: cw * n, height: ch }).toPNG());
  fs.writeFileSync(path.join(dir, 'brazos.json'), JSON.stringify({ nombre: 'Brazos', hoja: { cw, ch, n, anim: { quieto: [0], caminar: [1, 2], agachado: [0] }, brazos: { izq: caja, der: { ...caja, x: 0.7 } } } }));
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [png] });
  const id = await t.P(`app.modelos.importar().then((r) => r.nuevos[0].id)`);
  const kind = 'ext_' + id;
  await t.mascotas([kind, 'capi']);
  await t.P(`app.accion('esconder', true); document.querySelector('#btn-cuarto').click(); 0`);
  let w = null; await t.hasta(async () => (w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('cuarto.html'))));
  await t.espera(3000);
  const C = (c) => t.js(w, c), O = `__cuarto.mascotas.get('h0')`;
  t.ok('el sprite trae dos pivotes de brazo', await C(`(() => { let n = 0; ${O}.modeloM.traverse((x) => { if (x.userData.brazoPivote) n++; }); return n === 2; })()`));
  await C(`(() => { const o = ${O}; o.espera = 0; o.pos.set(2, 0, .5); o.g.position.copy(o.pos); o.ruta = [{ pos: o.pos.clone().set(-2, 0, 2) }]; })(); 0`);
  const rots = new Set();
  for (let i = 0; i < 8; i++) { await t.espera(250); rots.add(await C(`(() => { let r = 0; ${O}.modeloM.traverse((x) => { if (x.userData.brazoPivote === 'izq') r = x.rotation.z; }); return +r.toFixed(2); })()`)); }
  t.ok('al caminar el brazo se balancea', rots.size > 2, JSON.stringify([...rots]));
  await t.foto(w, 'sprite-brazos');
  await t.ajuste('sprites.brazos', false);
  await t.espera(600);
  t.ok('apagado: los brazos quedan quietos', await C(`(() => { let r = 1; ${O}.modeloM.traverse((x) => { if (x.userData.brazoPivote === 'izq') r = x.rotation.z; }); return r === 0; })()`));
  t.resumen();
};
