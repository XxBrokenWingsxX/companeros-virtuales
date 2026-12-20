let ultimoErrorRed = '';
const causaError = (e) => String(e.code || e.message).replace(/\d+(\.\d+){3}(:\d+)?/g, '#');   // 'ECONNREFUSED' igual para todas las IP
// Red de casa: las compus con Compañeros virtuales se encuentran solas (mDNS) y hablan
// por WebSocket en el puerto 47821, solo dentro de la red local.
//
// Seguridad:
// - Cada compu tiene su par de llaves X25519 (identidad.json).
// - Emparejar es una sola vez: las dos pantallas muestran el mismo número de 6 cifras y
//   cada persona confirma que coincide (comparación de números, con compromiso previo para
//   que nadie en medio pueda fabricar un número igual).
// - Después, cada conexión deriva llaves nuevas (ECDH + HKDF con números al azar de los dos
//   lados) y todo viaja cifrado con AES-256-GCM. Quien no esté emparejado no puede hablar.
// - Los archivos solo se guardan si la persona los acepta, en Descargas/Compañeros.
const { EventEmitter } = require('events');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { WebSocketServer, WebSocket } = require('ws');
const { log } = require('./registro');
const { crearCola } = require('./cola-salida');

const PUERTO = Number(process.env.COMPANEROS_PUERTO || 47821);
const TROZO = 256 * 1024;
const b64 = (b) => Buffer.from(b).toString('base64');
const unb64 = (s) => Buffer.from(s, 'base64');
const FID = /^[0-9a-f]{16}$/;   // ids de archivo: solo 16 hex (nada de rutas raras)
const texto = (v, n) => String(v ?? '').slice(0, n);
const sha = (...partes) => { const h = crypto.createHash('sha256'); for (const p of partes) h.update(p); return h.digest(); };

// IPv4 de las redes REALES de esta compu (Wi-Fi/Ethernet de casa): sin adaptadores virtuales (WSL, Hyper-V, VirtualBox, VMware, Docker, VPN)
const VIRTUAL = /vEthernet|WSL|Hyper-V|Virtual|VMware|VBox|Docker|Tailscale|ZeroTier|Loopback|Bluetooth|TAP|TUN|VPN|Npcap/i;
const privada = (ip) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
function interfacesReales(redes = os.networkInterfaces()) {
  const r = [];
  for (const [nombre, lista] of Object.entries(redes)) {
    if (VIRTUAL.test(nombre)) continue;
    for (const d of lista || []) if (d.family === 'IPv4' && !d.internal && privada(d.address) && !d.address.startsWith('169.254.')) r.push(d.address);
  }
  return r;
}

function cargarIdentidad(archivo) {
  try {
    const d = JSON.parse(fs.readFileSync(archivo, 'utf8'));
    if (d.id && d.pub && d.priv) return d;
  } catch {}
  const { publicKey, privateKey } = crypto.generateKeyPairSync('x25519');
  const d = {
    id: crypto.randomUUID(),
    pub: b64(publicKey.export({ type: 'spki', format: 'der' })),
    priv: b64(privateKey.export({ type: 'pkcs8', format: 'der' })),
  };
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, JSON.stringify(d));
  return d;
}

// ---------- una conexión con otra compu ----------
class Conexion {
  constructor(red, ws, entrante) {
    this.red = red; this.ws = ws; this.entrante = entrante;
    this.peer = null;          // { id, nombre, pub }
    this.llaves = null;        // { tx, rx }
    this.ctx = 0; this.crx = 0;
    this.emp = null;           // estado de emparejamiento
    ws.on('message', (data, binario) => { try { this.recibir(data, binario); } catch (e) { log('red: mensaje raro', e); this.cerrar(); } });
    ws.on('close', () => { clearTimeout(this.plazo); red.desconectado(this); });
    // quien no termina de saludarse (o de emparejarse) en un rato, se va
    this.plazo = setTimeout(() => { if (!this.autenticado) { log('red: se tardó en saludar, cierro'); this.cerrar(); } }, 15000);
    ws.on('error', (e) => { const causa = causaError(e); if (causa !== ultimoErrorRed) { ultimoErrorRed = causa; log('red: error de conexión', e.message, '(se anota una sola vez hasta que cambie)'); } });
  }

  get lista() { return !!this.llaves; }
  cerrar() { try { this.ws.close(); } catch {} }
  plano(obj) { if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(obj)); }

  derivar(nonceC, nonceS) {
    const yo = crypto.createPrivateKey({ key: unb64(this.red.identidad.priv), format: 'der', type: 'pkcs8' });
    const el = crypto.createPublicKey({ key: unb64(this.peer.pub), format: 'der', type: 'spki' });
    const secreto = crypto.diffieHellman({ privateKey: yo, publicKey: el });
    const sal = Buffer.concat([nonceC, nonceS]);
    const c2s = Buffer.from(crypto.hkdfSync('sha256', secreto, sal, 'companeros c2s', 32));
    const s2c = Buffer.from(crypto.hkdfSync('sha256', secreto, sal, 'companeros s2c', 32));
    this.llaves = this.entrante ? { tx: s2c, rx: c2s } : { tx: c2s, rx: s2c };
    this.ctx = 0; this.crx = 0;
  }

  // tipo 0 = JSON, tipo 1 = pedazo de archivo
  cifrado(tipo, cuerpo) {
    if (!this.llaves || this.ws.readyState !== WebSocket.OPEN) return false;
    const iv = Buffer.alloc(12); iv.writeUInt32BE(this.ctx++, 8);
    const c = crypto.createCipheriv('aes-256-gcm', this.llaves.tx, iv);
    const datos = Buffer.concat([c.update(Buffer.concat([Buffer.from([tipo]), cuerpo])), c.final()]);
    this.ws.send(Buffer.concat([iv, c.getAuthTag(), datos]));
    return true;
  }
  enviar(obj) { return this.cifrado(0, Buffer.from(JSON.stringify(obj))); }

  descifrar(buf) {
    const iv = buf.subarray(0, 12), tag = buf.subarray(12, 28), datos = buf.subarray(28);
    if (iv.readUInt32BE(8) !== this.crx++) throw new Error('orden de mensajes incorrecto');
    const d = crypto.createDecipheriv('aes-256-gcm', this.llaves.rx, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(datos), d.final()]);
  }

  recibir(data, binario) {
    if (binario) {
      if (!this.llaves) throw new Error('binario sin llaves');
      const p = this.descifrar(Buffer.from(data));
      if (p[0] === 0) {
        const m = JSON.parse(p.subarray(1).toString());
        if (!this.autenticado) {
          if (m.t !== 'listo') throw new Error('esperaba listo');
          this.autenticado = true; clearTimeout(this.plazo);
          if (this.entrante) this.enviar({ t: 'listo' });
          this.red.conectado(this);
          return;
        }
        this.red.alRecibir(this, m);
      } else {
        const largo = p.readUInt32BE(1);
        const cab = JSON.parse(p.subarray(5, 5 + largo).toString());
        this.red.alTrozo(this, cab, p.subarray(5 + largo));
      }
      return;
    }
    if (this.llaves) return;   // ya cifrado: no aceptamos nada en claro
    const m = JSON.parse(data.toString());
    const red = this.red, yo = red.identidad;
    switch (m.t) {
      // --- saludo entre compus ya emparejadas ---
      case 'hola': {
        const conocido = red.emparejados().find((e) => e.id === m.id);
        if (!conocido) { this.plano({ t: 'desconocido' }); if (this.entrante) setTimeout(() => this.cerrar(), 500); else red.emit('aviso', 'Esa compu ya no te reconoce. Vuelvan a emparejarse.'); return; }
        this.peer = { id: String(m.id), nombre: texto(m.nombre, 60), pub: conocido.pub };
        if (this.entrante) {
          this.nonceC = unb64(m.nonce); this.nonceS = crypto.randomBytes(16);
          this.plano({ t: 'hola', id: yo.id, nombre: red.nombre(), nonce: b64(this.nonceS) });
          this.derivar(this.nonceC, this.nonceS);
        } else {
          this.derivar(this.nonceC, unb64(m.nonce));
          this.enviar({ t: 'listo' });
        }
        break;
      }
      case 'ocupada':
        red.emit('aviso', 'Esa compu está emparejándose con otra ahorita. Prueben en un minuto.');
        this.cerrar();
        break;
      case 'desconocido':
        red.emit('aviso', 'Esa compu todavía no está emparejada con esta.');
        this.cerrar();
        break;
      // --- emparejar por primera vez ---
      case 'emparejar': {
        if (this.entrante) {
          // solo un emparejamiento a la vez, y no más de 5 intentos por minuto
          if (this.emp || !red.puedeEmparejar(this)) { this.plano({ t: 'ocupada' }); setTimeout(() => this.cerrar(), 300); return; }
          clearTimeout(this.plazo); this.plazo = setTimeout(() => { if (!this.autenticado) this.cerrar(); }, 120000);   // tiempo para comparar el código
          // la otra compu manda solo el compromiso; nosotros mandamos nuestra llave
          this.emp = { compromiso: m.compromiso, nB: crypto.randomBytes(16), peer: { id: String(m.id), nombre: texto(m.nombre, 60) } };
          this.plano({ t: 'emparejar', id: yo.id, nombre: red.nombre(), pub: yo.pub, n: b64(this.emp.nB) });
        } else {
          if (!this.emp?.nA || this.emp.peer) return;
          clearTimeout(this.plazo); this.plazo = setTimeout(() => { if (!this.autenticado) this.cerrar(); }, 120000);
          this.emp.peer = { id: String(m.id), nombre: texto(m.nombre, 60), pub: String(m.pub) }; this.emp.nB = unb64(m.n);
          this.plano({ t: 'revela', pub: yo.pub, n: b64(this.emp.nA) });
          this.emp.codigo = codigoSAS(unb64(yo.pub), unb64(m.pub), this.emp.nA, this.emp.nB);
          red.pedirConfirmacion(this);
        }
        break;
      }
      case 'revela': {
        if (!this.emp || !this.entrante || this.emp.peer.pub) return;
        const nA = unb64(m.n), pubA = unb64(m.pub);
        if (b64(sha(pubA, nA)) !== this.emp.compromiso) { log('red: compromiso no coincide'); this.cerrar(); return; }
        this.emp.peer.pub = m.pub;
        this.emp.codigo = codigoSAS(pubA, unb64(yo.pub), nA, this.emp.nB);
        red.pedirConfirmacion(this);
        break;
      }
      case 'confirmo':
        if (!this.emp) return;
        this.emp.suyo = !!m.ok;
        red.revisarEmparejamiento(this);
        break;
    }
  }
}

// número de 6 cifras que las dos personas comparan en sus pantallas
function codigoSAS(pubA, pubB, nA, nB) {
  const n = sha(pubA, pubB, nA, nB).readUInt32BE(0) % 1000000;
  const s = String(n).padStart(6, '0');
  return s.slice(0, 3) + ' ' + s.slice(3);
}

// ---------- la red completa ----------
class Red extends EventEmitter {
  constructor({ carpeta, ajustes, guardar, descargas, puerto }) {
    super();
    this.identidad = cargarIdentidad(path.join(carpeta, 'identidad.json'));
    this.ajustes = ajustes; this.guardar = guardar;
    this.descargas = descargas;
    this.equipos = new Map();     // id -> { id, nombre, hosts, puerto, visto }
    this.conexiones = new Map();  // id -> Conexion lista
    this.salientes = new Map();   // archivos que mandamos: fid -> { ruta, nombre, tam, para, mascota }
    this.entrantes = new Map();   // archivos que nos ofrecen: fid -> { nombre, tam, de, ruta, fd, recibido }
    this.pendientes = [];         // lo que llegó mientras había "no molestar"
    this.ocupado = false;
    this.cola = crearCola({ carpeta, log });   // 4.14: mensajes que aún no confirmaron recibido (la otra compu estaba suspendida)
    this.otrosOcupados = new Map();
    this.puerto = puerto || PUERTO;
  }

  nombre() { return this.ajustes().red.nombreEquipo || 'Compu'; }
  emparejados() { return this.ajustes().red.emparejados; }

  iniciar() {
    try {
      this.wss = new WebSocketServer({ port: this.puerto, maxPayload: 2 * TROZO });
      this.wss.on('connection', (ws, req) => {
        // no dejamos que alguien de la red abra cientos de conexiones sin saludar
        const sinSaludar = [...this.wss.clients].length - this.conexiones.size;
        if (sinSaludar > 8) { log('red: demasiadas conexiones sin saludar, cierro', req.socket.remoteAddress); ws.terminate(); return; }
        log('red: conexión entrante de', req.socket.remoteAddress);
        new Conexion(this, ws, true);
      });
      this.wss.on('error', (e) => log('red: servidor', e.message));
    } catch (e) { log('red: no pude abrir el puerto', e); }
    try {
      const { Bonjour } = require('bonjour-service');
      // 4.1.0: anunciarse por cada red real (Wi-Fi/Ethernet) y no solo por la primera que elija el sistema:
      // en PCs con WSL/VirtualBox/VPN el anuncio salía por el adaptador virtual y el celular nunca veía la compu.
      const ips = interfacesReales();
      this.bonjours = (ips.length ? ips : [null]).map((ip) => new Bonjour(ip ? { interface: ip } : undefined));
      this.bonjour = this.bonjours[0];
      this.anuncios = []; this.buscadores = [];
      for (const b of this.bonjours) {
        this.anuncios.push(b.publish({ name: `${this.nombre()} (${this.identidad.id.slice(0, 4)})`, type: 'companeros', port: this.puerto, txt: { id: this.identidad.id, nombre: this.nombre() } }));
        const f = b.find({ type: 'companeros' }, (x) => this.encontrado(x));
        f.on('down', (x) => { const id = x.txt?.id; if (id && this.equipos.has(id)) { this.equipos.get(id).visto = 0; this.avisarEquipos(); } });
        this.buscadores.push(f);
      }
      log('red: mDNS por', ips.length ? ips.join(', ') : 'la red por omisión');
      setInterval(() => { for (const f of this.buscadores) { try { f.update(); } catch {} } }, 30000);
    } catch (e) { log('red: mDNS no disponible', e); }
    // cada rato intentamos conectar con las emparejadas que estén cerca
    this.timer = setInterval(() => this.conectarEmparejados(), 15000);
    setTimeout(() => this.conectarEmparejados(), 3000);
  }

  // ¿hay archivos yendo o viniendo ahorita? (para no actualizar a la mitad)
  transfiriendo() {
    for (const s of this.salientes.values()) if (s.enviando) return true;
    for (const e of this.entrantes.values()) if (e.fd != null) return true;
    return false;
  }

  parar() {
    clearInterval(this.timer);
    try { for (const a of this.anuncios || []) a?.stop?.(); for (const b of this.bonjours || []) b.destroy(); } catch {}
    try { this.wss?.close(); } catch {}
    for (const c of this.conexiones.values()) c.cerrar();
  }

  encontrado(s) {
    const id = s.txt?.id;
    if (!id || id === this.identidad.id) return;
    const hosts = (s.addresses || []).filter((a) => /^\d+\.\d+\.\d+\.\d+$/.test(a));
    if (s.referer?.address) hosts.unshift(s.referer.address);
    this.fallosConexion?.delete(id);   // reapareció en la red: se vale intentar ya
    this.equipos.set(id, { id, nombre: s.txt?.nombre || s.name, hosts: [...new Set(hosts)], puerto: s.port, visto: Date.now() });
    this.avisarEquipos();
    if (this.emparejados().some((e) => e.id === id)) this.conectar(id);
  }

  // lista para el panel: emparejadas (conectadas o no) y las que están cerca sin emparejar
  lista() {
    const out = [];
    for (const e of this.emparejados()) {
      out.push({ id: e.id, nombre: this.conexiones.get(e.id)?.peer?.nombre || e.nombre, emparejado: true, conectado: this.conexiones.has(e.id), ocupado: !!this.otrosOcupados.get(e.id) });
    }
    for (const q of this.equipos.values()) {
      if (!q.visto || out.some((o) => o.id === q.id)) continue;
      out.push({ id: q.id, nombre: q.nombre, emparejado: false, conectado: false, ocupado: false });
    }
    return out;
  }
  avisarEquipos() { this.emit('equipos', this.lista()); }

  abrir(host, puerto) {
    const ws = new WebSocket(`ws://${host}:${puerto}`, { handshakeTimeout: 5000, maxPayload: 2 * TROZO });
    const c = new Conexion(this, ws, false);
    return new Promise((ok, mal) => { ws.once('open', () => ok(c)); ws.once('error', mal); });
  }

  async conectar(id) {
    if (this.conexiones.has(id) || this.intentando?.has(id)) return;
    const q = this.equipos.get(id), e = this.emparejados().find((x) => x.id === id);
    const hosts = [...(q?.hosts || []), ...(e?.ip ? [e.ip] : [])];
    if (!hosts.length) return;
    // si no contestó antes, esperamos cada vez más (15 s, 30 s, 1 min... hasta 10 min); si reaparece en la red, se reinicia
    const f = this.fallosConexion?.get(id);
    if (f && Date.now() < f.hasta) return;
    // para no conectarnos dos veces, solo llama la compu con el id "menor" (salvo que la otra no conteste)
    (this.intentando ||= new Set()).add(id);
    try {
      for (const h of hosts) {
        try {
          const c = await this.abrir(h, q?.puerto || e?.puerto || PUERTO);
          c.nonceC = crypto.randomBytes(16);
          c.plano({ t: 'hola', id: this.identidad.id, nombre: this.nombre(), nonce: b64(c.nonceC) });
          e.ip = h;
          this.fallosConexion?.delete(id);
          return;
        } catch {}
      }
      const n = (this.fallosConexion?.get(id)?.n || 0) + 1;
      (this.fallosConexion ||= new Map()).set(id, { n, hasta: Date.now() + Math.min(15000 * 2 ** (n - 1), 600000) });
    } finally { setTimeout(() => this.intentando.delete(id), 4000); }
  }

  conectarEmparejados() {
    for (const e of this.emparejados()) if (!this.conexiones.has(e.id)) this.conectar(e.id);
  }

  conectado(c) {
    const viejo = this.conexiones.get(c.peer.id);
    if (viejo && viejo !== c) {
      // si las dos compus llamaron a la vez, gana la conexión que inició el id menor (igual en ambos lados)
      const quien = (x) => (x.entrante ? x.peer.id : this.identidad.id);
      const ganador = [quien(viejo), quien(c)].sort()[0];
      if (quien(viejo) === ganador && quien(c) !== ganador) { c.cerrar(); return; }
      this.conexiones.set(c.peer.id, c);
      viejo.cerrar();
    } else this.conexiones.set(c.peer.id, c);
    log('red: conectado con', c.peer.nombre);
    this.vaciarCola(c.peer.id);
    // guardamos el nombre más reciente
    const e = this.emparejados().find((x) => x.id === c.peer.id);
    if (e && e.nombre !== c.peer.nombre) { e.nombre = c.peer.nombre; this.guardar(); }
    c.enviar({ t: 'estado', ocupado: this.ocupado });
    // reintentamos archivos que se quedaron a medias
    for (const [fid, s] of this.salientes) if (s.para === c.peer.id && !s.enviando) this.ofrecer(fid);
    this.avisarEquipos();
    this.emit('conectado', { id: c.peer.id, nombre: c.peer.nombre });
  }

  desconectado(c) {
    if (c.peer && this.conexiones.get(c.peer.id) === c) {
      this.conexiones.delete(c.peer.id);
      log('red: se desconectó', c.peer.nombre);
      for (const s of this.salientes.values()) if (s.para === c.peer.id) s.enviando = false;
      this.avisarEquipos();
    }
  }

  // ---------- emparejar ----------
  async emparejar(destino) {
    // destino = id de una compu encontrada, o una IP escrita a mano
    const q = this.equipos.get(destino);
    const [h0, p0] = String(destino).trim().split(':');
    const host = q ? q.hosts[0] : h0, puerto = q ? q.puerto : Number(p0) || PUERTO;
    let c;
    try { c = await this.abrir(host, puerto); } catch { this.emit('aviso', 'No pude conectar con esa compu. ¿Tiene la app abierta?'); return; }
    c.emp = { nA: crypto.randomBytes(16), ip: host, puerto };
    c.plano({ t: 'emparejar', id: this.identidad.id, nombre: this.nombre(), compromiso: b64(sha(unb64(this.identidad.pub), c.emp.nA)) });
  }

  // contra alguien de la red que pida emparejarse una y otra vez
  puedeEmparejar(c) {
    if (this.emparejando?.emp && this.emparejando !== c && this.emparejando.ws.readyState === WebSocket.OPEN) return false;
    const ahora = Date.now();
    this.intentosEmp = (this.intentosEmp || []).filter((t) => ahora - t < 60000);
    if (this.intentosEmp.length >= 5) { log('red: demasiados intentos de emparejar, ignoro'); return false; }
    this.intentosEmp.push(ahora);
    return true;
  }

  pedirConfirmacion(c) {
    if (this.emparejando?.emp && this.emparejando !== c && this.emparejando.ws.readyState === WebSocket.OPEN) { c.plano({ t: 'ocupada' }); c.cerrar(); return; }
    this.emparejando = c;
    this.emit('emparejar', { nombre: c.emp.peer.nombre, codigo: c.emp.codigo, pidio: c.entrante });
  }

  confirmarEmparejar(ok) {
    const c = this.emparejando;
    if (!c?.emp?.codigo) return;
    c.emp.mio = !!ok;
    c.plano({ t: 'confirmo', ok: !!ok });
    this.revisarEmparejamiento(c);
  }

  revisarEmparejamiento(c) {
    const e = c.emp;
    if (e.mio === false || e.suyo === false) {
      this.emit('emparejado', { ok: false, nombre: e.peer?.nombre });
      this.emparejando = null; c.emp = null; setTimeout(() => c.cerrar(), 300);
      return;
    }
    if (e.mio && e.suyo) {
      const lista = this.emparejados().filter((x) => x.id !== e.peer.id);
      lista.push({ id: e.peer.id, nombre: e.peer.nombre, pub: e.peer.pub, ip: c.entrante ? null : e.ip, puerto: c.entrante ? null : e.puerto });
      this.ajustes().red.emparejados = lista; this.guardar();
      this.emit('emparejado', { ok: true, nombre: e.peer.nombre });
      this.emparejando = null; c.emp = null;
      setTimeout(() => { c.cerrar(); this.conectar(e.peer.id); }, 600);
      this.avisarEquipos();
    }
  }

  olvidar(id) {
    this.ajustes().red.emparejados = this.emparejados().filter((x) => x.id !== id);
    this.guardar();
    this.conexiones.get(id)?.cerrar();
    this.avisarEquipos();
  }

  // ---------- mensajes, visitas, portapapeles ----------
  enviarA(id, obj) {
    const c = this.conexiones.get(id);
    if (!c) { this.emit('aviso', 'Esa compu no está conectada ahorita.'); return false; }
    return c.enviar(obj);
  }

  setOcupado(v) {
    if (this.ocupado === v) return;
    this.ocupado = v;
    for (const c of this.conexiones.values()) c.enviar({ t: 'estado', ocupado: v });
    if (!v) { const p = this.pendientes; this.pendientes = []; for (const [c, m] of p) { m.liberado = true; this.alRecibir(c, m); } }
  }

  alRecibir(c, m) {
    const de = { id: c.peer.id, nombre: c.peer.nombre };
    if (m.t === 'estado') { this.otrosOcupados.set(de.id, !!m.ocupado); this.avisarEquipos(); return; }
    // con "no molestar" guardamos lo que llega y lo entregamos después (la otra compu se entera)
    if (this.ocupado && ['mensaje', 'oferta', 'visita'].includes(m.t)) {
      if (this.pendientes.length >= 50) return;   // tampoco guardamos cosas sin fin
      // los mensajes se guardan ya en el buzón (aunque no se muestren todavía) y avisamos que llegaron: así no se pierden si la app se cierra
      if (m.t === 'mensaje') { m.clave = String(m.clave || 'r' + crypto.randomUUID()).slice(0, 64); this.emit('mensaje-en-espera', { de, texto: String(m.texto || '').slice(0, 500), clave: m.clave }); }
      this.pendientes.push([c, m]);
      c.enviar({ t: 'en-espera', que: m.t, clave: m.clave });
      return;
    }
    switch (m.t) {
      case 'diario-lista': case 'diario-pide': case 'diario-entrada': case 'diario-foto': this.emit('diario', { de, m }); break;
      // visitar la casita (solo entre emparejadas; el módulo de visitas valida todo y pone sus propios límites)
      case 'casa-pide': case 'casa-datos': this.emit('casa', { de, m }); break;
      case 'progreso-sync': if (this.ajustes().red.sincronizarProgreso) this.emit('progreso', { de, m, responder: (r) => c.enviar(r) }); else c.enviar({ t: 'progreso-datos', error: 'La sincronización está apagada en la PC.' }); break;
      case 'mensaje': this.emit('mensaje', { de, mascota: m.mascota, texto: String(m.texto || '').slice(0, 500), clave: m.clave ? String(m.clave).slice(0, 64) : undefined, liberado: !!m.liberado }); c.enviar({ t: 'entregado', que: 'mensaje', clave: m.clave }); break;
      // el cel (que no recibe conexiones) pide las cartitas guardadas para él: quien las tenga, las manda por este mismo canal
      case 'cartitas-pide': this.emit('cartitas-pide', { de, responder: (cartas) => c.enviar({ t: 'cartitas', cartas }) }); break;
      case 'cartitas': this.emit('cartitas', { de, cartas: m.cartas, listo: () => c.enviar({ t: 'entregado', que: 'cartitas' }) }); break;
      case 'visita': this.emit('visita', { de, mascota: m.mascota, minutos: Math.min(60, Math.max(1, Number(m.minutos) || 5)), vid: texto(m.vid, 40) }); break;
      case 'regreso': this.emit('regreso', { de, vid: m.vid, regalo: m.regalo }); break;
      case 'portapapeles': if (this.ajustes().red.portapapeles) this.emit('portapapeles', { de, texto: texto(m.texto, 100000) }); break;
      case 'entregado': if (m.clave) this.cola.confirmar(String(m.clave)); this.emit('entregado', { de, que: m.que, nombre: m.nombre }); break;
      case 'en-espera': if (m.clave) this.cola.confirmar(String(m.clave)); this.emit('en-espera', { de, que: m.que }); break;
      case 'oferta': this.recibirOferta(c, m); break;
      case 'acepta': if (this.salientes.get(m.fid)?.para === de.id) this.empezarEnvio(m.fid, Math.max(0, Number(m.desde) || 0)); break;
      case 'rechaza': { const s = this.salientes.get(m.fid); if (s?.para === de.id) { this.salientes.delete(m.fid); this.emit('archivo-rechazado', { de, nombre: s.nombre }); } break; }
      case 'fin': if (this.entrantes.get(m.fid)?.de.id === de.id) this.terminarRecibo(m.fid, m.hash); break;
      case 'guardado': { const s = this.salientes.get(m.fid); if (s?.para === de.id) { this.salientes.delete(m.fid); this.emit('archivo-enviado', { de, nombre: s.nombre }); } break; }
    }
  }

  pedirCartitas(id) { return this.enviarA(id, { t: 'cartitas-pide' }); }
  cartitas(id, cartas) { return this.enviarA(id, { t: 'cartitas', cartas }); }
  // 4.14: el mensaje se guarda en la cola de salida y se manda; si la otra compu está suspendida o apagada, se reintenta
  // cuando se reconecte, hasta que diga "recibido" (o pasen 3 días). La otra compu no repite lo que ya tenía (misma clave).
  mensaje(id, mascota, texto) {
    const m = this.cola.encolar(id, { t: 'mensaje', mascota, texto });
    const c = this.conexiones.get(id);
    if (c) c.enviar(m); else this.emit('aviso', 'Esa compu no está conectada ahorita. Te guardé el mensaje y se lo mando cuando se conecte 📬');
    return true;
  }
  vaciarCola(id) { const c = this.conexiones.get(id); if (c) for (const m of this.cola.pendientesDe(id)) c.enviar(m); }
  visita(id, mascota, minutos, vid) { return this.enviarA(id, { t: 'visita', mascota, minutos, vid }); }
  regreso(id, vid, regalo) { return this.enviarA(id, { t: 'regreso', vid, regalo }); }
  // para el diario: mandar algo a una compu conectada (sin avisos si no está) y saber quién está
  mandar(id, obj) { const c = this.conexiones.get(id); return c ? c.enviar(obj) : false; }
  conectados() { return [...this.conexiones.keys()]; }
  async esperarCola(id) { for (let i = 0; i < 400; i++) { const c = this.conexiones.get(id); if (!c || c.ws.bufferedAmount <= 4 * TROZO) return; await new Promise((r) => setTimeout(r, 25)); } }

  portapapeles(texto) {
    if (!this.ajustes().red.portapapeles) return;
    for (const c of this.conexiones.values()) c.enviar({ t: 'portapapeles', texto });
  }

  // ---------- archivos ----------
  enviarArchivo(id, ruta, mascota) {
    let st;
    try { st = fs.statSync(ruta); } catch { this.emit('aviso', 'No encuentro ese archivo.'); return null; }
    if (!st.isFile()) { this.emit('aviso', 'Por ahora solo puedo llevar archivos sueltos, no carpetas.'); return null; }
    const fid = crypto.randomBytes(8).toString('hex');
    this.salientes.set(fid, { ruta, nombre: path.basename(ruta), tam: st.size, para: id, mascota, enviando: false });
    this.ofrecer(fid);
    return { fid, nombre: path.basename(ruta), tam: st.size };
  }

  ofrecer(fid) {
    const s = this.salientes.get(fid);
    if (!s) return;
    this.enviarA(s.para, { t: 'oferta', fid, nombre: s.nombre, tam: s.tam, mascota: s.mascota });
  }

  recibirOferta(c, m) {
    if (!FID.test(String(m.fid)) || !(Number(m.tam) >= 0)) { log('red: oferta rara, la ignoro'); return; }
    const nombre = path.basename(String(m.nombre || 'archivo')).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 180) || 'archivo';
    const previo = this.entrantes.get(m.fid);
    if (previo && previo.de.id !== c.peer.id) return;
    if (previo?.aceptado) {   // se había cortado: seguimos donde íbamos
      previo.conexion = c;
      c.enviar({ t: 'acepta', fid: m.fid, desde: previo.recibido });
      return;
    }
    this.entrantes.set(m.fid, { fid: m.fid, nombre, tam: Number(m.tam) || 0, de: { id: c.peer.id, nombre: c.peer.nombre }, conexion: c, recibido: 0 });
    this.emit('oferta', { fid: m.fid, nombre, tam: Number(m.tam) || 0, de: { id: c.peer.id, nombre: c.peer.nombre }, mascota: m.mascota });
  }

  aceptar(fid) {
    const e = this.entrantes.get(fid);
    if (!e || !FID.test(fid)) return;
    fs.mkdirSync(this.descargas, { recursive: true });
    e.parte = path.join(this.descargas, `${e.nombre}.${fid}.parte`);
    e.recibido = fs.existsSync(e.parte) ? fs.statSync(e.parte).size : 0;
    e.fd = fs.openSync(e.parte, 'a');
    e.aceptado = true;
    e.conexion.enviar({ t: 'acepta', fid, desde: e.recibido });
  }

  rechazar(fid) {
    const e = this.entrantes.get(fid);
    if (!e) return;
    this.entrantes.delete(fid);
    e.conexion.enviar({ t: 'rechaza', fid });
  }

  async empezarEnvio(fid, desde) {
    const s = this.salientes.get(fid);
    const c = s && this.conexiones.get(s.para);
    if (!s || !c || s.enviando) return;
    s.enviando = true;
    const fd = fs.openSync(s.ruta, 'r');
    const buf = Buffer.alloc(TROZO);
    let off = desde, ultimo = 0;
    try {
      while (off < s.tam && s.enviando && this.conexiones.get(s.para) === c) {
        const n = fs.readSync(fd, buf, 0, TROZO, off);
        if (n <= 0) break;
        const cab = Buffer.from(JSON.stringify({ fid, off }));
        const largo = Buffer.alloc(4); largo.writeUInt32BE(cab.length);
        c.cifrado(1, Buffer.concat([largo, cab, buf.subarray(0, n)]));
        off += n;
        // no llenamos la red de golpe
        while (c.ws.bufferedAmount > 4 * TROZO) await new Promise((r) => setTimeout(r, 15));
        if (Date.now() - ultimo > 250) { ultimo = Date.now(); this.emit('progreso', { fid, nombre: s.nombre, hecho: off, tam: s.tam, sentido: 'sale' }); }
      }
    } finally { fs.closeSync(fd); }
    if (off >= s.tam) {
      const hash = await hashArchivo(s.ruta);
      c.enviar({ t: 'fin', fid, hash });
      this.emit('progreso', { fid, nombre: s.nombre, hecho: s.tam, tam: s.tam, sentido: 'sale' });
    } else s.enviando = false;
  }

  alTrozo(c, cab, datos) {
    const e = this.entrantes.get(cab.fid);
    if (!e?.fd || cab.off !== e.recibido || e.de.id !== c.peer?.id) return;
    if (e.recibido + datos.length > e.tam) { log('red: llegó más de lo prometido, corto', e.nombre); this.rechazar(e.fid); try { fs.closeSync(e.fd); fs.unlinkSync(e.parte); } catch {} return; }
    fs.writeSync(e.fd, datos);
    e.recibido += datos.length;
    const ahora = Date.now();
    if (!e.ultimo || ahora - e.ultimo > 250) { e.ultimo = ahora; this.emit('progreso', { fid: e.fid, nombre: e.nombre, hecho: e.recibido, tam: e.tam, sentido: 'entra' }); }
  }

  async terminarRecibo(fid, hash) {
    const e = this.entrantes.get(fid);
    if (!e?.fd) return;
    fs.closeSync(e.fd); e.fd = null;
    const mio = await hashArchivo(e.parte);
    if (mio !== hash) {
      log('red: el archivo llegó dañado', e.nombre);
      try { fs.unlinkSync(e.parte); } catch {}
      this.entrantes.delete(fid);
      this.emit('aviso', `${e.nombre} llegó dañado, pídele que lo mande otra vez.`);
      return;
    }
    let final = path.join(this.descargas, e.nombre);
    const ext = path.extname(e.nombre), base = path.basename(e.nombre, ext);
    for (let i = 1; fs.existsSync(final); i++) final = path.join(this.descargas, `${base} (${i})${ext}`);
    fs.renameSync(e.parte, final);
    marcarDeInternet(final, e.de.nombre);
    this.entrantes.delete(fid);
    e.conexion.enviar({ t: 'guardado', fid });
    this.emit('archivo-recibido', { fid, nombre: path.basename(final), ruta: final, de: e.de });
  }
}

// "Marca de la web": Windows trata el archivo como bajado de otra compu (SmartScreen y Office avisan antes de abrir cosas peligrosas)
function marcarDeInternet(ruta, de) {
  if (process.platform !== 'win32') return;
  try { fs.writeFileSync(ruta + ':Zone.Identifier', `[ZoneTransfer]\r\nZoneId=3\r\nHostUrl=about:internet\r\nReferrerUrl=compañeros:${String(de || '').replace(/[\r\n]/g, ' ')}\r\n`); } catch (e) { log('red: no pude marcar el archivo', e.message); }
}

function hashArchivo(ruta) {
  return new Promise((ok, mal) => {
    const h = crypto.createHash('sha256');
    fs.createReadStream(ruta).on('data', (d) => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', mal);
  });
}

module.exports = { Red, PUERTO, codigoSAS, interfacesReales };
