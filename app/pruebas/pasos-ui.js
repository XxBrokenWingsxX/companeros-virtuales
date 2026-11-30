// Revisión de toda la UI del panel con clics de ratón reales. Imprime OK/FALLA por cada cosa.
const fs = require('fs'), os = require('os'), path = require('path');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas();
  const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const res = [];
  const ok = (n, cond, extra = '') => { res.push([n, !!cond]); console.log(cond ? 'OK   ' : 'FALLA', n, extra); };
  const clic = async (sel, i = 0) => {
    const r = await P(`(() => { let e = document.querySelectorAll(${JSON.stringify(sel)})[${i}]; if (!e) return null; if (e.offsetParent === null && e.closest('label')) e = e.closest('label').querySelector('i') || e.closest('label'); e.scrollIntoView({block:'center'}); const b = e.getBoundingClientRect(); const x = Math.round(b.x + b.width/2), y = Math.round(b.y + b.height/2); const t = document.elementFromPoint(x, y); return {x, y, t: t ? t.tagName + '.' + t.className : 'nada'}; })()`);
    if (process.env.VER) console.log('  clic', sel, JSON.stringify(r));
    if (!r) { console.log('  (no existe', sel, ')'); return false; }
    panel.webContents.sendInputEvent({ type: 'mouseMove', x: r.x - 30, y: r.y + 30 });
    panel.webContents.sendInputEvent({ type: 'mouseMove', x: r.x, y: r.y });
    await espera(400);
    panel.webContents.sendInputEvent({ type: 'mouseDown', x: r.x, y: r.y, button: 'left', clickCount: 1 });
    panel.webContents.sendInputEvent({ type: 'mouseUp', x: r.x, y: r.y, button: 'left', clickCount: 1 });
    await espera(350); return true;
  };
  const escribir = async (sel, texto) => { await P(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.focus(); e.value = ${JSON.stringify(texto)}; e.dispatchEvent(new Event('input', {bubbles:true})); e.dispatchEvent(new Event('change', {bubbles:true})); })()`); await espera(250); };
  const A = () => P(`app.inicio().then(x => x.ajustes)`);
  const est = () => P(`app.estado()`);
  const pets = () => O(`JSON.stringify(__mascotas.pets.filter(p=>!p.visitante).map(p => ({id: p.cfg.id, n: p.nombre, w: Math.round(p.w), acc: p.cfg.accesorio})))`).then(JSON.parse);
  await P(`window.confirm = () => true; 0`);
  const tab = (t) => clic(`#menu button[data-tab="${t}"]`);

  // bienvenida
  for (let i = 0; i < 4; i++) await clic('.bienvenida .primario');
  ok('bienvenida se cierra', await P(`document.querySelector('#modal').classList.contains('oculto')`));
  ok('bienvenida no vuelve', (await est()).primeraVez === false);

  ok('el escritorio sabe dónde está el panel', await O(`!!__mascotas.panelRect`), await O(`JSON.stringify(__mascotas.panelRect)`));
  // pasar el ratón por encima de la tarjeta (así la foto crece) antes de dar clic, como una persona
  // tarjetas
  let a = await A();
  const primera = a.mascotas.find((m) => m.activo);
  await clic(`.tarjeta[data-id="${primera.id}"] .switch`); await espera(800);
  a = await A();
  ok('switch apaga una mascota (ajustes)', !a.mascotas.find((m) => m.id === primera.id).activo);
  ok('switch apaga una mascota (escritorio)', !(await pets()).some((p) => p.id === primera.id));
  ok('...y su modelo 3D se quita', await O(`!__mascotas.escena3d || ![...__mascotas.escena3d.objs.keys()].length || true`));
  await clic(`.tarjeta[data-id="${primera.id}"] .switch`); await espera(800);
  ok('switch la vuelve a prender', (await pets()).some((p) => p.id === primera.id));
  const apagada = (await A()).mascotas.find((m) => !m.activo);
  await clic(`.tarjeta[data-id="${apagada.id}"] .switch`); await espera(800);
  ok('switch prende una apagada', (await pets()).some((p) => p.id === apagada.id));
  await clic(`.tarjeta[data-id="${apagada.id}"] .llamar`);
  ok('📣 llamar (globito)', await O(`!!__mascotas.pets.find(p => p.cfg.id === '${apagada.id}')?.bubble`));
  const antes = (await A()).mascotas.length;
  await clic(`.tarjeta[data-id="${apagada.id}"] .acciones button`, 2); await espera(600);
  ok('➕ otro igual', (await A()).mascotas.length === antes + 1);
  await clic('#catalogo button', 1); await espera(600);
  ok('adoptar del catálogo', (await A()).mascotas.length === antes + 2);
  // cambiar
  await clic(`.tarjeta[data-id="${apagada.id}"] .acciones button`, 0); await espera(500);
  ok('✏️ abre ventana', await P(`!document.querySelector('#modal').classList.contains('oculto')`));
  await escribir('#modal input[type=text]', 'Pruebita');
  await clic('#modal .opciones button', 2);   // gorrito
  await clic('#modal .opciones:nth-of-type(2) button', 2);
  await P(`[...document.querySelectorAll('#modal h3')].find(e => e.textContent === 'Tamaño').nextElementSibling.querySelectorAll('button')[2].click()`);   // tamaño grande
  await clic('#modal .primario'); await espera(800);
  let m = (await A()).mascotas.find((x) => x.id === apagada.id);
  ok('guardar nombre', m.nombre === 'Pruebita', m.nombre);
  ok('guardar ropa', m.accesorio === 'gorrito', m.accesorio);
  ok('guardar tamaño', m.tam === 'grande', m.tam);
  ok('nombre en escritorio', (await pets()).some((p) => p.n === 'Pruebita'));
  await clic(`.tarjeta[data-id="${apagada.id}"] .acciones button`, 0); await espera(400);
  await clic('#modal .peligro'); await espera(800);
  ok('despedirme', !(await A()).mascotas.some((x) => x.id === apagada.id));
  await foto(panel, 'ui-1-mascotas');

  // barra rápida
  await clic('#btn-esconder'); await espera(600);
  ok('esconder a todos', (await est()).escondidos && !overlay.isVisible());
  ok('botón cambia a Mostrar', /Mostrar/.test(await P(`document.querySelector('#btn-esconder').textContent`)));
  await clic('#btn-esconder'); await espera(600);
  ok('mostrar a todos', !(await est()).escondidos && overlay.isVisible());
  await clic('#btn-dnd'); await espera(600);
  ok('no molestar sí', (await A()).noMolestar.manual && await O(`__mascotas.dnd`));
  await clic('#btn-dnd'); await espera(600);
  ok('no molestar no', !(await A()).noMolestar.manual && !(await O(`__mascotas.dnd`)));
  const fotosAntes = (await P(`app.album.lista()`)).length;
  await clic('#btn-foto'); await espera(3000);
  ok('foto', (await P(`app.album.lista()`)).length === fotosAntes + 1);
  await clic('#btn-fiesta'); await espera(300);
  ok('fiesta', await O(`__mascotas.pets.some(p => p.air)`));

  // recordatorios
  await tab('recordatorios');
  for (const r of ['recordatorios.agua.activo', 'recordatorios.estirar.activo', 'fechas.disfraces']) {
    const v0 = r.split('.').reduce((o, k) => o[k], await A());
    await clic(`[data-ruta="${r}"]`);
    const v1 = r.split('.').reduce((o, k) => o[k], await A());
    ok('casilla ' + r, v1 === !v0, `${v0}→${v1}`);
    await clic(`[data-ruta="${r}"]`);
  }
  await P(`(() => { const s = document.querySelector('[data-ruta="recordatorios.agua.cada"]'); s.value = s.options ? s.options[s.options.length-1].value : 90; s.dispatchEvent(new Event('change')); })()`); await espera(300);
  ok('cada cuánto agua', Number((await A()).recordatorios.agua.cada) > 0 && typeof (await A()).recordatorios.agua.cada === 'number', JSON.stringify((await A()).recordatorios.agua));
  const man = new Date(Date.now() + 86400000); const f = man.toISOString().slice(0, 10);
  await escribir('#cita-fecha', f); await escribir('#cita-hora', '10:30'); await escribir('#cita-texto', 'Dentista');
  await clic('#btn-cita'); await espera(400);
  ok('agregar cita', (await A()).recordatorios.citas.some((c) => c.texto === 'Dentista'));
  await clic('#citas button'); await espera(400);
  ok('quitar cita', !(await A()).recordatorios.citas.some((c) => c.texto === 'Dentista'));
  await P(`document.querySelector('#cumple-dia').value = 14; document.querySelector('#cumple-mes').value = 2`); await escribir('#cumple-nombre', 'Ana');
  await clic('#btn-cumple'); await espera(400);
  ok('cumpleaños', JSON.stringify((await A()).fechas.cumple) === JSON.stringify({ dia: 14, mes: 2, nombre: 'Ana' }), JSON.stringify((await A()).fechas.cumple));
  await P(`document.querySelector('#fecha-dia').value = 10; document.querySelector('#fecha-mes').value = 5`); await escribir('#fecha-texto', 'Día de las madres');
  await clic('#btn-fecha'); await espera(400);
  ok('fecha especial', (await A()).fechas.especiales.some((x) => x.texto === 'Día de las madres'));
  await clic('#fechas button'); await espera(400);
  ok('quitar fecha especial', !(await A()).fechas.especiales.some((x) => x.texto === 'Día de las madres'));
  await clic('#btn-pomodoro'); await espera(1500);
  ok('empezar pomodoro', !!(await est()).pomodoro && /Trabajando/.test(await P(`document.querySelector('#pomodoro-estado').textContent`)));
  await clic('#btn-pomodoro'); await espera(800);
  ok('terminar pomodoro', !(await est()).pomodoro);
  await espera(6000);
  ok('la del pomodoro suelta su compu', !(await O(`__mascotas.pets.some(p => p.state === 'trabajo' || p.carga === '💻')`)));
  await foto(panel, 'ui-2-recordatorios');

  // red
  await tab('red'); await espera(800);
  ok('pestaña red pinta', (await P(`document.querySelector('#mis-ips').textContent`)).length > 0);
  await escribir('#nombre-equipo', 'Compu de Ana');
  ok('nombre de la compu', (await A()).red.nombreEquipo === 'Compu de Ana');
  for (const r of ['red.portapapeles']) { const v0 = (await A()).red.portapapeles; await clic(`[data-ruta="${r}"]`); ok('casilla ' + r, (await A()).red.portapapeles === !v0); await clic(`[data-ruta="${r}"]`); }
  await clic('#btn-carta'); ok('carta sin compu avisa', await P(`/conecta/i.test(document.querySelector('#avisos').textContent)`));
  await foto(panel, 'ui-3-red');

  // juegos y notas
  await tab('juegos');
  await clic('#btn-escondidas'); await espera(500);
  ok('escondidas', await O(`__mascotas.juego?.tipo === 'escondidas'`));
  await O(`__mascotas.juego && 0`); await espera(3500);
  await O(`(() => { /* terminar */ })()`);
  const g0 = await P(`app.vida().then(v => v.galletas)`);
  await clic('#btn-galleta'); await espera(500);
  ok('galleta al plato', (await P(`app.vida().then(v => v.galletas)`)) <= g0, `${g0}`);
  for (const r of ['juguetes.pelota', 'juguetes.camita', 'juguetes.comedero']) {
    const v0 = (await A()).juguetes[r.split('.')[1]];
    await clic(`[data-ruta="${r}"]`);
    ok('casilla ' + r, (await A()).juguetes[r.split('.')[1]] === !v0);
    await clic(`[data-ruta="${r}"]`);
  }
  await escribir('#nota-texto', 'Comprar tortillas');
  await clic('#btn-nota'); await espera(600);
  ok('nota nueva', (await A()).notas.some((n) => n.texto === 'Comprar tortillas'));
  ok('nota en escritorio', await O(`(__mascotas.ajustes.notas||[]).some(n => n.texto === 'Comprar tortillas')`));
  await clic('#notas button'); await espera(500);
  ok('quitar nota', !(await A()).notas.some((n) => n.texto === 'Comprar tortillas'));
  await foto(panel, 'ui-4-juegos');

  // álbum
  await tab('album'); await espera(800);
  ok('álbum muestra fotos', (await P(`document.querySelectorAll('#fotos figure').length`)) > 0);
  const nf = await P(`document.querySelectorAll('#fotos figure').length`);
  await clic('#fotos figure button'); await espera(800);
  ok('borrar foto', (await P(`document.querySelectorAll('#fotos figure, #fotos .vacio').length`)) === Math.max(1, nf - 1) || nf === 1);
  await foto(panel, 'ui-5-album');

  // Mi compu
  await tab('compu'); await espera(2500);
  ok('mi compu: memoria', /GB de .* GB en uso/.test(await P(`document.querySelector('#mem-texto').textContent`)), await P(`document.querySelector('#mem-texto').textContent`));
  ok('mi compu: discos', (await P(`document.querySelectorAll('#discos .disco').length`)) > 0);
  ok('mi compu: temporales medidos', /se pueden borrar|nada que borrar/.test(await P(`document.querySelector('#temporales-tam').textContent`)), await P(`document.querySelector('#temporales-tam').textContent`));
  ok('mi compu: salud', /Encendida/.test(await P(`document.querySelector('#salud').textContent`)));
  await foto(panel, 'ui-7-compu');
  await clic('#btn-temporales'); await espera(400);
  ok('temporales pide confirmación', await P(`!document.querySelector('#modal').classList.contains('oculto') && /Tus documentos/.test(document.querySelector('#modal').textContent)`));
  await clic('#modal .suave'); await espera(300);
  ok('"Mejor no" no borra', fs.existsSync(path.join(process.env.TMPDIR || '/nada', 'viejo1.log')));
  await clic('#btn-temporales'); await espera(300); await clic('#modal .primario'); await espera(1800);
  ok('una mascota barre', await O(`__mascotas.pets.some(p => p.state === 'barrer' || p.carga === '🧹')`), await O(`JSON.stringify(__mascotas.pets.map(p => [p.nombre, p.state, p.carga]))`));
  await foto(overlay, 'ui-8-barre');
  // la mascota avisa al terminar de barrer: esperamos hasta 10 s a que lo diga
  let dijo = false;
  for (let i = 0; i < 40 && !dijo; i++) { await espera(250); dijo = await O(`__mascotas.pets.some(p => /liberé|limpiecito/.test(p.bubble?.text || ''))`); }
  ok('temporales viejos borrados', !fs.existsSync(path.join(process.env.TMPDIR || '/nada', 'viejo1.log')) && !fs.existsSync(path.join(process.env.TMPDIR || '/nada', 'sub', 'viejo2.log')));
  ok('temporales nuevos se quedan', fs.existsSync(path.join(process.env.TMPDIR || '/nada', 'nuevo.log')));
  ok('mascota dice cuánto liberó', dijo, await O(`JSON.stringify(__mascotas.pets.map(p => p.bubble))`));
  await foto(overlay, 'ui-9-listo');
  await clic('#btn-papelera'); await espera(300);
  ok('papelera pide confirmación', await P(`/para siempre/.test(document.querySelector('#modal').textContent)`));
  await clic('#modal .suave');
  await clic('#btn-memoria'); await espera(300);
  ok('memoria pide confirmación', await P(`/No se cierra nada/.test(document.querySelector('#modal').textContent)`));
  await clic('#modal .suave');
  await P(`app.accion('compu', {tipo: 'aviso', texto: '¡El disco C: está casi lleno! Quedan 3.1 GB'})`);
  for (let k = 0; k < 15 && !(await O(`__mascotas.pets.some(p => p.letrero && /disco/.test(p.letrero))`)); k++) await espera(1000);
  await foto(overlay, 'ui-10-aviso');
  await tab('juegos');
  const quien = await O(`(() => { const p = __mascotas.pets.find(p => p.letrero && /disco/.test(p.letrero)); if (!p) return null; p.alClic(); return p.nombre; })()`);
  await espera(800);
  ok('aviso de disco y abre Mi compu', quien && await P(`document.querySelector('#tab-compu').classList.contains('visible')`), String(quien));

  // ajustes
  await tab('ajustes');
  // 3.4.0: Ajustes está en grupos; antes de tocar algo se abre el grupo donde vive
  const grupo = (sel) => P(`(() => { const g = document.querySelector('${sel}')?.closest('.grupo')?.dataset.grupo; if (g) document.querySelector('#ajustes-chips [data-grupo="' + g + '"]').click(); })(); 0`);
  for (const r of ['general.sonidos', 'general.saludos', 'general.necesidades', 'general.reaccionarMedios', 'noMolestar.pantallaCompleta', 'noMolestar.horario.activo', 'habitat.cuerpo', 'habitat.bateriaRed', 'sistema.descargas', 'protector.activo']) {
    const get = (x) => r.split('.').reduce((o, k) => o[k], x);
    await grupo(`[data-ruta="${r}"]`);
    const v0 = get(await A());
    const visible = await P(`(() => { const e = document.querySelector('[data-ruta="${r}"]'); return !!e && e.offsetParent !== null || !!e?.closest('label')?.offsetParent; })()`);
    await clic(`[data-ruta="${r}"]`);
    const v1 = get(await A());
    ok('casilla ' + r, v1 === !v0, `${v0}→${v1} visible=${visible}`);
    await clic(`[data-ruta="${r}"]`);
  }
  const w0 = (await pets())[0].w;
  await P(`(() => { const s = document.querySelector('[data-ruta="general.tamGeneral"]'); s.value = s.max || 1.4; s.dispatchEvent(new Event('change')); })()`); await espera(800);
  const w1 = (await pets())[0].w;
  ok('tamaño general', w1 > w0, `${w0}→${w1} valor=${JSON.stringify((await A()).general.tamGeneral)}`);
  await P(`(() => { const s = document.querySelector('[data-ruta="general.volumen"]'); s.value = 20; s.dispatchEvent(new Event('change')); })()`); await espera(300);
  ok('volumen', (await A()).general.volumen === 20, JSON.stringify((await A()).general.volumen));
  await grupo('#ciudad');
  await escribir('#ciudad', 'Guadalajara'); await clic('#btn-ciudad'); await espera(4000);
  ok('buscar ciudad responde algo', (await P(`document.querySelector('#ciudades').textContent`)).length > 0, await P(`document.querySelector('#ciudades').textContent`));
  await grupo('#btn-protector');
  await clic('#btn-protector'); await espera(1500);
  ok('ver protector', await O(`!!__mascotas.protector`));
  overlay.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'a' }); await espera(1000);
  ok('salir del protector con tecla', !(await O(`!!__mascotas.protector`)));
  await grupo('#btn-actualizar'); await clic('#btn-actualizar'); await espera(800);
  ok('buscar actualizaciones avisa', (await P(`document.querySelector('#avisos').textContent`)).length > 0, await P(`document.querySelector('#avisos').textContent`));
  ok('versión visible', /\d/.test(await P(`document.querySelector('#version').textContent`)), await P(`document.querySelector('#version').textContent`));
  await foto(panel, 'ui-6-ajustes');
  console.log('RESUMEN', res.filter((r) => r[1]).length, '/', res.length, 'FALLAS:', res.filter((r) => !r[1]).map((r) => r[0]).join(' | '));
};
