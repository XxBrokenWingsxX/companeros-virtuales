// 3.4.0 "Viven en la PC": los compas se enteran de lo que pasa en la compu y lo usan.
//   1. Cuerpo = PC: calor (CPU), memoria llena, disco lleno y calma cuando todo está tranquilo.
//   2. Batería y red: tiemblan sin batería, buscan el cargador, se asustan sin internet y festejan cuando vuelve.
//   3. Hora y uso: saludo al prender la compu, descansos según cuánto llevas sin parar, "¡volviste!" y a dormir de madrugada.
//   4. Ventanas: brincan a los bordes de tus ventanas, pasean por ahí y se van con ellas si las mueves.
//   5. Apps: comentan lo que abres (navegador, Word, Excel, chats, juegos...), solo por el nombre del programa.
// Todo es local, cada cosa se puede apagar en Ajustes > "Viven en tu PC" y siempre respeta "No molestar".

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (l) => l[Math.floor(Math.random() * l.length)];
import { crearVentanasVida } from './ventanas-vida.js';
const G = 2300;   // misma gravedad que pet.js

export const DEFECTO = {
  activo: true, charla: 'normal',
  cuerpo: true, bateriaRed: true, hora: true, descansos: true, descansoCada: 60,
  ventanas: true, apps: true, callarReuniones: true,
  ventanasSentarse: true, ventanasAsomarse: true, ventanasEsconderse: true,
};
// qué tan seguido hablan: poca = más espaciado, mucha = más seguido
export const FACTOR_CHARLA = { poca: 2.5, normal: 1, mucha: 0.5 };

// ---------- apps: el nombre del programa decide qué comentan ----------
// Solo se mira el nombre del .exe (por ejemplo "chrome"), nunca el título de la ventana ni lo que hay dentro.
export const CATEGORIAS = [
  { id: 'reunion', re: /^(zoom|teams|ms-teams|webex|skype|meet|slack huddle|whereby)$/, cada: 30, frases: ['¡reunión! me quedo calladito 🤫', 'shhh, que están en una llamada 🤐', 'yo no hago ruido, lo prometo 🙊'] },
  { id: 'grabando', re: /^(obs|obs64|obs32|streamlabs|bandicam|medal)$/, cada: 30, frases: ['¡silencio, estamos al aire! 🎙️', 'saluden a la cámara 📹', '¡luces, cámara, acción! 🎬'] },
  { id: 'admin', re: /^taskmgr$/, cada: 20, frases: ['¡el administrador de tareas! 😰 ¿me vas a cerrar?', 'no no no, yo soy buena gente 🙏', 'uy, ¿quién se portó mal? 👀'] },
  { id: 'terminal', re: /^(cmd|powershell|pwsh|windowsterminal|wt|conhost|bash|wsl)$/, cada: 25, frases: ['¡modo hacker! 💻', 'eso se ve muy técnico 😎', 'yo solo miro, no toco nada 🙈'] },
  { id: 'programar', re: /^(code|devenv|idea64|pycharm64|webstorm64|sublime_text|atom|rider64|androidstudio64|clion64|cursor)$/, cada: 25, frases: ['¡programando! 💻 sin bugs, por favor 🐛', 'tecla va, tecla viene ⌨️', '¡qué concentración! ✨'], porMascota: { capi: ['¡yo también construyo cosas! 🛠️', 'ese código me suena a obra en construcción 🏗️'] } },
  { id: 'chat', re: /^(whatsapp|discord|telegram|messenger|signal|line)$/, cada: 25, frases: ['¡saluda de mi parte! 💬', 'cuéntales que aquí estamos 👋', 'chismecito, ¿no? 👀'] },
  { id: 'juego', re: /^(steam|steamwebhelper|epicgameslauncher|battle\.net|riotclientservices|riotclientux|origin|eadesktop|ubisoftconnect|gog galaxy|goggalaxy|minecraft|minecraftlauncher)$/, cada: 40, frases: ['¡hora de jugar! 🎮', '¡a ganar! 🏆', 'yo animo desde aquí 📣'], porMascota: { murloc: ['¡mrgl mrgl! ¡a jugar! 🎮'] } },
  { id: 'documento', re: /^(winword|wordpad|notepad|notepad\+\+|writer|swriter|onenote|obsidian|notion|typora)$/, cada: 25, frases: ['¡a escribir! ✍️', 'tú puedes con ese documento 💪', 'una palabrita más y listo 📝'], porMascota: { capi: ['¡a construir ese documento! 🛠️'] } },
  { id: 'numeros', re: /^(excel|scalc|numbers)$/, cada: 25, frases: ['uy, ¡números! 🔢', 'celdas y más celdas 😵', 'yo cuento hasta tres y ya 🧮'] },
  { id: 'presentacion', re: /^(powerpnt|simpress|keynote)$/, cada: 30, frases: ['¡presentación! 🎤 nosotros aplaudimos 👏', 'diapositivas bonitas, por favor ✨'] },
  { id: 'calculadora', re: /^(calculator|calculatorapp|calc|win32calc|applicationframehost)$/, cada: 30, frases: ['¡matemáticas! 🧮', 'dos más dos son... cuatro, ¿verdad? 🤔'] },
  { id: 'dibujo', re: /^(photoshop|mspaint|paintdotnet|gimp-2\.10|krita|figma|illustrator|canva|aseprite|blender|clipstudiopaint)$/, cada: 25, frases: ['¡qué creatividad! 🎨', 'quiero ver cuando termines 🖼️', 'ese dibujo va a quedar precioso ✨'] },
  { id: 'correo', re: /^(outlook|olk|thunderbird|mailbird|hxoutlook|windowscommunicationsapps)$/, cada: 30, frases: ['¡correos! 📧 tantos...', 'espero que sean buenas noticias 📬'] },
  { id: 'lectura', re: /^(acrobat|acrord32|acrord64|foxitreader|sumatrapdf|kindle|calibre)$/, cada: 30, frases: ['¡leyendo! 📖', 'shhh, que están leyendo 🤫'] },
  { id: 'ajustes', re: /^(systemsettings|control)$/, cada: 30, frases: ['¡los ajustes! 🔧 no toques nada raro 😅', 'ahí hay botones peligrosos 🙈'] },
  { id: 'navegador', re: /^(chrome|msedge|firefox|opera|opera_gx|operagx|brave|vivaldi|arc|zen|librewolf|iexplore)$/, cada: 30, frases: ['¡a navegar! 🌐', 'tantas pestañas... 🗂️', 'no te pierdas en internet 😅'], porMascota: { tibu: ['¡navego mares... de internet! 🦈'], bolita: ['¡navegamos juntos! 🐳'] } },
  { id: 'archivos', re: /^explorer$/, cada: 45, prob: 0.35, frases: ['¡carpetas! 📁 ¿buscas algo?', 'qué orden tan bonito 🗂️'] },
];
export const categoriaApp = (exe) => {
  const n = String(exe || '').toLowerCase().replace(/\.exe$/, '').trim();
  return CATEGORIAS.find((c) => c.re.test(n)) || null;
};

// ---------- ventanas: cómo llegar de un salto ----------
// Velocidades para salir del piso y caer justo sobre el borde (con un poquito de aire arriba).
export function planSalto(x0, ground, destino, x1 = destino.x + destino.w * rand(0.25, 0.75), margen = 70) {
  const H = ground - destino.y;
  if (!(H > 60)) return null;
  const v = Math.sqrt(2 * G * (H + margen));
  const t = (v + Math.sqrt(Math.max(0, v * v - 2 * G * H))) / G;
  const vx = (x1 - x0) / t;
  if (Math.abs(vx) > 520) return null;
  return { v, vx, x1, t };
}

export function crearHabitantes(world, { recordatorio = null } = {}) {
  const cfg = () => ({ ...DEFECTO, ...(world.ajustes?.habitat || {}) });
  const on = (k) => { const c = cfg(); return c.activo !== false && c[k] !== false; };
  const factor = () => FACTOR_CHARLA[cfg().charla] || 1;
  const visibles = () => world.pets.filter((p) => !p.oculto && !p.visitante);
  const libre = (pref) => {
    const ps = visibles().filter((p) => !p.ocupada && !p.dragged && !p.air);
    return ps.find((p) => p.kind === pref) || ps.find((p) => p.state !== 'sleep') || ps[0] || null;
  };
  // "calmado": que no estorbemos (no molestar, protector, juegos, pausas)
  const calmado = () => !world.dnd && !world.protector && !world.pausado && !world.concentrando && !(world.habitat.silencioHasta > Date.now());
  // cada clave solo suena cada tanto (y más espaciada si la charla es "poca")
  const ultimo = {};
  const puede = (clave, minutos) => {
    const ahora = Date.now();
    if (ultimo[clave] && ahora - ultimo[clave] < minutos * 60000 * factor()) return false;
    ultimo[clave] = ahora;
    return true;
  };
  const diceTodos = (texto) => { const p = libre(); if (p) { if (p.state === 'sleep') p.wake(''); p.say(texto, 3.6, true); } return p; };

  world.habitat = { calor: false, ramLlena: false, discoLleno: false, sinRed: false, uso: 0, silencioHasta: 0, pc: null };
  world.plataformas = [];
  const vidaVentanas = crearVentanasVida(world, { on, calmado, visibles });
  world.calor = false;

  // =====================================================================
  // 1. Cuerpo = PC
  // =====================================================================
  let cpuAltas = 0, cpuBajas = 0, ramAltas = 0, sudor = 0, abanicados = 0;
  function pc(d) {
    world.habitat.pc = d;
    if (!on('cuerpo')) { if (world.calor) { world.calor = false; world.habitat.calor = false; } return; }
    if (d.cpu >= 85) { cpuAltas++; cpuBajas = 0; } else if (d.cpu < 60) { cpuAltas = 0; if (world.calor) { world.calor = false; world.habitat.calor = false; } cpuBajas = d.cpu < 25 ? cpuBajas + 1 : 0; }
    if (cpuAltas >= 3 && !world.calor) {
      world.calor = true; world.habitat.calor = true; sudor = 25;
      if (calmado() && puede('calor', 10)) {
        const p = diceTodos(pick(['¡uf! la compu está trabajando duro 🥵', '¡qué calor hace aquí adentro! 🔥', 'la compu está sudando 😅']));
        if (p) { p.carga = '💨'; setTimeout(() => { if (p.carga === '💨') p.carga = null; }, 6000); }
      }
    }
    // memoria llena
    ramAltas = d.ram >= 90 ? ramAltas + 1 : 0;
    if (ramAltas === 3 && calmado() && puede('ram', 30)) {
      const ps = visibles().filter((p) => !p.air && !p.dragged);
      ps.forEach((p) => { p.expr = 'squeeze'; p.exprT = 3; p.kick(0.3); });
      diceTodos(pick(['¡uf, nos aprietan! la memoria está llenita 🧠', 'ya no cabe nada más aquí adentro 😵', 'qué apretados estamos, ¿cerramos algo? 🧠']));
      world.habitat.ramLlena = true;
    } else if (d.ram < 80) world.habitat.ramLlena = false;
    // disco casi lleno
    if (d.disco >= 92 && !world.habitat.discoLleno) {
      world.habitat.discoLleno = true;
      if (calmado() && puede('disco', 360)) {
        const cala = visibles().find((p) => p.kind === 'cala');
        const p = cala && !cala.air && !cala.ocupada ? cala : libre();
        if (p) { if (p.state === 'sleep') p.wake(''); p.carga = '🍔'; p.kick(0.5); p.say(p.kind === 'cala' ? 'ay, ¡me comí todo el disco! estoy llenísima 🎃' : 'uff, el disco está llenísimo, ¡qué panzota! 🍔', 4.5, true); setTimeout(() => { if (p.carga === '🍔') p.carga = null; }, 6000); }
      }
    } else if (d.disco < 88) world.habitat.discoLleno = false;
    // todo tranquilo por un buen rato: alguien se echa a descansar
    if (cpuBajas >= 24 && calmado() && !world.media?.activo && puede('relax', 25)) {   // 24 lecturas ≈ 2 min
      const p = libre();
      if (p && p.state !== 'sleep') p.sleep('qué tranquilo está todo 😌');
    }
  }

  // =====================================================================
  // 2. Batería y red
  // =====================================================================
  let tiembla = 0, nivelBat = 1, cargando = true;
  function bateria(b) {   // b: { level 0..1, charging, evento: 'nivel' | 'carga' | 'inicio' }
    nivelBat = b.level; const antes = cargando; cargando = !!b.charging;
    const activa = on('bateriaRed');
    world.bateriaBaja = activa && b.level <= 0.2 && !b.charging;
    if (!activa) return;
    if (world.bateriaBaja) {
      tiembla = Math.max(tiembla, 1);
      if (calmado() && puede('bateria', 10)) {
        const p = libre();
        if (p) {
          if (p.state === 'sleep') p.wake('');
          p.say(`batería bajita (${Math.round(b.level * 100)}%) 🔋 ¿me conectas?`, 4, true);
          if (b.level <= 0.15 && !p.ocupada) buscarCargador(p);
        }
      }
    } else if (b.charging && !antes && b.level < 0.95 && b.evento === 'carga' && calmado()) {
      const p = libre();
      if (p) { p.jump(650, true); p.say('¡energía! ⚡', 2); world.burst('star', p.x, p.top, 5); }
      tiembla = 0;
    }
  }
  // el compa da vueltas buscando el enchufe con cara de preocupación
  function buscarCargador(p) {
    p.ocupada = true; p.carga = '🔌';
    const x = Math.max(p.w, Math.min(world.W - p.w, p.x + rand(-300, 300)));
    p.goTo(x, (q) => {
      q.setState('espera', 5); q.say('¿dónde está el cargador? 🔌', 3, true);
      setTimeout(() => { q.carga = null; q.ocupada = false; if (q.state === 'espera') q.setState('idle', 1); }, 5500);
    }, 1.6);
  }

  let sinRedTimer = null, sinRedDesde = 0;
  function redCayo() {
    clearTimeout(sinRedTimer);
    sinRedTimer = setTimeout(() => {   // un ratito de espera: a veces el wifi parpadea
      if (navigator.onLine || !on('bateriaRed')) return;
      sinRedDesde = Date.now(); world.habitat.sinRed = true;
      if (!calmado()) return;
      const p = libre();
      if (!p) return;
      if (p.state === 'sleep') p.wake('');
      p.carga = '🔦'; p.expr = 'worried'; p.exprT = 6;
      p.say('¡se fue el internet! 🔦 no veo nada...', 4.5, true);
      visibles().filter((q) => q !== p && !q.air && !q.dragged).forEach((q) => { q.expr = 'worried'; q.exprT = 5; q.kick(0.2); });
      setTimeout(() => { if (p.carga === '🔦' && !world.habitat.sinRed) p.carga = null; }, 500);
    }, 2500);
  }
  function redVolvio() {
    clearTimeout(sinRedTimer);
    const duro = sinRedDesde && Date.now() - sinRedDesde > 3000;
    world.habitat.sinRed = false;
    for (const p of world.pets) if (p.carga === '🔦') p.carga = null;
    if (!duro || !on('bateriaRed') || !calmado()) { sinRedDesde = 0; return; }
    sinRedDesde = 0;
    const ps = visibles().filter((p) => !p.air && !p.dragged && !p.ocupada);
    ps.forEach((p, i) => setTimeout(() => { if (p.state === 'sleep') p.wake(''); p.jump(rand(500, 680), true); world.burst('star', p.x, p.top, 3); }, i * 130));
    ps[0]?.say('¡volvió el internet! 🎉', 3, true);
    world.sonar?.('gana', ps[0]);
  }
  window.addEventListener('offline', redCayo);
  window.addEventListener('online', redVolvio);

  // =====================================================================
  // 3. Hora y uso
  // =====================================================================
  function encendido(d = {}) {
    if (!on('hora') || (!d.probar && !puede('encendido', 20))) return;
    const h = new Date().getHours();
    const bloque = h < 6 ? 'madrugada' : h < 12 ? 'mañana' : h < 19 ? 'tarde' : 'noche';
    const texto = { madrugada: '*bostezo* ¿tan tarde prendiste la compu? 🦉', mañana: '*bostezo* ¡buenos días! ☀️ qué bueno que ya prendiste la compu', tarde: '*bostezo* ¡hola! ya prendiste la compu 🌤️', noche: '*bostezo* ¡buenas noches! qué bueno que ya prendiste la compu 🌙' }[bloque];
    setTimeout(() => {
      if (world.dnd) return;
      const ps = visibles();
      ps.forEach((p, i) => setTimeout(() => { if (p.state === 'sleep') p.wake(''); if (!p.air && !p.ocupada) { p.kick(0.6); p.expr = 'closed'; p.exprT = 1.2; } }, i * 220));   // estiramiento
      const p = libre(); p?.say(texto, 4.5, true);
      // así el saludo normal de la hora no se repite
      if (world.vida && world.general?.saludos !== false) { world.vida.ultimoSaludo = new Date().toDateString() + bloque; world.guardarVida?.(); }
    }, 3200);
  }

  function uso(d) {   // d: { minutos, avisarDescanso, volvio }
    world.habitat.uso = d.minutos || 0;
    if (!on('hora')) return;
    if (d.volvio && d.volvio >= 15 && calmado() && puede('volvio', 10)) {
      const p = libre();
      if (p) {
        if (p.state === 'sleep') p.wake('');
        p.jump(600, true); world.burst('heart', p.x, p.top, 5);
        p.say(d.volvio >= 120 ? '¡cuánto tiempo! 🥹 te extrañamos' : '¡volviste! 🥰', 3.6, true);
        world.sonar?.('llega', p);
      }
    }
    if (d.avisarDescanso && on('descansos') && calmado()) {
      const horas = Math.floor(d.minutos / 60), m = Math.round(d.minutos % 60);
      const cuanto = horas ? `${horas} h${m >= 5 ? ' ' + m + ' min' : ''}` : `${Math.round(d.minutos)} min`;
      const texto = `Llevas ${cuanto} con la compu 👀 ¡párate y estírate un ratito! 🙆`;
      // uno trae el letrero para que le des clic (primero él, así el recordatorio lo escoge antes de que los demás brinquen) y todos se estiran
      if (recordatorio) recordatorio({ texto, tipo: 'estirar' }); else diceTodos(texto);
      visibles().filter((p) => !p.air && !p.ocupada && !p.dragged).forEach((p, i) => setTimeout(() => { if (p.ocupada) return; if (p.state === 'sleep') p.wake(''); p.jump(rand(420, 560), true); p.expr = 'happy'; p.exprT = 1.5; }, 300 + i * 160));
    }
  }

  // de madrugada y con la compu en uso: primero avisan, y si sigues, se duermen contigo
  let ultimoMinutoHora = -1;
  function revisarMadrugada() {
    if (!on('hora') || !calmado()) return;
    const ahora = world.ahora ? world.ahora() : new Date();
    if (ahora.getMinutes() === ultimoMinutoHora) return;
    ultimoMinutoHora = ahora.getMinutes();
    const h = ahora.getHours();
    if (h >= 0 && h < 5 && world.habitat.uso > 0) {
      if (h === 0 && puede('medianoche', 180)) { visibles().forEach((p) => { p.expr = 'closed'; p.exprT = 1.5; }); diceTodos('*bostezo* ya es medianoche 🌙 ¿no es hora de dormir?'); }
      else if (h >= 1 && puede('duermen', 300)) {
        const ps = visibles().filter((p) => !p.ocupada && !p.air && !p.dragged && p.state !== 'sleep');
        if (ps.length) {
          ps[0].say('zzz... nos vamos a dormir 😴 tú también descansa, ¿sí?', 4, true);
          ps.forEach((p, i) => setTimeout(() => { if (!p.ocupada) { p.siestaHasta = Date.now() + 40 * 60000; p.sleep(''); } }, 2500 + i * 700));
        }
      }
    }
  }

  // =====================================================================
  // 4. Ventanas como plataformas
  // =====================================================================
  // `lista` viene de main ya convertida a las coordenadas de la capa de los compas: [{x, y, w, h}]
  function ventanas(lista) {
    const piso = world.ground || 0;
    let nuevas = [];
    if (on('ventanas') && !world.protector) {
      nuevas = (lista || [])
        .map((r) => { const x0 = Math.max(0, r.x), x1 = Math.min(world.W, r.x + r.w); return { x: x0, y: Math.round(r.y), w: x1 - x0, h: r.h }; })
        .filter((r) => r.w >= 220 && r.y >= 90 && r.y <= piso - 90);
    }
    // cada compa que estaba parado en una ventana la sigue (si se movió) o se cae (si ya no está)
    for (const p of world.pets) {
      if (!p.sobre) continue;
      const v = p.sobre;
      let mejor = null, mejorPuntos = 650;
      for (const r of nuevas) {
        const puntos = Math.abs(r.x - v.x) + Math.abs(r.y - v.y) + Math.abs(r.w - v.w) * 0.5;
        if (puntos < mejorPuntos) { mejor = r; mejorPuntos = puntos; }
      }
      if (mejor && !p.air) {
        const dx = mejor.x - v.x;
        p.x += dx; if (p.targetX != null) p.targetX += dx;
        p.sobre = mejor; p.y = mejor.y + (p.hundido || 0);
        if (Math.abs(mejor.y - v.y) > 30 && Math.abs(dx) < 4) p.kick(0.25);
      } else if (!mejor) {
        p.sobre = null;
        if (!p.air && !p.dragged) { p.air = true; p.vy = 0; p.vx = 0; p.setState('fall'); p.say('¡se me fue la ventana! 😱', 1.8, true); }
      }
    }
    if (nuevas.length > world.plataformas.length && !world.pets.some((p) => p.sobre && p.air)) ventanaNuevaT = Date.now();
    world.plataformas = nuevas;
    vidaVentanas.ventanasCambiaron(nuevas);
  }

  function aterrizo(p, r) {
    p.sobre = r; p.sobreDesde = Date.now();
    p.nuevoSalto = Date.now() + rand(50, 140) * 1000;   // cuándo se aburre y baja
    if (calmado() && puede('vista', 2)) p.say(pick(['¡qué vista! 🏔️', 'desde aquí se ve todo 👀', '¡arriba, arriba! 🎉', 'mira, ¡estoy en tu ventana! 🪟']), 2.4, true);
    world.burst('star', p.x, p.y - 4, 2);
  }

  // en cada vuelta alguno puede subirse a una ventana, o bajarse si ya se aburrió
  let cadaSegundo = 0;
  function pensarVentanas() {
    if (!on('ventanas') || !world.plataformas.length || !calmado()) return;
    reaccionarVentanaNueva();
    for (const p of visibles()) {
      if (p.sobre) {
        if (!p.air && p.nuevoSalto && Date.now() > p.nuevoSalto && !p.ocupada) {
          p.nuevoSalto = 0; p.sobre = null; p.air = true; p.vx = p.dir * rand(60, 160); p.vy = -rand(150, 260);
          p.setState('fall'); p.expr = 'happy'; p.say('¡allá voy! 🪂', 1.6);
        }
        continue;
      }
      if (!p.free() || p.state === 'sleep' || Date.now() < (p.proximoSubir || 0)) continue;
      if (Math.random() > 0.35) continue;
      p.proximoSubir = Date.now() + rand(35, 90) * 1000 * factor();
      const destinos = world.plataformas.filter((r) => world.ground - r.y < 820 && r.w > p.w + 30);
      if (!destinos.length) continue;
      subirA(p, pick(destinos));
    }
  }

  // camina hasta junto a la ventana y brinca a su borde
  function subirA(p, d, frase = '¡hop hop hop! 🪟') {
    const x1 = d.x + d.w * rand(0.25, 0.75);
    const salida = Math.max(p.w, Math.min(world.W - p.w, x1 + (p.x < x1 ? -1 : 1) * rand(60, 200)));
    p.goTo(salida, (q) => {
      const plan = planSalto(q.x, world.ground, d, x1);
      if (!plan || !world.plataformas.includes(d) || q.ocupada) { q.setState('idle', 1); return; }
      q.air = true; q.vy = -plan.v; q.vx = plan.vx; q.dir = plan.vx >= 0 ? 1 : -1;
      q.setState('happy'); q.expr = 'happy'; q.exprT = 1.2;
      if (q.sp.is3d) q.spin = Math.PI * 2;
      q.kick(-0.35); world.sonar?.('boing', q); q.say(frase, 1.4);
    }, 1.3);
  }

  // cuando aparece una ventana nueva, alguien (aunque esté dormido) se asoma y se sube enseguida
  let ventanaNuevaT = 0;
  function reaccionarVentanaNueva() {
    if (!ventanaNuevaT || Date.now() - ventanaNuevaT > 25000) { ventanaNuevaT = 0; return; }
    if (visibles().some((q) => q.sobre)) { ventanaNuevaT = 0; return; }
    const p = visibles().find((q) => !q.ocupada && !q.dragged && !q.air && q.state !== 'sleep') || visibles().find((q) => !q.ocupada && !q.dragged && !q.air);
    const d = world.plataformas.filter((r) => world.ground - r.y < 820 && r.w > 120)[0];
    if (!p || !d) return;
    ventanaNuevaT = 0;
    const dormia = p.state === 'sleep';
    if (dormia) p.wake('');
    p.proximoSubir = Date.now() + 40000;
    setTimeout(() => { if (!p.ocupada && !p.air) subirA(p, world.plataformas.includes(d) ? d : (world.plataformas[0] || d), dormia ? '¡¿una ventana?! voy 👀' : '¡hop hop hop! 🪟'); }, dormia ? 900 : 150);
  }

  // la sombra de una mascota en el aire cae en el borde que tiene debajo, o en el piso de la pantalla
  function pisoBajo(p) {
    let piso = null;
    for (const r of world.plataformas) {
      if (p.x < r.x + 14 || p.x > r.x + r.w - 14 || p.y > r.y + 4) continue;
      if (piso == null || r.y < piso) piso = r.y;
    }
    return piso;
  }

  // =====================================================================
  // 5. Apps
  // =====================================================================
  const ultimaCat = {};
  let ultimoComentario = 0;
  function app(d) {
    const cat = categoriaApp(d.nombre);
    world.escritorioVivo?.programa(cat?.id);   // S14: modo concentración (solo el nombre del programa)
    if (!cat || !on('apps')) return;
    // reuniones: en silencio un buen rato (si así lo quiere)
    if (cat.id === 'reunion' && cfg().callarReuniones !== false) {
      world.habitat.silencioHasta = Date.now() + 45 * 60000;
      const p = libre();
      if (p && puede('cat-reunion', 30)) p.say(pick(cat.frases), 3.2, true);
      return;
    }
    if (!calmado() || world.media?.activo) return;
    const ahora = Date.now();
    if (ahora - ultimoComentario < 3 * 60000 * factor()) return;          // nunca dos comentarios seguidos
    if (ultimaCat[cat.id] && ahora - ultimaCat[cat.id] < cat.cada * 60000 * factor()) return;   // y cada tipo de app, de vez en cuando
    if (cat.prob && Math.random() > cat.prob) return;
    const p = libre();
    if (!p) return;
    ultimaCat[cat.id] = ultimoComentario = ahora;
    if (p.state === 'sleep') p.wake('');
    const propias = cat.porMascota?.[p.kind];
    p.say(pick(propias && Math.random() < 0.6 ? propias : cat.frases), 3.6, true);
    p.kick(0.25);
  }

  // =====================================================================
  // Botones de "Probar" de Ajustes: enseñan cada cosa sin esperar a que pase
  // =====================================================================
  function presentacion() {
    const ps = visibles().filter((p) => !p.ocupada && !p.dragged && !p.air);
    if (!ps.length) return;
    ps.forEach((p) => { if (p.state === 'sleep') p.wake(''); });
    const p = ps[0];
    p.say('¡Oye! Ahora vivimos en tu compu 🏠 y vemos cómo anda', 5, true);
    ps.forEach((q, i) => setTimeout(() => { if (!q.air) q.jump(rand(380, 520), true); }, 400 + i * 200));
    setTimeout(() => { const q = libre(); if (q) q.say('si te sirve de algo, lo cuentan: se sube a las ventanas 🪟, sudamos con calor 🥵 y te avisamos que descanses 🙆', 6, true); }, 5200);
    setTimeout(() => { const q = libre(); if (q) q.say('todo se apaga en Ajustes → Viven en tu PC 💛', 5, true); }, 11500);
  }
  function probar(que) {
    const p = libre();
    if (!p && que !== 'ventanas') return;
    if (que === 'cuerpo') {
      world.calor = true; world.habitat.calor = true; sudor = 8;
      p.carga = '💨'; p.say('¡uf! así me pongo cuando la compu trabaja muy duro 🥵', 4, true);
      setTimeout(() => { world.calor = false; world.habitat.calor = false; if (p.carga === '💨') p.carga = null; }, 7000);
    } else if (que === 'bateriaRed') {
      p.say('así me asusto si se va el internet 🔦', 3, true); p.carga = '🔦'; p.expr = 'worried'; p.exprT = 4;
      setTimeout(() => { if (p.carga === '🔦') p.carga = null; p.jump(600, true); p.say('¡y así festejo cuando vuelve! 🎉', 3, true); }, 4200);
    } else if (que === 'hora') {
      visibles().forEach((q, i) => setTimeout(() => { if (!q.air) q.jump(rand(420, 560), true); }, i * 160));
      p.say('¡así les aviso que se paren a estirarse! 🙆', 4, true);
    } else if (que === 'ventanas') {
      if (!world.plataformas.length) { diceTodos('abre una ventana que no esté maximizada y me subo a ella 🪟'); return; }
      const q = libre(); if (q) { q.proximoSubir = 0; const d = pick(world.plataformas); q.say('¡voy a subirme a una ventana! 🪟', 2, true);
        q.goTo(Math.max(q.w, Math.min(world.W - q.w, d.x + d.w / 2 + (q.x < d.x ? -150 : 150))), (r) => { const plan = planSalto(r.x, world.ground, d); if (!plan) { r.setState('idle', 1); return; } r.air = true; r.vy = -plan.v; r.vx = plan.vx; r.setState('happy'); r.expr = 'happy'; r.kick(-0.35); }, 1.5); }
    } else if (que === 'apps') {
      p.say(pick(CATEGORIAS.find((c) => c.id === 'navegador').frases), 3.6, true);
    }
  }

  // =====================================================================
  // Dibujo y vida de cada cuadro
  // =====================================================================
  function dibujar(c) {
    // linterna de quien busca luz sin internet
    for (const p of world.pets) {
      if (p.oculto || p.carga !== '🔦' || !world.habitat.sinRed) continue;
      c.save();
      const x = p.x + p.dir * p.w * 0.45, y = p.y - p.h * 0.3, l = 190 + Math.sin(p.t * 3) * 10;
      const g = c.createLinearGradient(x, y, x + p.dir * l, y);
      g.addColorStop(0, 'rgba(255,240,150,.38)'); g.addColorStop(1, 'rgba(255,240,150,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.lineTo(x + p.dir * l, y - 70); c.lineTo(x + p.dir * l, y + 70); c.closePath(); c.fill();
      c.restore();
    }
  }

  let sinSuelo = 0;
  function actualizar(dt) {
    if (sudor > 0) {
      sudor -= dt;
      for (const p of world.pets) if (!p.oculto && Math.random() < dt * 1.5) world.spawn('gota', p.x + (Math.random() - 0.5) * p.w * 0.6, p.top + 10);
    }
    if (tiembla > 0 && world.bateriaBaja) {   // temblorcito de frío/hambre de energía
      tiembla -= dt * 0.02;
      for (const p of world.pets) if (!p.oculto && !p.air && !p.dragged && p.state !== 'sleep' && Math.random() < dt * 3) p.kick(0.12);
    }
    // con ocupadas (recordatorios, juegos...) no se queda en una ventana: baja por su cuenta
    for (const p of world.pets) {
      if (p.sobre && (p.oculto || p.dragged)) p.sobre = null;
      if (p.sobre && p.ocupada && !p.air && p.state !== 'walk' && p.state !== 'espera') { p.sobre = null; p.air = true; p.vy = 0; p.vx = 0; }
    }
    if (!on('ventanas') && (world.plataformas.length || world.pets.some((p) => p.sobre))) ventanas([]);
    vidaVentanas.actualizar(dt);
    sinSuelo += dt;
    if (sinSuelo >= 1) { sinSuelo = 0; pensarVentanas(); vidaVentanas.pensar(); revisarMadrugada(); }
  }

  // todo lo que llega desde main por el canal 'habitat'
  function mensaje(d) {
    if (!d) return;
    switch (d.tipo) {
      case 'pc': return pc(d);
      case 'uso': return uso(d);
      case 'encendido': return encendido(d);
      case 'ventanas': return ventanas(d.lista);
      case 'app': return app(d);
      case 'probar': return probar(d.que);
      case 'presentacion': return presentacion();
    }
  }

  return { vidaVentanas, mensaje, actualizar, dibujar, bateria, aterrizo, pisoBajo, ventanas, pc, uso, app, encendido, probar, activo: on };
}
