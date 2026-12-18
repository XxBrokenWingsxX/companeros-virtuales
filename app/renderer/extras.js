// La "vida diaria" de las mascotas: recordatorios, Pomodoro, saludos según la hora,
// fechas especiales con disfraz, lo que pasa en la compu (batería, CPU, descargas, clima),
// notas en el escritorio, fotos para el álbum y el protector de pantalla.

const DOS = (n) => String(n).padStart(2, '0');
const corto = (s, n = 30) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export function crearExtras(world) {
  const desk = world.desk;
  const libre = (pref) => {
    const ps = world.pets.filter((p) => !p.oculto && !p.visitante && !p.ocupada && !p.dragged && !p.air);
    return ps.find((p) => p.kind === pref) || ps.find((p) => p.state !== 'sleep') || ps[0] || null;
  };

  // ---------- recordatorios ----------
  function recordatorio(r) {
    const p = libre();
    if (!p) { world.decir(r.texto); return; }
    if (p.state === 'sleep') p.wake('');
    p.ocupada = true;
    world.sonar('campana', p);
    p.goTo(Math.max(p.w, Math.min(world.W - p.w, world.W * (0.35 + Math.random() * 0.3))), (q) => {
      q.letrero = r.texto; q.setState('espera', 20);
      q.say('¡psst! 👋', 2, true);
      q.alClic = () => {
        q.letrero = null; q.alClic = null; q.ocupada = false;
        if (r.abrir) world.desk.accion('panel', r.abrir);
        q.say(r.tipo === 'agua' ? '¡salud! 💧' : r.tipo === 'estirar' ? '¡qué rico estirarse! 🙆' : r.tipo === 'compu' ? 'te abro "Mi compu" 🩺' : r.tipo === 'ordenar' ? '¡vamos! te enseño cómo quedaría 📂' : r.tipo === 'diario' ? '¡mira, mira! 💞' : r.tipo === 'cartita' ? '¡te quiero un montón! 💞' : '¡bien! ✔', 2, true);
        world.burst('heart', q.x, q.top, r.tipo === 'cartita' ? 10 : 4); q.setState('idle', 1);
      };
      setTimeout(() => { if (q.letrero === r.texto) { q.letrero = null; q.alClic = null; q.ocupada = false; q.setState('idle', 1); } }, 45000);
    }, 1.6);
  }

  // ---------- Mi compu: limpiezas y avisos ----------
  const HERRAMIENTA = { memoria: '🧽', papelera: '🗑️', temporales: '🧹' };
  const DICE_LIMPIA = { memoria: '¡a exprimir la memoria! 🧽', papelera: '¡vacío la papelera! 🗑️', temporales: '¡a barrer temporales! 🧹' };
  let limpiador = null;
  const tam = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(0, Math.round(b / 1e6)) + ' MB');
  function compu(d) {
    if (d.tipo === 'aviso') return recordatorio({ texto: d.texto, tipo: 'compu', abrir: 'compu' });
    if (d.tipo === 'limpia') {
      const p = libre();
      if (!p) return;
      if (p.state === 'sleep') p.wake('');
      limpiador = p; p.ocupada = true; p.carga = HERRAMIENTA[d.que];
      p.goTo(Math.max(p.w, Math.min(world.W - p.w, world.W * (0.4 + Math.random() * 0.2))), (q) => {
        q.say(DICE_LIMPIA[d.que], 2.5, true); q.setState('barrer', 999); q.barrerDesde = performance.now();
      }, 1.5);
      return;
    }
    if (d.tipo === 'listo') {
      const p = limpiador && world.pets.includes(limpiador) ? limpiador : libre();
      limpiador = null;
      if (!p) { world.decir(d.ok ? '¡Listo! ✨' : 'No pude limpiar esta vez 😕'); return; }
      const fin = () => {
        p.carga = null; p.ocupada = false;
        const t = !d.ok ? 'uy, no pude esta vez 😕'
          : d.que === 'memoria' ? (d.liberado > 50e6 ? `¡listo! liberé ${tam(d.liberado)} de memoria ✨` : '¡listo! la memoria ya estaba bastante bien ✨')
          : d.liberado > 0 ? `¡listo! liberé ${tam(d.liberado)} 🧹✨` : '¡listo! ya estaba limpiecito ✨';
        p.say(t, 4, true); p.jump(650, true);
        world.burst('star', p.x, p.top, 6); world.burst('heart', p.x, p.top, 3); world.sonar('gana', p);
      };
      // que se vea barrer aunque la limpieza haya sido rapidísima
      const falta = p.state === 'barrer' ? Math.max(0, 2500 - (p.barrerDesde ? performance.now() - p.barrerDesde : 0)) : 0;
      setTimeout(fin, p.state === 'walk' ? 2500 : falta || 600);
    }
  }

  // ---------- Pomodoro ----------
  function pomodoro(d) {
    const viejo = world.pomodoro?.pet;
    if (d.fase === 'trabajo') {
      const p = viejo && world.pets.includes(viejo) ? viejo : libre('capi');
      world.pomodoro = { fase: 'trabajo', fin: d.fin, pet: p, aviso: 0 };
      if (!p) return;
      if (p.state === 'sleep') p.wake('');
      p.ocupada = true;
      p.say('¡a trabajar juntos! 🍅', 2.4, true);
      p.goTo(Math.max(p.w, world.W * 0.06 + p.w / 2), (q) => { if (world.pomodoro?.fase !== 'trabajo' || world.pomodoro.pet !== q) { q.setState('idle', 1); return; } q.dir = 1; q.carga = '💻'; q.setState('trabajo'); }, 1.4);
    } else if (d.fase === 'descanso') {
      world.pomodoro = { fase: 'descanso', fin: d.fin, pet: viejo };
      if (viejo) { viejo.carga = null; viejo.ocupada = false; viejo.setState('idle', 1); }
      world.desk.eco('pomodoro').then((r) => { for (const t of r.textos || []) setTimeout(() => world.decir(t), 2500); });
      world.sonar('gana');
      world.pets.forEach((p, i) => setTimeout(() => { if (p.free() || p.state === 'sleep') { if (p.state === 'sleep') p.wake(''); p.jump(650, true); } }, i * 150));
      (viejo || libre())?.say('¡descanso! 🎉 +6 🍪 ve por un cafecito', 3.5, true);
    } else {
      if (viejo) { viejo.carga = null; viejo.ocupada = false; if (viejo.state === 'trabajo' || viejo.onArrive) viejo.setState('idle', 1); }   // también si todavía iba en camino a su escritorio
      if (d.fase === 'fin') (viejo || libre())?.say('¡terminamos! cuando quieras otro 🍅', 3, true);
      world.pomodoro = null;
    }
  }

  // ---------- fechas especiales y saludos ----------
  function disfrazDeHoy(f) {
    const hoy = new Date(), d = hoy.getDate(), m = hoy.getMonth() + 1;
    const c = world.ajustes?.fechas;
    if (c?.cumple?.dia === d && c?.cumple?.mes === m) return { disfraz: 'fiesta', texto: `¡Feliz cumpleaños${c.cumple.nombre ? ', ' + c.cumple.nombre : ''}! 🎂🎉` };
    const esp = (c?.especiales || []).find((e) => Number(e.dia) === d && Number(e.mes) === m);
    if (esp) return { disfraz: 'fiesta', texto: `¡Hoy es ${esp.texto}! 🎉` };
    if ((m === 12 && d === 31) || (m === 1 && d === 1)) return { disfraz: 'fiesta', texto: '¡Feliz año nuevo! 🥳' };
    if (m === 12 && d === 24) return { disfraz: 'santa', texto: '¡Feliz Nochebuena! 🎄' };
    if (m === 12 && d === 25) return { disfraz: 'santa', texto: '¡Feliz Navidad! 🎁' };
    if (m === 12 || (m === 1 && d <= 6)) return { disfraz: 'santa', texto: m === 1 ? '¡Ya vienen los Reyes! 👑' : '¡Ya huele a Navidad! 🎄' };
    if (m === 10 && d >= 25) return { disfraz: 'bruja', texto: '¡Feliz Halloween! 🎃' };
    if (m === 11 && d <= 2) return { disfraz: 'flor', texto: '¡Día de Muertos! 🌼💀' };
    if (m === 2 && d === 14) return { disfraz: 'corazon', texto: '¡Feliz día del amor! 💕' };
    if (m === 9 && (d === 15 || d === 16)) return { disfraz: 'sombrero', texto: '¡Viva México! 🇲🇽' };
    return null;
  }

  function bloqueHora(h) {
    if (h >= 6 && h < 12) return ['mañana', '¡buenos días! ☕'];
    if (h >= 12 && h < 19) return ['tarde', h >= 14 && h < 15 ? '¡hora de comer! 🍽️' : '¡buenas tardes! 🌤️'];
    if (h >= 19) return ['noche', '¡buenas noches! 🌙'];
    return ['madrugada', '¿todavía despierta? 🦉 a dormir pronto'];
  }

  let ultimoMinuto = -1;
  function cadaMinuto(forzar = false) {
    const ahora = new Date();
    if (!forzar && ahora.getMinutes() === ultimoMinuto) return;
    ultimoMinuto = ahora.getMinutes();
    const h = ahora.getHours();
    if (world.horaNoche === undefined) world.horaNoche = h >= 22 || h < 6;   // luego lo maneja la rutina (vida.js)
    const fecha = disfrazDeHoy();
    world.disfraz = world.ajustes?.fechas?.disfraces !== false ? fecha?.disfraz || null : null;
    if (world.dnd || world.protector) return;
    const v = world.vida, hoy = ahora.toDateString();
    // regalo de galletas una vez al día
    if (v.ultimoDia !== hoy) {
      v.ultimoDia = hoy;
      world.desk.eco('dia').then((r) => { if (r?.texto) setTimeout(() => libre()?.say(r.texto, 3.6, true), 6000); });
    }
    if (world.general?.saludos === false) return;
    const [bloque, texto] = bloqueHora(h);
    const clave = hoy + bloque;
    if (v.ultimoSaludo !== clave) {
      v.ultimoSaludo = clave; world.guardarVida();
      setTimeout(() => { const p = libre(); if (p) { if (p.state === 'sleep' && bloque !== 'madrugada') p.wake(''); p.say(texto, 3.5, true); world.sonar('llega', p); } }, 2500);
    }
    if (fecha && v.ultimaFecha !== hoy + fecha.texto) {
      v.ultimaFecha = hoy + fecha.texto; world.guardarVida();
      setTimeout(() => { const p = libre(); p?.say(fecha.texto, 4, true); world.pets.forEach((q) => q.free() && q.jump(600, true)); }, 9000);
    }
  }

  // ---------- la compu ----------
  let cpuAltas = 0, sudor = 0;
  function cpu(c) {
    if (c >= 85) cpuAltas++; else if (c < 60) { cpuAltas = 0; world.cpuAlta = false; }
    if (cpuAltas >= 3 && !world.cpuAlta) {
      world.cpuAlta = true; sudor = 20;
      libre()?.say(pick(['¡uf! la compu está trabajando duro 🥵', '¡qué calor hace aquí adentro! 🔥', 'la compu está sudando 😅']), 3);
    }
  }

  function descarga(d) {
    const p = libre();
    if (!p) return;
    if (p.state === 'sleep') p.wake('');
    p.ocupada = true;
    p.goTo(world.W / 2 + (Math.random() - 0.5) * 300, (q) => {
      q.carga = '📥'; q.say(`¡llegó tu descarga! ${corto(d.nombre, 26)}`, 4, true); world.sonar('llega', q);
      q.setState('espera', 4);
      setTimeout(() => {
        q.carga = null; q.ocupada = false;
        // ya hay muchas cosas sueltas en Descargas: ofrece ordenarlas (pero solo si le dices que sí, en el panel)
        if (d.ofrecer) recordatorio({ texto: '¿Te ordeno tus Descargas? 📂', tipo: 'ordenar', abrir: 'compu' });
        else if (d.ofrecerGuardian) recordatorio({ texto: 'Tus Descargas tienen cosas repetidas 🧹 ¿las vemos?', tipo: 'ordenar', abrir: 'compu' });
      }, 4500);
    }, 1.5);
  }

  // ---------- mensajes nuevos: solo dice dónde, nunca quién ni qué ----------
  let ultimoMensaje = 0;
  function mensaje(d) {
    if (Date.now() - ultimoMensaje < 60000) return;
    const p = libre();
    if (!p) return;
    ultimoMensaje = Date.now();
    if (p.state === 'sleep') p.wake('');
    p.ocupada = true;
    p.goTo(world.W * (0.3 + Math.random() * 0.4), (q) => {
      q.carga = '✉️'; q.say(`¡te escribieron en ${d.app}! ✉️`, 4, true); world.sonar('campana', q);
      q.setState('espera', 4);
      setTimeout(() => { q.carga = null; q.ocupada = false; }, 4500);
    }, 1.6);
  }

  function ordenado(r) {
    const p = libre(); if (!p) return;
    const n = Object.values(r || {}).reduce((a, b) => a + b, 0);
    if (p.state === 'sleep') p.wake('');
    p.carga = '📂'; p.say(`¡listo! acomodé ${n} archivo${n === 1 ? '' : 's'} 📂`, 4, true); world.burst('heart', p.x, p.top, 4);
    setTimeout(() => { if (p.carga === '📂') p.carga = null; }, 4500);
  }

  // la batería la manejan los habitantes de la PC (3.4.0): aquí solo se lee y se les avisa
  function iniciarBateria() {
    if (!navigator.getBattery) return;
    navigator.getBattery().then((b) => {
      const avisar = (evento) => world.habitantes?.bateria({ level: b.level, charging: b.charging, evento });
      b.addEventListener('levelchange', () => avisar('nivel'));
      b.addEventListener('chargingchange', () => avisar('carga'));
      avisar('inicio');
    }).catch(() => {});
  }

  function clima(c) {
    const antes = world.clima?.tipo;
    world.clima = c;
    if (antes === c.tipo || world.dnd) return;
    const s = c.sens ?? c.temp;
    const frase = {
      lluvia: s <= 12 ? `llueve y hace frío 🌧️ (${c.temp}°), ¡paraguas y a abrigarse!` : `está lloviendo ☔ (${c.temp}°)`,
      nieve: `¡está nevando! ❄️ (${c.temp}°) gorrito y bufanda`,
      frio: s <= 3 ? `¡brrr! ${c.temp}° 🥶 gorro y bufanda gruesa` : s <= 9 ? `hace friíto, ¡gorro y bufanda! 🧣 (${c.temp}°)` : `fresquito 🧣 (${c.temp}°), bufanda`,
      calor: s >= 31 ? `¡qué solazo! ${c.temp}° 😎 sombrero y lentes` : `¡qué calor! 😎 (${c.temp}°)`,
      sol: s <= 14 ? `soleado pero fresquito 🧣 (${c.temp}°)` : s <= 18 ? `bonito día, un pelín fresco 🧣 (${c.temp}°)` : s >= 24 ? `qué bonito día ☀️ (${c.temp}°) lentes de sol` : `qué bonito día ☀️ (${c.temp}°)`,
      nublado: s <= 9 ? `nublado y frío ⛅🧣 (${c.temp}°)` : s <= 18 ? `nublado y fresco ⛅ (${c.temp}°)` : `está nublado ⛅ (${c.temp}°)`,
    };
    const t = frase[c.tipo];
    if (t) setTimeout(() => libre()?.say(t, 3.5), 1500);
  }

  // ---------- notas en el escritorio ----------
  const COLORES = { amarillo: ['#FFF3A6', '#D9C24A'], rosa: ['#FFD3E2', '#D98AA6'], azul: ['#D2ECFF', '#7DB3D9'], verde: ['#D8F5D0', '#86C278'] };
  function posNota(n) {
    const p = n.mascotaId && world.pets.find((q) => q.cfg.id === n.mascotaId && !q.oculto);
    if (p) return { x: p.x - 70, y: p.y - p.h - 120, pegada: p };
    return { x: (n.x ?? 0.75) * world.W, y: (n.y ?? 0.25) * world.H };
  }
  function dibujarNotas(c) {
    for (const n of world.ajustes?.notas || []) {
      const { x, y, pegada } = posNota(n);
      const [fondo, borde] = COLORES[n.color] || COLORES.amarillo;
      c.save(); c.translate(x + 70, y + 50); c.rotate(pegada ? Math.sin(pegada.t * 2) * 0.03 : (n.id.charCodeAt(n.id.length - 1) % 5 - 2) * 0.02); c.translate(-70, -50);
      c.fillStyle = 'rgba(30,20,25,.15)'; c.fillRect(4, 6, 140, 100);
      c.fillStyle = fondo; c.strokeStyle = borde; c.lineWidth = 2;
      c.beginPath(); c.roundRect(0, 0, 140, 100, 6); c.fill(); c.stroke();
      if (pegada) { c.strokeStyle = '#8A6A4A'; c.lineWidth = 3; c.beginPath(); c.moveTo(70, 100); c.lineTo(70, 116); c.stroke(); }
      else { c.fillStyle = '#FF5C8A'; c.beginPath(); c.arc(70, 6, 6, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#3A2E39'; c.font = '600 13px "Segoe UI", sans-serif';
      partir(c, n.texto, 120).slice(0, 5).forEach((l, i) => c.fillText(l, 10, 26 + i * 16));
      c.fillStyle = 'rgba(58,46,57,.55)'; c.font = '700 13px "Segoe UI", sans-serif'; c.fillText('✓', 124, 94);
      c.restore();
    }
  }
  function zonasNotas(hit) {
    for (const n of world.ajustes?.notas || []) {
      const { x, y, pegada } = posNota(n);
      hit({ x: x + 112, y: y + 76, w: 28, h: 24, cursor: 'pointer', clic: () => quitarNota(n) });
      if (!pegada) hit({ x, y, w: 140, h: 100, cursor: 'grab', arrastrar: {
        mover: (mx, my, d) => { n.x = (mx - d.ox) / world.W; n.y = (my - d.oy) / world.H; },
        soltar: () => desk.poner('notas', world.ajustes.notas),
      } });
    }
  }
  function quitarNota(n) {
    world.ajustes.notas = world.ajustes.notas.filter((x) => x.id !== n.id);
    desk.poner('notas', world.ajustes.notas);
    const p = libre(); p?.say('¡tarea cumplida! ✔', 2); world.sonar('gana', p);
    world.burst('star', posNota(n).x + 70, posNota(n).y + 50, 5);
  }

  // ---------- foto para el álbum ----------
  function foto() {
    const visibles = world.pets.filter((p) => !p.oculto);
    if (!visibles.length) return;
    visibles.forEach((p) => { if (p.state === 'sleep') p.wake(''); p.expr = 'happy'; p.exprT = 2; });
    visibles[0].say('¡cheese! 📸', 1.4, true);
    setTimeout(() => { world.tomarFoto = true; }, 1300);
  }
  // se llama justo después de dibujar el cuadro (con el WebGL todavía en el buffer)
  function componerFoto(capas) {
    world.tomarFoto = false;
    const visibles = world.pets.filter((p) => !p.oculto);
    if (!visibles.length) return;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity;
    for (const p of visibles) { x0 = Math.min(x0, p.x - p.w / 2); x1 = Math.max(x1, p.x + p.w / 2); y0 = Math.min(y0, p.y - p.h - 60); }
    const pad = 40;
    x0 = Math.max(0, x0 - pad); x1 = Math.min(world.W, x1 + pad);
    if (x1 - x0 < 420) { const m = (x0 + x1) / 2; x0 = Math.max(0, m - 210); x1 = Math.min(world.W, x0 + 420); }
    y0 = Math.max(0, y0); const y1 = world.H;
    const dpr = world.dpr || window.devicePixelRatio || 1;   // la misma escala de los lienzos
    const W = Math.round((x1 - x0) * dpr), H = Math.round((y1 - y0) * dpr);
    const marco = Math.round(18 * dpr), pie = Math.round(46 * dpr);
    const cv = document.createElement('canvas'); cv.width = W + marco * 2; cv.height = H + marco + pie;
    const c = cv.getContext('2d');
    c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, cv.width, cv.height);
    const g = c.createLinearGradient(0, marco, 0, marco + H);
    g.addColorStop(0, '#CFE8FF'); g.addColorStop(0.7, '#FFE9F2'); g.addColorStop(1, '#FFD9B8');
    c.fillStyle = g; c.fillRect(marco, marco, W, H);
    for (const capa of capas) c.drawImage(capa, x0 * dpr, y0 * dpr, W, H, marco, marco, W, H);
    c.fillStyle = '#3A2E39'; c.font = `600 ${Math.round(17 * dpr)}px "Segoe UI", sans-serif`;
    const fecha = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
    c.fillText(`${visibles.map((p) => p.nombre).slice(0, 5).join(', ')} · ${fecha}`, marco, marco + H + Math.round(30 * dpr));
    world.flash = 1;
    world.sonar('foto');
    desk.guardarFoto(cv.toDataURL('image/png')).then(() => world.decir('📸 ¡guardada en el álbum!')).catch(() => world.decir('No pude guardar la foto 😢'));
  }

  // ---------- protector de pantalla: pijamada ----------
  function protector(v) {
    world.protector = v;
    const ps = world.pets.filter((p) => !p.oculto);
    if (v) {
      ps.forEach((p, i) => {
        p.endMode();
        const x = world.W / 2 + (i - (ps.length - 1) / 2) * Math.min(170, (world.W - 200) / Math.max(1, ps.length));
        p.ocupada = true;
        p.goTo(x, (q) => q.sleep(''), 1);
      });
    } else {
      ps.forEach((p) => { p.ocupada = false; if (p.state === 'sleep') p.wake(''); else p.setState('idle', 1); });
      world.estrellas = null;
    }
  }
  function dibujarProtector(c) {
    if (!world.protector) return;
    const g = c.createLinearGradient(0, 0, 0, world.H);
    g.addColorStop(0, '#0E1033'); g.addColorStop(0.6, '#2A1F55'); g.addColorStop(1, '#4A2F5E');
    c.fillStyle = g; c.fillRect(0, 0, world.W, world.H);
    world.estrellas ||= Array.from({ length: 120 }, () => ({ x: Math.random(), y: Math.random() * 0.7, r: Math.random() * 1.6 + 0.4, f: Math.random() * 6 }));
    const t = performance.now() / 1000;
    for (const s of world.estrellas) { c.globalAlpha = 0.5 + Math.sin(t * 1.5 + s.f) * 0.4; c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(s.x * world.W, s.y * world.H, s.r, 0, Math.PI * 2); c.fill(); }
    c.globalAlpha = 1;
    c.fillStyle = '#FFF4C2'; c.beginPath(); c.arc(world.W * 0.82, world.H * 0.18, 46, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#E8DBA0'; for (const [dx, dy, r] of [[-12, -8, 8], [14, 10, 6], [-4, 18, 5]]) { c.beginPath(); c.arc(world.W * 0.82 + dx, world.H * 0.18 + dy, r, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.55)'; c.font = '600 16px "Segoe UI", sans-serif'; c.textAlign = 'center';
    c.fillText('Shhh… pijamada 💤  (mueve el ratón para despertarlos)', world.W / 2, world.H - 30);
    c.textAlign = 'left';
  }

  // ---------- dibujo de letreros, cargas y Pomodoro ----------
  function dibujarPet(c, p) {
    if (p.oculto) return;
    if (p.carga) {
      c.save(); c.font = `${Math.round(Math.min(44, p.h * 0.38))}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`; c.textAlign = 'center';
      const lado = p.state === 'trabajo' ? 1 : p.dir;
      c.fillText(p.carga, p.x + lado * p.w * 0.42, p.y - p.h * 0.28 + Math.sin(p.t * 6) * 2);
      c.restore();
    }
    if (p.letrero) {
      c.save(); c.font = '700 16px "Segoe UI", sans-serif';
      const w = c.measureText(p.letrero).width + 30, h = 40, x = p.x - w / 2, y = p.y - p.h - h - 34 + Math.sin(p.t * 3) * 3;
      c.strokeStyle = '#7A5230'; c.lineWidth = 5; c.beginPath(); c.moveTo(p.x, y + h); c.lineTo(p.x, p.y - p.h * 0.6); c.stroke();
      c.fillStyle = '#F2D29B'; c.strokeStyle = '#7A5230'; c.lineWidth = 3;
      c.beginPath(); c.roundRect(x, y, w, h, 8); c.fill(); c.stroke();
      c.fillStyle = '#4A3020'; c.textAlign = 'center'; c.fillText(p.letrero, p.x, y + 26);
      c.restore();
    }
    const pom = world.pomodoro;
    if (pom && pom.pet === p && pom.fin) {
      const falta = Math.max(0, pom.fin - Date.now()), m = Math.floor(falta / 60000), s = Math.floor((falta % 60000) / 1000);
      const txt = `${pom.fase === 'trabajo' ? '🍅' : '☕'} ${m}:${DOS(s)}`;
      c.save(); c.font = '700 15px "Segoe UI", sans-serif';
      const w = c.measureText(txt).width + 22, x = p.x - w / 2, y = p.y + 6;
      c.fillStyle = pom.fase === 'trabajo' ? '#FF6B6B' : '#3ECF8E'; c.beginPath(); c.roundRect(x, y, w, 26, 13); c.fill();
      c.fillStyle = '#FFFFFF'; c.textAlign = 'center'; c.fillText(txt, p.x, y + 18);
      c.restore();
      if (pom.fase === 'trabajo' && m > 0 && m % 5 === 0 && s === 0 && pom.aviso !== m) { pom.aviso = m; p.say(`faltan ${m} min 💪`, 2.5); }
    }
  }

  function actualizar(dt) {
    cadaMinuto();
    if (sudor > 0) {
      sudor -= dt;
      for (const p of world.pets) if (!p.oculto && Math.random() < dt * 1.5) world.spawn('gota', p.x + (Math.random() - 0.5) * p.w * 0.6, p.top + 10);
    }
    if (world.clima?.tipo === 'nieve' && !world.dnd && Math.random() < dt * 2) world.spawn('copo', Math.random() * world.W, -10);
  }

  return { recordatorio, compu, pomodoro, cpu, descarga, mensaje, ordenado, iniciarBateria, clima, dibujarNotas, zonasNotas, foto, componerFoto, protector, dibujarProtector, dibujarPet, actualizar, cadaMinuto };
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
  return out;
}
