// Cliente del protocolo de red de casa (el mismo de app/src/red.js) para Android: solo SALIENTE (el cel llama a la PC).
// Usa WebCrypto (X25519 + HKDF + AES-GCM) y WebSocket; sirve igual en el WebView y en Node para probarlo.
//   const r = crearCliente({ nombre: 'Cel de Lizbeth', guardar: (obj) => ..., cargar: () => obj })
//   await r.emparejar('192.168.1.20', 47821, { alCodigo: (codigo) => ..., confirmar: () => Promise<boolean> })
//   const c = await r.conectar(equipo, { alMensaje: (m) => ... });  c.enviar({ t: 'casa-pide' });  c.cerrar();
const sub = () => globalThis.crypto.subtle;
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const junta = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const azar = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));
const sha = async (...p) => new Uint8Array(await sub().digest('SHA-256', junta(...p)));
const uuid = () => globalThis.crypto.randomUUID();

// número de 6 cifras que las dos personas comparan (igual que codigoSAS de red.js)
async function codigoSAS(pubA, pubB, nA, nB) {
  const h = await sha(pubA, pubB, nA, nB);
  const n = ((h[0] << 24) | (h[1] << 16) | (h[2] << 8) | h[3]) >>> 0;
  const s = String(n % 1000000).padStart(6, '0');
  return s.slice(0, 3) + ' ' + s.slice(3);
}

export async function nuevaIdentidad() {
  const par = await sub().generateKey({ name: 'X25519' }, true, ['deriveBits']);
  return {
    id: uuid(),
    pub: b64(new Uint8Array(await sub().exportKey('spki', par.publicKey))),
    priv: b64(new Uint8Array(await sub().exportKey('pkcs8', par.privateKey))),
  };
}

async function derivar(identidad, pubPeerB64, nonceC, nonceS) {
  const priv = await sub().importKey('pkcs8', unb64(identidad.priv), { name: 'X25519' }, false, ['deriveBits']);
  const pub = await sub().importKey('spki', unb64(pubPeerB64), { name: 'X25519' }, false, []);
  const secreto = await sub().deriveBits({ name: 'X25519', public: pub }, priv, 256);
  const base = await sub().importKey('raw', secreto, 'HKDF', false, ['deriveBits']);
  const sal = junta(nonceC, nonceS);
  const llave = async (info) => sub().importKey('raw', await sub().deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info: enc.encode(info) }, base, 256), 'AES-GCM', false, ['encrypt', 'decrypt']);
  // el cel siempre es el que llama: manda con c2s y recibe con s2c
  return { tx: await llave('companeros c2s'), rx: await llave('companeros s2c') };
}

export function crearCliente({ nombre, guardar, cargar }) {
  let estado = cargar?.() || null;
  const persistir = () => guardar?.(estado);
  const listo = (async () => {
    if (!estado || !estado.identidad) { estado = { identidad: await nuevaIdentidad(), emparejados: [] }; persistir(); }
    return estado;
  })();
  const abrir = (host, puerto) => new Promise((ok, mal) => {
    const ws = new WebSocket(`ws://${host}:${puerto}`); ws.binaryType = 'arraybuffer';
    const t = setTimeout(() => { try { ws.close(); } catch {} mal(new Error(`${host}:${puerto} no contesta (¿firewall o otra Wi-Fi?).`)); }, 6000);
    ws.onopen = () => { clearTimeout(t); ok(ws); };
    ws.onerror = () => { clearTimeout(t); mal(new Error(`No pude conectar con ${host}:${puerto}. Revisa: 1) la app de la PC está abierta, 2) el celular y la PC están en la misma Wi-Fi, 3) el firewall de Windows deja pasar a Compañeros virtuales en red privada y pública.`)); };
  });

  return {
    listo,
    get identidad() { return estado?.identidad; },
    emparejados: () => estado?.emparejados || [],
    olvidar(id) { estado.emparejados = estado.emparejados.filter((e) => e.id !== id); persistir(); },

    // Primera vez con una compu: las dos pantallas muestran el mismo número y cada persona confirma.
    async emparejar(host, puerto, { alCodigo, confirmar }) {
      await listo;
      const yo = estado.identidad, ws = await abrir(host, puerto);
      const nA = azar(16), pubA = unb64(yo.pub), compromiso = b64(await sha(pubA, nA));
      return new Promise((ok, mal) => {
        let peer = null, nB = null, mio = null, suyo = null, terminado = false;
        const fin = (r, err) => { if (terminado) return; terminado = true; clearTimeout(plazo); try { ws.close(); } catch {} err ? mal(err) : ok(r); };
        const plazo = setTimeout(() => fin(null, new Error('se acabó el tiempo')), 120000);
        const revisa = () => {
          if (mio === false || suyo === false) return fin({ ok: false });
          if (mio && suyo) {
            estado.emparejados = estado.emparejados.filter((e) => e.id !== peer.id);
            estado.emparejados.push({ id: peer.id, nombre: peer.nombre, pub: peer.pub, ip: host, puerto });
            persistir(); fin({ ok: true, nombre: peer.nombre, id: peer.id });
          }
        };
        ws.onclose = () => fin(null, new Error('se cerró la conexión'));
        ws.onmessage = async (e) => {
          try {
            const m = JSON.parse(typeof e.data === 'string' ? e.data : dec.decode(e.data));
            if (m.t === 'ocupada') return fin(null, new Error('La PC está emparejándose con otra compu. Prueba en un minuto.'));
            if (m.t === 'emparejar') {
              peer = { id: String(m.id), nombre: String(m.nombre || '').slice(0, 60), pub: String(m.pub) }; nB = unb64(m.n);
              ws.send(JSON.stringify({ t: 'revela', pub: yo.pub, n: b64(nA) }));
              const codigo = await codigoSAS(pubA, unb64(peer.pub), nA, nB);
              alCodigo?.(codigo, peer.nombre);
              mio = !!(await confirmar());
              ws.send(JSON.stringify({ t: 'confirmo', ok: mio }));
              revisa();
            } else if (m.t === 'confirmo') { suyo = !!m.ok; revisa(); }
          } catch (err) { fin(null, err); }
        };
        ws.send(JSON.stringify({ t: 'emparejar', id: yo.id, nombre, compromiso }));
      });
    },

    // Abre un canal cifrado con una compu ya emparejada.
    async conectar(equipo, { alMensaje, alCerrar } = {}) {
      await listo;
      const yo = estado.identidad, ws = await abrir(equipo.ip, equipo.puerto || 47821);
      const nonceC = azar(16); let llaves = null, ctx = 0, crx = 0, listoCanal = false;
      return new Promise((ok, mal) => {
        const plazo = setTimeout(() => { try { ws.close(); } catch {} mal(new Error('no terminó de saludar')); }, 15000);
        const cifrar = async (obj) => {
          const iv = new Uint8Array(12); new DataView(iv.buffer).setUint32(8, ctx++);
          const ct = new Uint8Array(await sub().encrypt({ name: 'AES-GCM', iv, tagLength: 128 }, llaves.tx, junta(Uint8Array.of(0), enc.encode(JSON.stringify(obj)))));
          const tag = ct.slice(ct.length - 16), cuerpo = ct.slice(0, ct.length - 16);
          ws.send(junta(iv, tag, cuerpo));
        };
        const conexion = { enviar: (obj) => cifrar(obj), cerrar: () => { try { ws.close(); } catch {} } };
        ws.onclose = () => { clearTimeout(plazo); alCerrar?.(); if (!listoCanal) mal(new Error('se cerró antes de terminar')); };
        ws.onmessage = async (e) => {
          try {
            if (typeof e.data === 'string') {
              const m = JSON.parse(e.data);
              if (m.t === 'desconocido') return mal(new Error('La PC ya no te reconoce: vuelvan a emparejarse.'));
              if (m.t === 'hola' && !llaves) {
                llaves = await derivar(yo, equipo.pub, nonceC, unb64(m.nonce));
                await cifrar({ t: 'listo' });
              }
              return;
            }
            const buf = new Uint8Array(e.data), iv = buf.slice(0, 12), tag = buf.slice(12, 28), datos = buf.slice(28);
            if (new DataView(iv.buffer).getUint32(8) !== crx++) throw new Error('orden de mensajes incorrecto');
            const p = new Uint8Array(await sub().decrypt({ name: 'AES-GCM', iv, tagLength: 128 }, llaves.rx, junta(datos, tag)));
            if (p[0] !== 0) return;   // pedazos de archivo: este cliente no los usa
            const m = JSON.parse(dec.decode(p.slice(1)));
            if (!listoCanal) { if (m.t !== 'listo') throw new Error('esperaba listo'); listoCanal = true; clearTimeout(plazo); ok(conexion); return; }
            alMensaje?.(m);
          } catch (err) { clearTimeout(plazo); try { ws.close(); } catch {} mal(err); }
        };
        ws.send(JSON.stringify({ t: 'hola', id: yo.id, nombre, nonce: b64(nonceC) }));
      });
    },
  };
}
