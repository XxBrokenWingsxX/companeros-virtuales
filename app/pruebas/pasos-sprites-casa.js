// Los compas propios (ext_*) se ven en la casita como su sprite (no como bolita), en todos los cuartos. Usa un sprite falso generado aquí.
module.exports = async (ctx) => {
  const { BrowserWindow, dialog, nativeImage, app } = require('electron');
  const fs = require('fs'), os = require('os'), path = require('path');
  const t = require('./lib')(ctx);
  await t.listo();
  // hoja falsa de 4 cuadros de 120x100 (un "gordito" ancho): cuerpo de un color distinto por cuadro y fondo transparente
  const cw = 120, ch = 100, n = 4, px = Buffer.alloc(cw * n * ch * 4);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw * n; x++) {
    const c = Math.floor(x / cw);
    if (Math.hypot((x % cw - 60) / 55, (y - 50) / 50) <= 1) px.set([60 * c, 90, 255 - 60 * c, 255], (y * cw * n + x) * 4);
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sprite-falso-')), png = path.join(dir, 'falso.png');
  fs.writeFileSync(png, nativeImage.createFromBitmap(px, { width: cw * n, height: ch }).toPNG());
  fs.writeFileSync(path.join(dir, 'falso.json'), JSON.stringify({ nombre: 'Falso', hoja: { cw, ch, n, anim: { quieto: [0], caminar: [1, 2], agachado: [3] } } }));
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [png] });
  const id = await t.P(`app.modelos.importar().then((r) => r.nuevos[0].id)`);
  const kind = 'ext_' + id;
  await t.mascotas([kind, 'capi']);
  await t.P(`app.accion('esconder', true); document.querySelector('#btn-cuarto').click(); 0`);
  let w = null; await t.hasta(async () => (w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('cuarto.html'))));
  await t.espera(3000);
  const C = (c) => t.js(w, c), O = `__cuarto.mascotas.get('h0')`;
  t.ok('la casita registra el modelo propio', await C(`!!SPECIES['${kind}']?.sprite`));
  t.ok('se dibuja su sprite, no una bolita', await C(`!!${O}?.sprite && !${O}.modeloM.userData.rig`));
  t.ok('proyecta sombra', await C(`${O}.modeloM.children[0].castShadow`));
  // por cuarto: se pone ahí, camina hacia la izquierda y se revisa la pose
  for (const c of ['dormitorio', 'jardin']) {
    if (c !== 'dormitorio') { await t.P(`app.ponerVida('galletas', 5000); 0`); await t.espera(600); await C(`app.cuarto.desbloquear('${c}')`); await t.espera(600); }
    await C(`(() => { __cuarto.ir('${c}'); const o = ${O}; o.cuarto = '${c}'; o.espera = 0; o.pos.set(2, 0, .5); o.g.position.copy(o.pos); o.ruta = [{ pos: o.pos.clone().set(-2, 0, 2) }]; })(); 0`);
    await t.espera(900);
    const r = await C(`(() => { const o = ${O}, s = o.g.scale; return { v: o.g.visible, sx: s.x, sy: s.y, cuadro: o.cuadro, z: o.g.rotation.z, off: o.modeloM.children[0].material.map.offset.x }; })()`);
    t.ok(c + ': visible, de pie y sin deformar', r.v && r.z === 0 && Math.abs(Math.abs(r.sx) - r.sy) < 1e-9 && Math.abs(r.sy - .5) < 1e-9, JSON.stringify(r));
    t.ok(c + ': camina con sus cuadros y se voltea', (r.cuadro === 1 || r.cuadro === 2) && r.off === r.cuadro / n && r.sx < 0, JSON.stringify(r));
    await t.foto(w, 'sprite-' + c);
  }
  const bolita = (k) => C(`import('../panel/miniaturas.js').then((m) => m.modelo('${k}')).then((g) => !!g.userData.rig && !g.userData.sprite)`);
  t.ok('un kind sin registrar cae a bolita', await bolita('ext_noexiste'));
  fs.unlinkSync(path.join(app.getPath('userData'), 'modelos', id + '.png'));
  t.ok('si falta el archivo cae a bolita', await bolita(kind));
  fs.rmSync(dir, { recursive: true, force: true });
  t.resumen();
};
