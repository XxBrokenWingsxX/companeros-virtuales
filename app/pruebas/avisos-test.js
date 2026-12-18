// node pruebas/avisos-test.js — mensajes por título de ventana, calendario iCal y ordenar Descargas (sin Windows)
const fs = require('fs'), os = require('os'), path = require('path');
const { leerTitulo, crearAvisos, formaDeTitulo } = require('../src/avisos');
const cal = require('../src/calendario');
const ord = require('../src/ordenar');
let fallas = 0; const ok = (c, m, x = '') => { console.log(c ? 'OK  ' : 'FALLA', m, c ? '' : x); if (!c) fallas++; };
const J = JSON.stringify;
(async () => {
  // ---------- títulos ----------
  ok(J(leerTitulo('(3) WhatsApp - Google Chrome')) === J({ app: 'WhatsApp', n: 3 }), 'WhatsApp Web con contador');
  ok(J(leerTitulo('WhatsApp')) === J({ app: 'WhatsApp', n: 0 }), 'WhatsApp de escritorio sin contador');
  ok(J(leerTitulo('• Discord | #general | Amigos')) === J({ app: 'Discord', n: 1 }), 'Discord con puntito');
  ok(J(leerTitulo('#general | Amigos - Discord')) === J({ app: 'Discord', n: 0 }), 'Discord de escritorio');
  ok(J(leerTitulo('Telegram (2)')) === J({ app: 'Telegram', n: 2 }), 'Telegram con contador al final');
  // títulos reales vistos en la PC de David (7/12, nombres cambiados por X)
  ok(J(leerTitulo('Telegram (1)')) === J({ app: 'Telegram', n: 1 }), 'real: Telegram de escritorio');
  ok(J(leerTitulo('(6) WhatsApp')) === J({ app: 'WhatsApp', n: 6 }), 'real: WhatsApp de escritorio (ventana webview)');
  ok(J(leerTitulo('X - Discord')) === J({ app: 'Discord', n: 0 }), 'real: Discord de escritorio no pone contador (límite conocido)');
  const dosVentanas = crearAvisos({ calma: 0 });
  dosVentanas.ver(['WhatsApp', '(2) WhatsApp']);
  ok(J(dosVentanas.ver(['WhatsApp', '(6) WhatsApp'])) === J(['WhatsApp']), 'real: WhatsApp con dos ventanas usa el contador mayor');
  ok(leerTitulo('Trucos de WhatsApp que no conocías - YouTube - Google Chrome') === null, 'un video que habla de WhatsApp no cuenta');
  const av = crearAvisos({ calma: 0 });
  ok(av.ver(['(5) WhatsApp - Google Chrome']).length === 0, 'la primera vez solo toma nota (no avisa lo viejo)');
  ok(J(av.ver(['(6) WhatsApp - Google Chrome'])) === J(['WhatsApp']), 'si sube el contador, avisa');
  ok(av.ver(['(2) WhatsApp - Google Chrome']).length === 0, 'si baja (los leyó), no avisa');
  ok(av.ver(['WhatsApp - Google Chrome', '• Discord | x']).length === 0, 'Discord recién abierto: solo toma nota');
  let t = 0; const calma = crearAvisos({ calma: 120000, ahora: () => t });
  calma.ver(['WhatsApp']); t = 200000; calma.ver(['(1) WhatsApp']); t += 1000;
  ok(calma.ver(['(2) WhatsApp']).length === 0, 'no avisa dos veces seguidas (calma de 2 min)');

  // ---------- calendario ----------
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0',
    'BEGIN:VEVENT', 'UID:a', 'DTSTART:20261127T160000Z', 'SUMMARY:Dentista\\, revisión', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:b', 'DTSTART;TZID=America/Mexico_City:20261127T090000', 'SUMMARY:Junta', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:c', 'DTSTART;VALUE=DATE:20261128', 'SUMMARY:Cumple de mamá', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:d', 'DTSTART;TZID=America/Mexico_City:20261102T190000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,TH', 'EXDATE;TZID=America/Mexico_City:20261130T190000', 'SUMMARY:Gym', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:e', 'DTSTART:20260110T180000Z', 'RRULE:FREQ=MONTHLY;BYDAY=-1FR;COUNT=20', 'SUMMARY:Noche de pelis con un título muy muy largo que se', '  corta en dos líneas', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:f', 'DTSTART:20261101T120000Z', 'RRULE:FREQ=DAILY;UNTIL=20261126T235959Z', 'SUMMARY:Pastilla', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:g', 'DTSTART:20261201T120000Z', 'STATUS:CANCELLED', 'SUMMARY:Cancelado', 'END:VEVENT',
    'END:VCALENDAR'].join('\r\n');
  const evs = cal.leerICS(ics);
  ok(evs.length === 7 && evs[0].titulo === 'Dentista, revisión', 'lee eventos y quita los escapes', J(evs.map((e) => e.titulo)));
  ok(evs[4].titulo.includes('largo que se corta'), 'une líneas partidas');
  ok(cal.aMs(evs[1].inicio) === Date.UTC(2026, 10, 27, 15, 0), 'zona horaria de CDMX (UTC-6)', new Date(cal.aMs(evs[1].inicio)).toISOString());
  const desde = Date.UTC(2026, 10, 26, 0, 0), hasta = Date.UTC(2026, 11, 8, 0, 0);
  const prox = cal.proximos(evs, desde, hasta);
  const gyms = prox.filter((e) => e.titulo === 'Gym').map((e) => new Date(e.cuando).toISOString().slice(0, 10));
  ok(J(gyms) === J(['2026-11-27', '2026-12-04']), 'semanal lunes y jueves, sin el lunes cancelado', J(gyms));
  ok(prox.some((e) => e.titulo.startsWith('Noche') && new Date(e.cuando).toISOString().startsWith('2026-11-27')), 'mensual el último viernes', J(prox.map((e) => e.titulo.slice(0, 6) + new Date(e.cuando).toISOString())));
  ok(!prox.some((e) => e.titulo === 'Pastilla' && e.cuando > Date.UTC(2026, 10, 27)), 'UNTIL corta la repetición');
  ok(!prox.some((e) => e.titulo === 'Cancelado'), 'los cancelados no salen');
  ok(prox.find((e) => e.titulo === 'Cumple de mamá')?.todoElDia === true, 'de todo el día');
  ok(cal.urlValida('webcal://calendar.google.com/x.ics') === 'https://calendar.google.com/x.ics' && !cal.urlValida('http://x.com/a.ics') && !cal.urlValida('file:///C:/a.ics') && !cal.urlValida('javascript:alert(1)'), 'solo direcciones https (webcal se convierte)');
  // avisos 15 min antes, una sola vez, nada de todo el día
  let ahora = Date.UTC(2026, 10, 27, 15, 50); const dichos = [];
  const c = cal.crearCalendario({ ajustes: () => ({ activo: true, url: 'https://x/a.ics' }), avisar: (r) => dichos.push(r), fetcher: async () => ({ ok: true, text: async () => ics }), ahora: () => ahora });
  await c.refrescar(); c.revisar(); c.revisar();
  ok(dichos.length === 1 && /En 10 minutos: Dentista/.test(dichos[0].texto), 'avisa antes del evento, una sola vez', J(dichos));
  ahora = Date.UTC(2026, 10, 28, 5, 50); c.revisar();
  ok(dichos.length === 1, 'los de todo el día no hacen sonar la campana');
  const malo = cal.crearCalendario({ ajustes: () => ({ activo: true, url: 'https://x/a.ics' }), avisar: () => {}, fetcher: async () => ({ ok: true, text: async () => '<html>login</html>' }) });
  await malo.refrescar(); ok(/no es un calendario/.test(malo.estado().error || ''), 'una página que no es calendario da un error claro');

  // ---------- ordenar ----------
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'desc-'));
  const viejo = Date.now() / 1000 - 3600;
  for (const n of ['foto.jpg', 'tarea.PDF', 'setup.exe', 'cancion.mp3', 'video.mp4', 'cosas.zip', 'raro.xyz', 'bajando.crdownload', 'desktop.ini']) { fs.writeFileSync(path.join(dir, n), n); fs.utimesSync(path.join(dir, n), viejo, viejo); }
  fs.writeFileSync(path.join(dir, 'recien.png'), 'x');
  fs.mkdirSync(path.join(dir, 'Compañeros')); fs.mkdirSync(path.join(dir, 'Fotos')); fs.writeFileSync(path.join(dir, 'Fotos', 'foto.jpg'), 'ya estaba');
  const plan = ord.planear(dir);
  ok(J(ord.resumen(plan)) === J({ Comprimidos: 1, Documentos: 1, Fotos: 1, Instaladores: 1, 'Música': 1, Otros: 1, Videos: 1 }), 'plan por tipo', J(ord.resumen(plan)));
  ok(!plan.some((p) => /crdownload|recien|desktop/.test(p.nombre)), 'no toca lo que se está bajando, lo recién llegado ni archivos de sistema');
  const deshacer = path.join(dir, '..', path.basename(dir) + '-deshacer.json');
  const r = ord.aplicar(dir, plan.filter((p) => p.nombre !== 'video.mp4').map((p) => p.nombre).concat(['../../etc/passwd']), deshacer);
  ok(r.movidos === 6 && fs.existsSync(path.join(dir, 'Fotos', 'foto (2).jpg')) && fs.readFileSync(path.join(dir, 'Fotos', 'foto.jpg'), 'utf8') === 'ya estaba', 'mueve solo lo aprobado y no pisa archivos', J(r));
  ok(fs.existsSync(path.join(dir, 'video.mp4')), 'lo que no aprobaste se queda');
  ok(ord.hayDeshacer(deshacer)?.cuantos === 6, 'guarda cómo deshacer');
  const d = ord.deshacer(dir, deshacer);
  ok(d.regresados === 6 && fs.existsSync(path.join(dir, 'foto.jpg')) && fs.existsSync(path.join(dir, 'tarea.PDF')) && !fs.existsSync(path.join(dir, 'Documentos')), 'deshacer regresa todo y quita carpetas vacías', J(d));
  ok(fs.existsSync(path.join(dir, 'Fotos', 'foto.jpg')), 'la carpeta que ya existía con sus cosas se queda');
  const total = fs.readdirSync(dir).length;
  ok(total === 12, 'no se perdió ni un archivo', String(total));
  fs.rmSync(dir, { recursive: true }); try { fs.rmSync(deshacer + '.usado'); } catch {}
  { const f = formaDeTitulo('• #general | Servidor de Ana (3) - Discord'); ok(!/general|Ana|3/.test(f) && /0/.test(f), 'formaDeTitulo no guarda nombres ni números', f); }
console.log('RESUMEN', fallas ? fallas + ' FALLAS' : 'TODO BIEN');
})();
