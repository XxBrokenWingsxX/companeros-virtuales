// Lógica de una mascota: estados, física y dibujo 2D.
// Coordenadas en píxeles de pantalla; (x, y) es el punto entre las patitas, apoyado en el suelo.
const GRAVITY = 2300;
const COMENTARIOS_MUSICA = {
  normal: ['🎵', '♪ la la la ♪', '¡esa me encanta!', '¡a bailar!', '¡súbele!'],
  lento: ['qué relajante...', '~ ♪ ~', 'mmm, chill'],
  fuerte: ['¡¡YEAH!!', '🤘', '¡headbang!', '¡más fuerte!'],
};
const COMENTARIOS_VIDEO = {
  cine: ['¡jaja!', 'ñam ñam', '¡no puede ser!', 'ooooh', '¡qué buen video!', '¿otro más?'],
  aprender: ['📝 tomando notas', 'ahhh, ya entendí', '¿eso va en el examen?', 'interesante...'],
  miedo: ['¡aaah!', 'no veo, no veo', '¿ya pasó lo feo?', '*se tapa los ojos*'],
};
let nextPetId = 1;
const TAMANOS = { chico: 0.75, mediano: 1, grande: 1.3 };
const PERSONALIDADES = {
  normal: { vel: 1, salto: 1, charla: 1, cansancio: 1 },
  tranquilo: { vel: 0.8, salto: 0.4, charla: 0.7, cansancio: 1.1 },
  jugueton: { vel: 1.25, salto: 2, charla: 1.4, cansancio: 0.9 },
  dormilon: { vel: 0.85, salto: 0.7, charla: 0.8, cansancio: 2.6 },
};
const SOMBREROS = ['gorrito', 'gorroLana', 'gorroLluvia', 'sombreroPaja', 'santa', 'fiesta', 'bruja', 'gorroDormir', 'sombrero', 'gorra', 'visera', 'sombreroJardinero'];

class Pet {
  constructor(kind, x, world, cfg = null) {
    this.id = nextPetId++;
    this.kind = kind;
    this.sp = SPECIES[kind];
    this.w = this.sp.w; this.h = this.sp.h;
    this.world = world;
    this.cfg = cfg || { nombre: this.sp.nombre, tam: 'mediano', accesorio: 'ninguno', zona: 'todo', personalidad: 'normal', volumen: 70 };
    this.hambre = 0.2;
    this.oculto = false;      // de visita en otra compu, escondido en un juego...
    this.carga = null;        // lo que lleva en las manos (📦, ✉️, 🎁...)
    this.onArrive = null;
    this.aplicarCfg(this.cfg);
    this.x = x; this.y = -this.h;          // entra cayendo desde arriba
    this.prevY = this.y;
    this.vx = rand(-80, 80); this.vy = 0;
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.state = 'fall'; this.timer = 0; this.t = rand(0, 10);
    this.air = true;
    this.walkPhase = 0;
    this.squash = 0; this.squashV = 0;   // muelle de aplastar/estirar
    this.belly = 0; this.bellyV = 0;     // muelle de la panza (rebota sola)
    this.blink = 0; this.nextBlink = rand(1.5, 4);
    this.energy = rand(0.5, 1);
    this.bubble = null;
    this.pendingSay = null;
    this.expr = 'normal'; this.exprT = 0;
    this.targetX = null;
    this.cooldown = rand(4, 8);
    this.partner = null; this.mode = null;
    this.petting = 0;
    this.spin = 0;                        // vuelta completa al saltar de felicidad (Capi)
    this.dragged = false;
    this.particleT = 0;
    this.mimoAcum = 0;                    // cuánto la están acariciando (la IA no se aparta si es mucho)
    this.rumbo = null; this.cruzando = null;   // IA de convivencia: a dónde iba antes de brincar / a quién cruza
  }

  get top() { return this.y - this.h * (1 - this.squash); }
  // dónde está el piso para esta mascota: el de la pantalla o el borde de la ventana donde está parada (3.4.0)
  get suelo() { return this.sobre ? this.sobre.y : this.world.ground; }
  get nombre() { return this.cfg.nombre || this.sp.nombre; }
  get pers() { return PERSONALIDADES[this.cfg.personalidad] || PERSONALIDADES.normal; }

  aplicarCfg(cfg) {
    this.cfg = cfg;
    const tg = this.world.general?.tamGeneral || 1;
    this.h = Math.round(this.sp.h * (TAMANOS[cfg.tam] || 1) * tg);
    this.w = Math.round((this.ratio || this.sp.w / this.sp.h) * this.h);
  }

  // hasta dónde puede pasear según "dónde vive"
  limites() {
    const W = this.world.W, m = this.w / 2 + 4;
    // parada sobre una ventana: solo puede pasear por el pedazo de borde que se ve
    const v = this.sobre;
    if (v && v.w > this.w + 24) return [v.x + this.w / 2 + 8, v.x + v.w - this.w / 2 - 8];
    const z = { izquierda: [0, 0.38], derecha: [0.62, 1], centro: [0.28, 0.72] }[this.cfg.zona] || [0, 1];
    return [Math.max(m, W * z[0] + m), Math.min(W - m, W * z[1] - m)];
  }

  // lo que lleva puesto ahora, menos lo que la dueña le quitó a mano desde el panel (cfg.quitar)
  ropa() {
    const todo = this.ropaCompleta(), q = this.cfg.quitar;
    return Array.isArray(q) && q.length ? todo.filter((x) => !q.includes(x)) : todo;
  }

  // ropa que lleva puesta ahora: la que eligió la dueña, disfraces de temporada y cosas del clima
  ropaCompleta() {
    if (this.sp.sprite) return [];   // un sprite 2D ya trae su ropa dibujada
    const w = this.world, out = [];
    const noche = (w.horaNoche && this.state === 'sleep') || w.piyama;
    const acc = this.cfg.accesorio, premio = this.cfg.premio;
    // gana lo que eligió la dueña: el disfraz de temporada solo si no le puso nada en la cabeza
    const cabezaLibre = !SOMBREROS.includes(acc) && !['moño', 'flor', 'corazon'].includes(acc) && premio !== 'corona';
    const disfraz = cabezaLibre && this.cfg.disfraz !== false ? w.disfraz : null;
    let sombrero = null;
    if (w.protector || noche) sombrero = 'gorroDormir';
    else if (SOMBREROS.includes(acc)) sombrero = acc;
    else if (disfraz) sombrero = disfraz;
    if (acc && acc !== 'ninguno' && !SOMBREROS.includes(acc)) out.push(acc);
    for (const k of [this.cfg.cuerpo, this.cfg.pies]) if (k && k !== 'ninguno' && !out.includes(k)) out.push(k);
    // premios por nivel: la corona solo si no trae otro sombrero; capita, alitas y aureola siempre
    if (premio === 'corona' && !sombrero) sombrero = 'corona';
    else if (premio && premio !== 'ninguno' && premio !== 'corona') out.push(premio);
    if (sombrero && !['flor', 'corazon'].includes(sombrero)) out.push(sombrero);
    if (['flor', 'corazon'].includes(disfraz) && !w.protector) out.push(disfraz);
    const cl = w.clima;
    if (cl && w.ajustes?.clima?.atuendos !== false) {
      // atuendo por temperatura (la sensación térmica si la hay), con lo que pida el cielo
      const t = cl.sens ?? cl.temp, c = cl.tipo, despierto = this.state !== 'sleep';
      const sol = cl.dia && (cl.code === 0 || cl.code === 1 || cl.code === 2);
      const llueve = c === 'lluvia', nieva = c === 'nieve';
      let bufanda = null, gorro = null;
      if (nieva || t <= 3) { bufanda = 'bufandaGruesa'; gorro = 'gorroLana'; }
      else if (t <= 9) { bufanda = 'bufanda'; gorro = 'gorroLana'; }
      else if (t <= 14) bufanda = 'bufanda';
      else if (t <= 18) bufanda = 'bufandaFina';
      if (llueve && !gorro && t <= 14 && cl.viento >= 20) gorro = 'gorroLluvia';   // lluvia fría y con viento
      else if (llueve && !gorro && t <= 12) gorro = 'gorroLluvia';
      if (llueve && !gorro && w.general?.vidaSocial !== false) gorro = 'gorroLluvia';   // 4.21: con lluvia siempre el impermeable
      if (bufanda && !out.includes('bufanda')) out.push(bufanda);
      if (gorro && !sombrero && despierto) out.push(gorro);
      if (llueve && despierto && !this.air) out.push('paraguas');
      if (sol && t >= 24 && !out.includes('lentes') && despierto) out.push(this.accSol(w, sombrero));
      if (sol && cl.code !== 2 && t >= 31 && !sombrero && !out.some((x) => SOMBREROS.includes(x)) && despierto) out.push('sombreroPaja');
      return out;
    }
    const c = cl?.tipo;
    if (c === 'lluvia' && this.state !== 'sleep' && !this.air) out.push('paraguas');
    if ((c === 'calor' || c === 'sol') && cl.dia && !out.includes('lentes') && this.state !== 'sleep') out.push(this.accSol(w, sombrero));
    if ((c === 'frio' || c === 'nieve') && !out.includes('bufanda')) out.push('bufanda');
    return out;
  }

  // contra el sol: gorra, visera o sombrilla según el compa (clima.sinLentes apagado = lentes de sol de siempre)
  accSol(w, sombrero) {
    if (w.ajustes?.clima?.sinLentes === false) return 'lentesSol';
    let h = 0; for (const ch of String(this.kind)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const o = ['gorra', 'visera', 'sombrilla'][h % 3];
    if (o !== 'sombrilla' && sombrero) return this.air ? 'lentesSol' : 'sombrilla';   // ya trae sombrero
    return o === 'sombrilla' && this.air ? 'gorra' : o;
  }

  // caminar hasta x y luego hacer algo (puede salir de la pantalla para irse a otra compu)
  goTo(x, onArrive = null, hurry = 1) {
    this.endMode();
    this.setState('walk');
    this.targetX = x; this.hurry = hurry;
    this.onArrive = onArrive;
  }

  // ¿ese punto está en la parte que queda detrás de una ventana? (no se puede tocar)
  tapado(px, py) { const r = this.recorte; return !!r && (r.lado === 'izq' ? px >= r.v : r.lado === 'der' ? px <= r.v : py >= r.v); }

  contains(px, py) {
    return Math.abs(px - this.x) < this.w * 0.52 && py < this.y + 6 && py > this.y - this.h * 1.12 && !this.tapado(px, py);
  }

  say(text, dur = 2.2, forzar = false) {
    if (!text || (this.world.dnd && !forzar)) return;
    this.bubble = { text, t: dur };
    this.world.sonar?.habla?.(this, text);   // balbuceo (apagable en Ajustes)
  }
  kick(a) { this.squashV += a * 9; this.bellyV += a * 14; }
  face(nx) { if (Math.abs(nx - this.x) > 2) this.dir = nx > this.x ? 1 : -1; }

  setState(s, timer = 0) {
    this.state = s; this.timer = timer;
    if (s !== 'walk') { this.targetX = null; this.onArrive = null; }
  }

  free() { return (this.state === 'idle' || (this.state === 'walk' && !this.onArrive)) && !this.mode && !this.air && !this.oculto && !this.ocupada; }

  // ---------- acciones que vienen del ratón o de otras mascotas ----------
  poke() {
    if (this.state === 'sleep') { this.wake(); return; }
    if (this.ocupada) { this.world.sonar?.('pop', this); this.kick(0.3); return; }
    this.endMode();
    const perdon = this.world.carino?.(this); this.world.ganar?.(this, 1, 'toque');
    this.jump(rand(620, 760), true);
    this.world.burst('heart', this.x, this.top, 4);
    this.world.sonar?.(this.sp.ladra || 'boing', this);
    if (perdon) return;   // ya dijo que se le pasaron los celos
    if (Math.random() < 0.25) this.say(`¡soy ${this.nombre}!`, 1.6);
    else if (this.hambre > 0.7) this.say(pick(['tengo hambre... 🍪', '¿me das una galleta?']), 1.8);
  }

  jump(power, happy) {
    this.sobre = null;
    this.air = true; this.vy = -power; this.vx = 0;
    this.setState(happy ? 'happy' : 'fall');
    this.expr = happy ? 'happy' : 'normal';
    if (happy && this.sp.is3d) this.spin = Math.PI * 2;
    this.kick(-0.25);
  }

  sleep(text) {
    this.endMode();
    this.air = false; this.vx = 0;
    this.setState('sleep'); this.expr = 'closed';
    this.say(text || pick(FRASES.dormir), 1.6);
  }

  wake(text) {
    this.setState('idle', rand(1, 2)); this.expr = 'normal';
    this.energy = Math.max(this.energy, 0.5);
    this.say(text || pick(FRASES.despertar));
    this.kick(0.3);
  }

  startDrag() {
    this.endMode();
    this.sobre = null;
    this.world.sonar?.('wii', this);
    this.dragged = true; this.air = false;
    this.setState('drag'); this.expr = 'squeeze';
    this.say(pick(FRASES.arrastre), 1.5);
  }

  release(vx, vy) {
    this.dragged = false; this.air = true;
    this.vx = clamp(vx, -1800, 1800); this.vy = clamp(vy, -1800, 1800);
    this.setState('fall'); this.expr = 'worried';
  }

  petBy(amount) {
    this.petting += amount;
    this.mimoAcum = Math.min(1200, this.mimoAcum + amount);
    if (this.petting > 700) {
      this.petting = 0;
      this.world.carino?.(this); this.world.ganar?.(this, 2, 'caricia'); this.world.desk?.eco?.('acariciar').then((r) => { for (const t of r?.textos || []) this.world.decir?.(t); });
      this.world.burst('heart', this.x + rand(-20, 20), this.top, 3);
      if (this.state !== 'sleep') { this.expr = 'happy'; this.exprT = 1.4; this.say(this.sp.caricia, 1.6); }
      this.kick(0.15);
    }
  }

  endMode() {
    const p = this.partner;
    this.partner = null; this.mode = null;
    if (p && p.partner === this) { p.partner = null; p.mode = null; if (p.state === 'chat' || p.state === 'approach') p.setState('idle', 1); }
  }

  // ---------- ciclo ----------
  update(dt) {
    const world = this.world;
    this.t += dt;
    this.prevY = this.y;

    // muelles
    this.squashV += (-170 * this.squash - 8 * this.squashV) * dt;
    this.squash = clamp(this.squash + this.squashV * dt, -0.35, 0.4);
    this.bellyV += (-110 * this.belly - 5 * this.bellyV) * dt;
    this.belly += this.bellyV * dt;

    // parpadeo
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) { this.blink = 0.14; this.nextBlink = rand(2, 5); }
    this.blink = Math.max(0, this.blink - dt);

    if (this.bubble) { this.bubble.t -= dt; if (this.bubble.t <= 0) this.bubble = null; }
    if (this.pendingSay) { this.pendingSay.delay -= dt; if (this.pendingSay.delay <= 0) { this.say(this.pendingSay.text); this.pendingSay = null; } }
    if (this.exprT > 0) { this.exprT -= dt; if (this.exprT <= 0 && this.state !== 'sleep') this.expr = 'normal'; }
    this.cooldown -= dt;
    this.mimoAcum = Math.max(0, this.mimoAcum - 150 * dt);
    if (this.spin > 0) this.spin = Math.max(0, this.spin - dt * 11);
    this.energy = clamp(this.energy + (this.state === 'sleep' ? (this.enCama ? 0.1 : 0.06) : -0.0035 * this.pers.cansancio) * dt, 0, 1);
    if (this.world.general?.necesidades !== false && !this.visitante) this.hambre = clamp(this.hambre + dt / (6 * 3600), 0, 1);

    if (this.oculto) return;
    if (this.sobre && !this.air && !this.dragged) this.sobreVentana();
    if (this.air) this.physics(dt);
    else if (!this.dragged) this.think(dt);
  }

  // ---------- ventanas como plataformas (3.4.0) ----------
  // Si la ventana se movió, la mascota se va con ella; si se acabó el borde, se cae.
  sobreVentana() {
    const v = this.sobre;
    if (this.x < v.x + 6 || this.x > v.x + v.w - 6) {
      this.sobre = null; this.air = true; this.vy = 0; this.vx = this.dir * 60;
      this.setState('fall'); this.expr = 'worried'; this.say('¡aaah! 😱', 1.2);
      return;
    }
    this.y = v.y + (this.hundido || 0);
  }
  // ¿hay un borde de ventana justo debajo mientras cae? (solo si venía desde arriba)
  plataformaBajo() {
    const ps = this.world.plataformas;
    if (!ps?.length || this.vy <= 0 || this.visitante) return null;
    let mejor = null;
    for (const r of ps) {
      if (this.prevY > r.y + 6 || this.y < r.y) continue;
      if (this.x < r.x + 14 || this.x > r.x + r.w - 14) continue;
      if (!mejor || r.y < mejor.y) mejor = r;
    }
    return mejor;
  }

  physics(dt) {
    const world = this.world;
    this.vy += GRAVITY * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    const half = this.w / 2;
    if (this.x < half) { this.x = half; this.vx = Math.abs(this.vx) * 0.6; this.kick(0.2); }
    if (this.x > world.W - half) { this.x = world.W - half; this.vx = -Math.abs(this.vx) * 0.6; this.kick(0.2); }
    if (this.y < this.h * -2) { this.y = this.h * -2; this.vy = Math.max(this.vy, 0); }
    if (Math.abs(this.vx) > 30) this.dir = this.vx > 0 ? 1 : -1;
    if (this.vy > 600 && this.state !== 'happy') this.expr = 'worried';

    const pl = this.plataformaBajo();
    const piso = pl ? pl.y : world.ground;
    if (this.y >= piso) {
      this.y = piso;
      const impact = this.vy;
      if (impact > 650) {
        this.vy = -impact * 0.33; this.vx *= 0.6;
        this.kick(Math.min(0.45, impact / 2600));
        if (impact > 1500) this.world.burst('star', this.x, this.y - this.h * 0.4, 3);
        return;
      }
      this.air = false; this.vy = 0; this.vx = 0;
      this.sobre = pl || null;
      if (pl) this.world.habitantes?.aterrizo?.(this, pl);
      this.kick(Math.min(0.35, 0.12 + impact / 2600));
      if (this.state === 'fall' && this.dizzyNext) {
        this.dizzyNext = false;
        this.setState('dizzy', 1.6); this.expr = 'dizzy'; this.say(pick(FRASES.mareo), 1.6);
      } else {
        this.setState('land', 0.35);
        if (this.state !== 'happy') this.expr = 'normal';
      }
    }
  }

  think(dt) {
    const world = this.world;
    this.timer -= dt;
    switch (this.state) {
      case 'land':
        if (this.timer <= 0) { this.setState('idle', rand(0.5, 2)); this.expr = 'normal'; }
        break;
      case 'dizzy':
        if (Math.random() < dt * 3) world.burst('star', this.x + rand(-25, 25), this.top - 5, 1);
        if (this.timer <= 0) { this.setState('idle', 1); this.expr = 'normal'; }
        break;
      case 'idle':
        if (this.timer <= 0) this.decide();
        break;
      case 'walk': {
        const dx = this.targetX - this.x;
        this.face(this.targetX);
        const lento = this.hambre > 0.85 || this.world.bateriaBaja || this.world.calor ? 0.75 : 1;
        const v = this.sp.speed * this.pers.vel * lento * (this.hurry || 1);
        const step = v * dt;
        this.walkPhase += dt * v * 0.11;
        if (Math.abs(dx) <= step) {
          this.x = this.targetX; this.hurry = 0;
          const cb = this.onArrive; this.onArrive = null;
          if (cb) cb(this);
          else if (this.mode === 'nap') { this.mode = null; this.sleep('me uno a la siesta'); }
          else this.setState('idle', rand(1, 3));
        } else this.x += Math.sign(dx) * step;
        break;
      }
      case 'sleep':
        this.particleT -= dt;
        if (this.particleT <= 0) { this.particleT = 1.3; world.spawn('z', this.x + this.dir * this.w * 0.25, this.top + 4); }
        if (this.energy >= 1 && !this.world.dnd && !this.world.protector && !(this.siestaHasta > Date.now()) && Math.random() < dt * 0.05) { this.enCama = false; this.wake(); }
        break;
      case 'chat':
        if (this.partner) this.face(this.partner.x);
        if (this.timer <= 0) {
          if (this.mode === 'lead') world.burst('heart', (this.x + this.partner.x) / 2, Math.min(this.top, this.partner.top) - 10, 3);
          const p = this.partner; this.partner = null; this.mode = null;
          this.setState('idle', rand(1, 2)); this.cooldown = rand(15, 28);
          if (p) { p.partner = null; p.mode = null; p.setState('idle', rand(1, 2)); p.cooldown = rand(15, 28); }
        }
        break;
      case 'approach': {
        const p = this.partner;
        if (!p || this.timer <= 0) { this.endMode(); this.setState('idle', 1); break; }
        this.face(p.x);
        this.walkPhase += dt * 16;
        this.x += this.dir * 150 * dt;
        break;
      }
      case 'happy':
        if (this.timer <= 0) this.setState('idle', 1);
        break;
      case 'comer':
        this.walkPhase += dt * 4;
        if (Math.random() < dt * 2) world.burst('heart', this.x, this.top, 1);
        if (this.timer <= 0) {
          const cafe = this.carga === '☕';
          if (cafe) this.carga = null; else { this.hambre = 0; this.world.ganar?.(this, 5, 'comer'); }
          this.expr = 'happy'; this.exprT = 1.5;
          this.say(cafe ? pick(['¡qué rico desayuno! ☕', 'ya desperté ☀️', 'listo para el día ✨']) : pick(['¡ñam! qué rica 🍪', '¡gracias! ♥', 'panza llenita']), 2);
          this.setState('idle', 1.5);
        }
        break;
      case 'barrer':       // limpiando la compu: barre de un lado a otro y levanta polvito
        this.walkPhase += dt * 9;
        this.barrerT = (this.barrerT || 0) + dt;
        if (this.barrerT > 0.7) { this.barrerT = 0; this.dir *= -1; }
        this.x = Math.max(this.w / 2, Math.min(world.W - this.w / 2, this.x + this.dir * 40 * dt));
        if (Math.random() < dt * 9) world.burst('polvo', this.x + this.dir * this.w * 0.35, world.ground - 8, 1);
        if (this.timer <= 0 && !this.ocupada) this.setState('idle', 1);
        break;
      case 'trabajo':      // Pomodoro: tecleando en su compu chiquita
        this.walkPhase += dt * 14;
        this.expr = 'normal';
        break;
      case 'espera':       // quieta un ratito (en un juego, esperando turno...)
        if (this.timer <= 0 && !this.ocupada) this.setState('idle', 1);
        break;
      case 'dance': {
        const m = world.media;
        if (!m?.activo || m.tipo !== 'musica') { this.setState('idle', 1); break; }
        // cambia de lado cada dos tiempos y, si la música es movida, brinca de vez en cuando
        const beat = Math.floor(world.beat);
        if (beat !== this.lastBeat) {
          this.lastBeat = beat;
          if (beat % 2 === 0) this.dir *= -1;
          if (m.estilo === 'fuerte' && Math.random() < 0.12) { this.jump(rand(380, 480), true); this.setState('happy'); }
          if (Math.random() < (m.estilo === 'lento' ? 0.12 : 0.22)) world.spawn('note', this.x + rand(-30, 30), this.top);
        }
        if (Math.random() < dt * 0.06) this.say(pick(COMENTARIOS_MUSICA[m.estilo] || COMENTARIOS_MUSICA.normal), 1.8);
        this.expr = m.estilo === 'lento' ? 'closed' : 'happy';
        if (this.timer <= 0) this.setState('idle', rand(1, 2));
        break;
      }
      case 'watch': {
        const m = world.media;
        if (!m?.activo || m.tipo !== 'video') { this.setState('idle', 1); this.expr = 'normal'; break; }
        this.expr = m.estilo === 'miedo' ? 'worried' : 'normal';
        if (Math.random() < dt * 0.07) {
          const l = COMENTARIOS_VIDEO[m.estilo] || COMENTARIOS_VIDEO.cine;
          this.say(pick(l), 1.8);
          if (m.estilo === 'cine' && Math.random() < 0.4) { this.expr = 'happy'; this.exprT = 1; }
        }
        if (this.timer <= 0) this.setState('idle', rand(1, 2));
        break;
      }
    }
  }

  decide() {
    const w = this.world;
    // con "no molestar" se van a dormir a su rincón, calladitas
    if (w.dnd) {
      const [a, b] = this.limites();
      const rincon = clamp(b - (w.pets.indexOf(this) % 4) * (this.w * 0.8), a, b);
      if (Math.abs(this.x - rincon) > 10) this.goTo(rincon, (p) => p.sleep(), 1.2);
      else this.sleep();
      return;
    }
    const media = w.media;
    if (media?.activo && Math.random() < 0.75) {
      if (media.tipo === 'musica') this.setState('dance', rand(6, 12));
      else this.setState('watch', rand(8, 16));
      return;
    }
    // necesidades suavecitas: comer si hay comedero, dormir en la camita
    if (w.quiereAlgo?.(this)) return;
    const r = Math.random(), P = this.pers;
    if (this.energy < 0.25 && r < 0.5) { this.sleep(); return; }
    const [a, b] = this.limites();
    if (r < 0.55) {
      this.setState('walk'); this.targetX = clamp(this.x + rand(-450, 450), a, b);
    } else if (r < 0.68) {
      this.dir *= -1; this.setState('idle', rand(1, 2.5));
    } else if (r < 0.68 + 0.12 * P.charla) {
      this.say(pick(this.sp.frases)); this.setState('idle', rand(2, 3.5));
    } else if (Math.random() < 0.3 * P.salto) {
      this.jump(rand(420, 520), true); this.say('¡hop!', 1); w.sonar?.('boing', this);
    } else {
      this.setState('idle', rand(1.5, 4));
    }
    // si quedó fuera de su zona (cambió de zona), regresa
    if (this.state === 'idle' && (this.x < a - 5 || this.x > b + 5)) { this.setState('walk'); this.targetX = clamp(this.x, a, b); }
  }

  // ---------- dibujo 2D (las especies is3d se pintan en capi3d.js) ----------
  pose() {
    // Devuelve escala y balanceo comunes al 2D y al 3D.
    let sx = 1 + this.squash, sy = 1 - this.squash, rot = 0, lift = 0;
    const t = this.t;
    if (this.sentado && !this.air && this.state === 'idle') {
      sy += -0.1 + Math.sin(t * 1.6) * 0.012; sx += 0.04; rot = Math.sin(t * 0.9) * 0.035;   // sentadito, meciéndose
    } else if (this.state === 'walk' || this.state === 'approach' || this.state === 'carrera') {
      sy += Math.abs(Math.sin(this.walkPhase)) * 0.05; sx -= Math.abs(Math.sin(this.walkPhase)) * 0.03;
      rot = Math.sin(this.walkPhase) * 0.09;            // contoneo
      lift = Math.abs(Math.sin(this.walkPhase)) * 4;
    } else if (this.state === 'dance') {
      const m = this.world.media || {};
      const b = this.world.beat || 0, ph = b % 1;
      if (m.estilo === 'lento') {
        rot = Math.sin(b * Math.PI) * 0.1; const s = Math.sin(b * Math.PI * 2) * 0.025; sy += s; sx -= s;
      } else {
        const k = Math.pow(1 - ph, 3) * (m.estilo === 'fuerte' ? 0.13 : 0.08);
        sx += k; sy -= k;
        lift = Math.sin(ph * Math.PI) * (m.estilo === 'fuerte' ? 10 : 6);
        rot = Math.sin(b * Math.PI) * (m.estilo === 'fuerte' ? 0.18 : 0.11);
      }
    } else if (this.state === 'comer') {
      const b = Math.abs(Math.sin(this.walkPhase)) * 0.06;
      sy -= b; sx += b * 0.6; rot = 0.05;
    } else if (this.state === 'barrer') {
      rot = Math.sin(this.walkPhase) * 0.1;
      sy -= Math.abs(Math.sin(this.walkPhase)) * 0.03;
    } else if (this.state === 'trabajo') {
      const b = Math.abs(Math.sin(this.walkPhase)) * 0.015;
      sy += -0.04 + b;
    } else if (this.state === 'watch') {
      const b = Math.sin(t * 2) * 0.012;
      sy += -0.05 + b; sx += 0.03;
    } else if (this.state === 'sleep') {
      const b = Math.sin(t * 1.4) * 0.035;
      sx += 0.07 - b * 0.5; sy += -0.1 + b;
    } else if (this.state === 'drag') {
      rot = Math.sin(t * 6) * 0.12;
      sy += 0.08; sx -= 0.05;
    } else if (this.state === 'dizzy') {
      rot = Math.sin(t * 9) * 0.14;
    } else if (!this.air) {
      const b = Math.sin(t * 2.3) * 0.014;
      sy += b; sx -= b * 0.5;
    }
    return { sx, sy, rot, lift };
  }

  draw2D(ctx) {
    const sp = this.sp, w = this.w, h = this.h, t = this.t;
    const { sx, sy, rot, lift } = this.pose();
    const foot = 7;
    ctx.save();
    ctx.translate(this.x, this.y - lift);
    ctx.rotate(rot);
    ctx.scale(this.dir * sx, sy);
    ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = sp.dark;

    const walking = this.state === 'walk' || this.state === 'approach' || this.state === 'carrera';
    const dangling = this.state === 'drag';
    const fx = w * 0.12;                         // la cara mira hacia delante
    const top = -h - foot;

    // cola
    if (sp.tail === 'cat') {
      const wag = Math.sin(t * (this.state === 'sleep' ? 1 : 3)) * 0.35;
      ctx.save(); ctx.translate(-w * 0.42, -h * 0.25 - foot); ctx.rotate(-0.6 + wag);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-w * 0.3, -h * 0.05, -w * 0.25, -h * 0.45);
      ctx.lineWidth = 15; ctx.strokeStyle = sp.dark; ctx.stroke();
      ctx.lineWidth = 10; ctx.strokeStyle = sp.body; ctx.stroke(); ctx.restore();
    } else if (sp.tail === 'nub') {
      circle(ctx, -w * 0.5, -h * 0.25 - foot, w * 0.08, sp.body, sp.dark);
    } else if (sp.tail === 'paddle') {
      ellipse(ctx, -w * 0.5, -foot - 6, w * 0.22, 9, Math.sin(t * 3) * 0.15, '#4B4A50', '#2E2D33');
    } else if (sp.tail === 'curl') {
      ctx.save(); ctx.translate(-w * 0.5, -h * 0.38 - foot); ctx.rotate(Math.sin(t * 4) * 0.2);
      ctx.beginPath(); for (let a = 0; a < Math.PI * 3.2; a += 0.2) { const r = 3 + a * 2.2; ctx.lineTo(-r * Math.cos(a) * 0.9 - 6, -r * Math.sin(a)); }
      ctx.lineWidth = 4; ctx.strokeStyle = sp.dark; ctx.stroke(); ctx.restore();
    }

    // patitas
    for (const s of [-1, 1]) {
      let fy = -foot / 2, fxp = s * w * 0.2;
      if (walking) fy -= Math.max(0, Math.sin(this.walkPhase + (s > 0 ? 0 : Math.PI))) * 7;
      if (dangling) { fy += 10; fxp += Math.sin(t * 8 + s) * 4; }
      ellipse(ctx, fxp, fy, w * 0.13, 8, 0, sp.body, sp.dark);
    }

    // orejas (detrás del cuerpo)
    const ex = fx * 0.4;
    if (sp.ears === 'cat') {
      for (const s of [-1, 1]) {
        const bx = ex + s * w * 0.24;
        poly(ctx, [[bx - w * 0.13, top + h * 0.2], [bx + s * w * 0.04, top - h * 0.12], [bx + w * 0.13, top + h * 0.2]], sp.body, sp.dark);
        poly(ctx, [[bx - w * 0.06, top + h * 0.17], [bx + s * w * 0.03, top - h * 0.02], [bx + w * 0.06, top + h * 0.17]], sp.inner, null);
      }
    } else if (sp.ears === 'round') {
      for (const s of [-1, 1]) {
        circle(ctx, ex + s * w * 0.28, top + h * 0.1, w * 0.12, sp.body, sp.dark);
        circle(ctx, ex + s * w * 0.28, top + h * 0.12, w * 0.06, sp.inner, null);
      }
    } else if (sp.ears === 'pig') {
      for (const s of [-1, 1]) {
        const bx = ex + s * w * 0.25;
        poly(ctx, [[bx - w * 0.11, top + h * 0.18], [bx + s * w * 0.14, top - h * 0.02], [bx + w * 0.11, top + h * 0.16]], sp.inner, sp.dark);
      }
    }

    // cuerpo: forma de pera, con la parte más ancha abajo (¡panza!)
    ctx.save(); ctx.translate(0, -foot);
    blob(ctx, w, h); ctx.fillStyle = sp.body; ctx.fill(); ctx.stroke();
    // panza que rebota
    ctx.save(); ctx.translate(w * 0.07, -h * 0.3 + this.belly * 9); ctx.scale(1, 1 + this.belly * 0.12);
    ellipse(ctx, 0, 0, w * 0.31, h * 0.25, 0, sp.belly, null); ctx.restore();
    ctx.restore();

    // bracitos
    const armUp = dangling || this.state === 'happy' || this.expr === 'happy';
    for (const s of [-1, 1]) {
      const ax = fx * 0.5 + s * w * 0.4, ay = -h * 0.42 - foot;
      const a = armUp ? s * -0.9 + Math.sin(t * 10) * 0.2 : s * 0.5;
      ellipse(ctx, ax, ay, w * 0.08, h * 0.12, a, sp.body, sp.dark);
    }

    // ranita: ojos saltones arriba
    let eyeY = -h * 0.66 - foot;
    if (sp.ears === 'frog') {
      for (const s of [-1, 1]) circle(ctx, fx + s * w * 0.18, top + h * 0.08, w * 0.14, sp.body, sp.dark);
      eyeY = top + h * 0.08;
    }

    // cara
    const eyeDx = w * 0.17, er = w * 0.05;
    const expr = this.blink > 0 && this.expr === 'normal' ? 'closed' : this.expr;
    ctx.fillStyle = '#2B2024'; ctx.strokeStyle = '#2B2024'; ctx.lineWidth = 3;
    for (const s of [-1, 1]) {
      const x = fx + s * eyeDx, y = eyeY;
      if (expr === 'closed') { ctx.beginPath(); ctx.arc(x, y - 2, er, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
      else if (expr === 'happy') { ctx.beginPath(); ctx.arc(x, y + 3, er, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke(); }
      else if (expr === 'squeeze') { ctx.beginPath(); ctx.moveTo(x - s * er, y - er); ctx.lineTo(x + s * er, y); ctx.lineTo(x - s * er, y + er); ctx.stroke(); }
      else if (expr === 'dizzy') { ctx.beginPath(); ctx.moveTo(x - er, y - er); ctx.lineTo(x + er, y + er); ctx.moveTo(x + er, y - er); ctx.lineTo(x - er, y + er); ctx.stroke(); }
      else {
        const big = expr === 'worried' ? 1.25 : 1;
        ellipse(ctx, x, y, er * big, er * 1.25 * big, 0, '#2B2024', null);
        circle(ctx, x + er * 0.35, y - er * 0.45, er * 0.38, '#FFFFFF', null);
      }
    }
    // mejillas
    ctx.globalAlpha = 0.55;
    for (const s of [-1, 1]) ellipse(ctx, fx + s * w * 0.28, eyeY + h * 0.13, w * 0.07, h * 0.04, 0, '#F27C8C', null);
    ctx.globalAlpha = 1;

    // hocico / boca
    const my = eyeY + h * 0.14;
    if (sp.snout) {
      ellipse(ctx, fx, my - h * 0.02, w * 0.11, h * 0.07, 0, sp.inner, sp.dark);
      ellipse(ctx, fx - w * 0.035, my - h * 0.02, 2.5, 4, 0, sp.dark, null);
      ellipse(ctx, fx + w * 0.035, my - h * 0.02, 2.5, 4, 0, sp.dark, null);
    } else {
      ctx.strokeStyle = '#2B2024'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      if (expr === 'worried' || expr === 'squeeze' || expr === 'dizzy') {
        ellipse(ctx, fx, my + 2, 5, 6, 0, '#7A2E3A', '#2B2024');
      } else if (sp.mouth === 'cat') {
        ctx.arc(fx - 5, my, 5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.moveTo(fx + 10, my); ctx.arc(fx + 5, my, 5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
      } else if (sp.mouth === 'wide') {
        ctx.arc(fx, my - 10, 20, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
      } else {
        ctx.arc(fx, my - 3, 7, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
      }
    }
    ctx.restore();
  }
}

// ---------- utilidades de dibujo ----------
function blob(ctx, w, h) {
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.bezierCurveTo(w * 0.36, -h, w * 0.5, -h * 0.64, w * 0.5, -h * 0.3);
  ctx.bezierCurveTo(w * 0.5, -h * 0.05, w * 0.3, 0, 0, 0);
  ctx.bezierCurveTo(-w * 0.3, 0, -w * 0.5, -h * 0.05, -w * 0.5, -h * 0.3);
  ctx.bezierCurveTo(-w * 0.5, -h * 0.64, -w * 0.36, -h, 0, -h);
  ctx.closePath();
}
function ellipse(ctx, x, y, rx, ry, rot, fill, stroke) {
  ctx.beginPath(); ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
}
function circle(ctx, x, y, r, fill, stroke) { ellipse(ctx, x, y, r, r, 0, fill, stroke); }
function poly(ctx, pts, fill, stroke) {
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
}
