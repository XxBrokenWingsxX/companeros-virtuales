// Lo que se ve de la red de casa: las mascotas salen caminando por la orilla de la pantalla
// con una carta o un paquete y entran por la orilla de la otra compu. También vienen de visita.

const REGALOS = ['🍪', '🌸', '⭐', '🎀', '🍩', '🧸', '🍓', '🎈'];
const CARGA = { mensaje: '✉️', archivo: '📦', visita: null };
const corto = (s, n = 26) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const tamano = (b) => (b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');

export function crearRedVisual(world) {
  const desk = world.desk;
  const transferencias = new Map();   // fid -> { nombre, hecho, tam, sentido }

  const orilla = (p) => (p.x < world.W / 2 ? -p.w : world.W + p.w);

  // ---------- mascotas que se van y regresan ----------
  function sale({ mascotaId, que, para, vid, minutos, nombre }) {
    const p = world.pets.find((q) => q.cfg.id === mascotaId && !q.visitante);
    if (!p) return;
    if (p.state === 'sleep') p.wake();
    p.ocupada = true; p.carga = CARGA[que];
    p.say(que === 'visita' ? `¡me voy de visita con ${para}! 👋` : que === 'archivo' ? `¡le llevo ${corto(nombre || 'esto', 18)} a ${para}!` : `¡le llevo tu carta a ${para}! ✉️`, 2.4, true);
    p.goTo(orilla(p), (q) => {
      q.oculto = true; q.carga = null;
      q.ausente = { que, vid, para, desde: performance.now(), hasta: performance.now() + (que === 'visita' ? (minutos + 3) * 60000 : 5000) };
    }, 1.6);
  }

  function regresar(p, texto, carga = null) {
    if (!p.ausente) return;
    p.ausente = null; p.oculto = false;
    p.carga = carga;
    p.x = world.W / 2 < p.x ? world.W + p.w : -p.w; p.y = world.ground; p.air = false;
    const [a, b] = p.limites();
    p.goTo(Math.min(b, Math.max(a, p.x < 0 ? a + 60 : b - 60)), (q) => {
      q.ocupada = false; q.say(texto, 3, true); q.expr = 'happy'; q.exprT = 1.5;
      world.burst('heart', q.x, q.top, 3); world.sonar('llega', q);
      setTimeout(() => { q.carga = null; }, 3500);
    }, 1.3);
  }

  function actualizar() {
    const ahora = performance.now();
    for (const p of world.pets) {
      if (p.ausente && ahora > p.ausente.hasta) {
        regresar(p, p.ausente.que === 'visita' ? '¡ya volví! 🏠' : p.ausente.que === 'archivo' ? 'ya lo dejé, lo están recibiendo 📦' : '¡carta entregada! ✉️✔');
      }
      // los visitantes se despiden cuando se les acaba el tiempo
      const v = p.visitante;
      if (v && v.tipo === 'visita' && !v.yendose && ahora > v.hasta) despedir(p, '¡gracias por recibirme! me voy a mi casa 👋', () => desk.red.regreso(v.de.id, v.vid, REGALOS[Math.floor(Math.random() * REGALOS.length)]));
      if (v && v.tipo !== 'visita' && !v.yendose && v.hasta && ahora > v.hasta) despedir(p, '¡bye! 👋');
    }
  }

  // ---------- visitantes que llegan ----------
  function llega(mascota, de, extra) {
    const kind = SPECIES[mascota?.kind] && !/^(capiScan|ext_)/.test(mascota.kind) ? mascota.kind : 'capi';
    const cfg = { nombre: mascota?.nombre || SPECIES[kind].nombre, tam: mascota?.tam || 'mediano', accesorio: mascota?.accesorio || 'ninguno', cuerpo: mascota?.cuerpo, pies: mascota?.pies, zona: 'todo', personalidad: 'normal', volumen: 70 };
    const p = new Pet(kind, 0, world, cfg);
    const izquierda = Math.random() < 0.5;
    p.x = izquierda ? -p.w : world.W + p.w; p.y = world.ground; p.air = false; p.vx = 0; p.vy = 0;
    p.visitante = { de, ...extra };
    p.ocupada = extra.tipo !== 'visita';
    p.carga = CARGA[extra.tipo];
    world.pets.push(p);
    // que no se encimen con otros visitantes que ya están esperando
    const otros = world.pets.filter((q) => q !== p && q.visitante && !q.visitante.yendose).map((q) => q.x);
    let destino = izquierda ? world.W * (0.25 + Math.random() * 0.15) : world.W * (0.6 + Math.random() * 0.15);
    for (let k = 0; k < 8 && otros.some((x) => Math.abs(x - destino) < p.w * 1.3); k++) destino += (izquierda ? 1 : -1) * p.w * 1.4;
    destino = Math.max(p.w, Math.min(world.W - p.w, destino));
    p.goTo(destino, (q) => {
      q.setState(q.visitante.tipo === 'visita' ? 'idle' : 'espera', q.visitante.tipo === 'visita' ? 1 : 9999);
      q.say(extra.saludo, 6, true);
      world.sonar('llega', q);
    }, 1.3);
    return p;
  }

  function despedir(p, texto, despues) {
    if (!p.visitante || p.visitante.yendose) return;
    p.visitante.yendose = true;
    p.ocupada = true; p.carga = null; p.botones = null;
    p.say(texto, 2.5, true);
    setTimeout(() => {
      if (!world.pets.includes(p)) return;
      if (p.state === 'sleep') p.wake('');
      p.goTo(orilla(p), (q) => { world.pets.splice(world.pets.indexOf(q), 1); despues?.(); }, 1.5);
    }, 1800);
  }

  function mensaje({ de, mascota, texto }) {
    const p = llega(mascota, de, { tipo: 'mensaje', texto, saludo: `✉️ ¡carta de ${corto(de.nombre, 16)}! clic para leer` });
    p.alClic = () => {
      world.carta = { texto, de: de.nombre, nombre: p.nombre, t: 0 };
      world.sonar('campana', p);
      p.alClic = null; p.bubble = null;
      p.carga = null;
      setTimeout(() => despedir(p, '¡bye! 👋'), 4000);
    };
    p.visitante.hasta = performance.now() + 10 * 60000;   // si nadie la lee, a los 10 min se va (la carta se queda en la bandeja del panel)
  }

  function oferta({ fid, nombre, tam, de, mascota }) {
    const p = llega(mascota, de, { tipo: 'archivo', fid, saludo: `📦 ${corto(nombre)} (${tamano(tam)}) de ${corto(de.nombre, 14)}` });
    p.botones = [
      { texto: '✓ Recibir', color: '#3ECF8E', clic: () => { desk.red.aceptar(fid); p.botones = null; p.say('¡aquí va! 📦', 2, true); p.progreso = 0; } },
      { texto: 'No, gracias', color: '#C9BFCB', clic: () => { desk.red.rechazar(fid); despedir(p, 'ok, me lo llevo de vuelta 👋'); } },
    ];
    p.visitante.hasta = performance.now() + 15 * 60000;
  }

  function progreso(d) {
    transferencias.set(d.fid, d);
    if (d.hecho >= d.tam) setTimeout(() => transferencias.delete(d.fid), 2500);
    const p = world.pets.find((q) => q.visitante?.fid === d.fid);
    if (p) p.progreso = d.tam ? d.hecho / d.tam : 1;
  }

  function recibido({ fid, nombre, ruta }) {
    const p = world.pets.find((q) => q.visitante?.fid === fid);
    transferencias.delete(fid);
    if (!p) { world.decir(`📂 Llegó ${corto(nombre)} a Descargas/Compañeros`); return; }
    p.progreso = null; p.carga = '📂';
    p.say('¡listo! clic para verlo 📂', 8, true);
    world.sonar('gana', p);
    p.alClic = () => { desk.red.abrirArchivo(ruta); p.alClic = null; despedir(p, '¡que lo disfrutes! 👋'); };
    p.visitante.hasta = performance.now() + 60000;
  }

  function visita({ de, mascota, minutos, vid }) {
    const p = llega(mascota, de, { tipo: 'visita', vid, hasta: performance.now() + Math.min(60, minutos || 10) * 60000, saludo: `¡hola! vengo de visita de ${corto(de.nombre, 16)} 🏡` });
    p.visitante.hasta = performance.now() + Math.min(60, minutos || 10) * 60000;
  }

  function regreso({ vid, regalo }) {
    const p = world.pets.find((q) => q.ausente?.vid === vid);
    if (!p) return;
    if (regalo === '🍪') { world.vida.galletas++; world.guardarVida(); }
    regresar(p, `¡volví! me regalaron ${regalo || '🎁'}`, regalo || '🎁');
  }

  function enEspera({ de, que }) {
    const p = world.pets.find((q) => q.ausente && q.ausente.que === que);
    if (p) regresar(p, `${corto(de.nombre, 14)} está ocupada; se lo dejé en la puerta 🚪`);
    else world.decir(`${de.nombre} está en "no molestar"; lo verá al rato 🚪`);
  }

  function entregado({ de, que }) {
    const p = world.pets.find((q) => q.ausente && q.ausente.que === que);
    if (p) regresar(p, que === 'mensaje' ? `¡${corto(de.nombre, 14)} ya tiene tu carta! ✉️✔` : '¡entregado! ✔');
  }

  function enviado({ de, nombre }) {
    const p = world.pets.find((q) => q.ausente && q.ausente.que === 'archivo');
    if (p) regresar(p, `¡${corto(nombre, 18)} llegó! ✔`);
    else world.decir(`📦 ${corto(nombre)} ya llegó a ${de.nombre} ✔`);
  }

  // ---------- dibujo: carta abierta, barras de progreso, botones ----------
  function dibujar(c) {
    // transferencias que salen (esquina superior derecha)
    let y = 16;
    for (const t of transferencias.values()) {
      if (t.sentido !== 'sale') continue;
      const w = 230, x = world.W - w - 16, k = t.tam ? t.hecho / t.tam : 1;
      c.save();
      c.fillStyle = 'rgba(255,255,255,.95)'; c.strokeStyle = '#3A2E39'; c.lineWidth = 2;
      c.beginPath(); c.roundRect(x, y, w, 40, 12); c.fill(); c.stroke();
      c.fillStyle = '#3A2E39'; c.font = '600 13px "Segoe UI", sans-serif';
      c.fillText(`📦 ${corto(t.nombre, 22)}  ${Math.round(k * 100)}%`, x + 10, y + 17);
      c.fillStyle = '#EEE6F0'; c.beginPath(); c.roundRect(x + 10, y + 25, w - 20, 7, 4); c.fill();
      c.fillStyle = '#7C5CFF'; c.beginPath(); c.roundRect(x + 10, y + 25, (w - 20) * k, 7, 4); c.fill();
      c.restore();
      y += 48;
    }
    for (const p of world.pets) {
      if (p.oculto) continue;
      if (p.progreso != null) {
        const w = 90, x = p.x - w / 2, yy = p.y + 8;
        c.fillStyle = '#FFFFFF'; c.strokeStyle = '#3A2E39'; c.lineWidth = 2;
        c.beginPath(); c.roundRect(x, yy, w, 10, 5); c.fill(); c.stroke();
        c.fillStyle = '#3ECF8E'; c.beginPath(); c.roundRect(x + 1, yy + 1, (w - 2) * p.progreso, 8, 4); c.fill();
      }
    }
    // carta abierta
    const k = world.carta;
    if (k) {
      k.t += 1 / 60;
      c.save();
      const w = Math.min(460, world.W - 40);
      c.font = '500 18px "Segoe UI", sans-serif';
      const lineas = partir(c, k.texto, w - 48);
      const h = 96 + lineas.length * 26;
      const x = world.W / 2 - w / 2, yy = Math.max(30, world.H * 0.28 - h / 2);
      c.globalAlpha = Math.min(1, k.t * 4);
      c.fillStyle = '#FFFDF6'; c.strokeStyle = '#C2416A'; c.lineWidth = 3;
      c.beginPath(); c.roundRect(x, yy, w, h, 18); c.fill(); c.stroke();
      c.fillStyle = '#C2416A'; c.font = '700 15px "Segoe UI", sans-serif';
      c.fillText(`✉️ De ${k.de} (la trajo ${k.nombre})`, x + 24, yy + 34);
      c.fillStyle = '#3A2E39'; c.font = '500 18px "Segoe UI", sans-serif';
      lineas.forEach((l, i) => c.fillText(l, x + 24, yy + 66 + i * 26));
      c.fillStyle = '#9A8C9C'; c.font = '600 12px "Segoe UI", sans-serif';
      c.fillText('clic para cerrar', x + w - 112, yy + h - 14);
      k.caja = { x, y: yy, w, h };
      c.restore();
    }
  }

  function zonas(hit) {
    if (world.carta?.caja) { const b = world.carta.caja; hit({ ...b, cursor: 'pointer', clic: () => { world.carta = null; } }); }
  }

  return { sale, mensaje, oferta, progreso, recibido, visita, regreso, enEspera, entregado, enviado, actualizar, dibujar, zonas };
}

function partir(c, texto, ancho) {
  const out = [];
  for (const parrafo of String(texto).split('\n')) {
    let linea = '';
    for (const pal of parrafo.split(' ')) {
      const prueba = linea ? linea + ' ' + pal : pal;
      if (c.measureText(prueba).width > ancho && linea) { out.push(linea); linea = pal; } else linea = prueba;
    }
    out.push(linea);
  }
  return out.slice(0, 12);
}
