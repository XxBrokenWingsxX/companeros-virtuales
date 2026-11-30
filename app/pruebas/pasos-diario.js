// Fase 5: diario de pareja entre dos compus. Se corre dos veces a la vez: ROL=A (escribe) y ROL=B (lee).
const fs = require('fs');
module.exports = async ({ ventanas, foto, js, espera }) => {
  const ROL = process.env.ROL;
  const { overlay, panel } = ventanas();
  const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(ROL, c ? 'OK   ' : 'FALLA', n, x); };
  const hasta = async (w, cond, max = 40000) => { const t0 = Date.now(); while (Date.now() - t0 < max) { if (await js(w, cond)) return true; await espera(300); } console.log(ROL, 'TIMEOUT', cond); return false; };
  await P(`app.accion('bienvenida-lista'); document.querySelector('#modal').classList.add('oculto'); delete document.querySelector('#modal').dataset.fijo; app.poner('red.nombreEquipo', '${ROL === 'A' ? 'Compu de David' : 'Compu de ella'}')`);
  await P(`app.poner('diario.firma', '${ROL === 'A' ? 'David' : 'Mi amor'}')`);
  await P(`document.querySelector('[data-tab=red]').click()`);
  if (ROL === 'A') { await espera(3000); await P(`app.red.emparejar('127.0.0.1:47912')`); }
  await hasta(panel, `!!document.querySelector('.codigo')`);
  await P(`[...document.querySelectorAll('#modal button')].find(b => b.textContent.includes('Sí')).click()`);
  ok('emparejadas', await hasta(panel, `app.red.lista().then(l => l.some(e => e.conectado))`));
  await espera(1000);
  await P(`document.querySelector('[data-tab=diario]').click()`); await espera(800);
  ok('el diario dice con quién se comparte', /Se comparte solito con Compu de/.test(await P(`document.querySelector('#diario-compartido').textContent`)));
  if (ROL === 'A') {
    // una foto de verdad (dibujada en un canvas) para que pase por el achicador
    await P(`(async () => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1600; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 2400, 1600); gr.addColorStop(0, '#ffb3c7'); gr.addColorStop(1, '#8fd3ff'); g.fillStyle = gr; g.fillRect(0, 0, 2400, 1600); g.font = '300px sans-serif'; g.fillText('🌮💞', 700, 900);
      const b = await new Promise(r => c.toBlob(r, 'image/png')); const dt = new DataTransfer(); dt.items.add(new File([b], 'tacos.png', { type: 'image/png' })); const inp = document.querySelector('#diario-foto'); inp.files = dt.files; inp.dispatchEvent(new Event('change')); return 0; })()`);
    ok('se ve la foto antes de guardar', await hasta(panel, `!document.querySelector('#diario-previa').hidden`, 8000));
    await P(`document.querySelector('#diario-texto').value = 'Hoy fuimos por tacos al pastor 🌮 y nos reímos un montón'; document.querySelector('#btn-diario-guardar').click(); 0`);
    ok('se guarda y sale en mi diario', await hasta(panel, `document.querySelectorAll('.entrada').length === 1 && !!document.querySelector('.entrada img')`, 8000));
    ok('en mi entrada sí hay botón de borrar', await P(`!!document.querySelector('.entrada .cabeza button')`));
    await espera(1500); await foto(panel, 'A-diario');
    // espera a que B escriba algo y luego borra la suya
    ok('llega lo que escribe la otra compu', await hasta(panel, `[...document.querySelectorAll('.entrada p')].some(p => /te extrañé/.test(p.textContent))`));
    ok('en lo de la otra persona no hay botón de borrar', await P(`[...document.querySelectorAll('.entrada.suya')].every(e => !e.querySelector('.cabeza button'))`));
    await P(`document.querySelector('.entrada:not(.suya) .cabeza button').click(); 0`); await espera(400);
    await P(`[...document.querySelectorAll('#modal-contenido .pie button')].at(-1).click(); 0`);
    ok('al borrar se quita', await hasta(panel, `!document.querySelector('.entrada:not(.suya)')`, 5000));
    await espera(8000);
  } else {
    ok('llega la entrada de la otra compu', await hasta(panel, `[...document.querySelectorAll('.entrada p')].some(p => /tacos al pastor/.test(p.textContent))`));
    ok('con su foto', await hasta(panel, `!!document.querySelector('.entrada.suya img') && document.querySelector('.entrada.suya img').naturalWidth === 1600`, 15000));
    ok('firmada por David', await P(`document.querySelector('.entrada.suya b').textContent === 'David'`));
    ok('no la puedo borrar yo', await P(`!document.querySelector('.entrada.suya .cabeza button')`));
    ok('una mascota avisa que hay algo nuevo', await hasta(overlay, `__mascotas.pets.some(p => /escribió en el diario/.test(p.letrero || ''))`, 8000));
    await foto(overlay, 'B-aviso-diario'); await foto(panel, 'B-diario');
    await P(`document.querySelector('#diario-texto').value = 'te extrañé hoy en la tarde 🥺'; document.querySelector('#btn-diario-guardar').click(); 0`);
    ok('cuando la otra persona borra lo suyo, aquí también se quita', await hasta(panel, `![...document.querySelectorAll('.entrada p')].some(p => /tacos/.test(p.textContent))`));
    ok('y lo mío se queda', await P(`[...document.querySelectorAll('.entrada p')].some(p => /te extrañé/.test(p.textContent))`));
  }
  console.log(ROL, 'RESUMEN', res.filter(Boolean).length, '/', res.length);
};
