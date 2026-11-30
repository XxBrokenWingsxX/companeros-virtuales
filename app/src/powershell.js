// Lanza un programa que imprime una línea JSON por evento y lo relanza si se cae.
// Si algo falla (otro sistema, programa bloqueado...) la app sigue funcionando sin eso.
// El vigilante normal es bin/vigilante.exe (nativo, ~300 KB). Si no está o no logra arrancar,
// se usa vigia.ps1 (PowerShell), que hace lo mismo pero gasta más y se cae más seguido.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { log } = require('./registro');

const enAsar = (p) => p.replace('app.asar', 'app.asar.unpacked');   // dentro del instalador viven fuera del asar (asarUnpack)

// opciones.crear() → { cmd, args }; opciones.alRendirse() se llama si se cae demasiadas veces seguidas.
function lanzarProceso(nombre, onDato, opciones) {
  const { crear, alRendirse, alSalir, maxFallos = 5, espera = (n) => 3000 * n } = opciones;
  let proc = null, parado = false, fallos = 0;
  const lanzar = () => {
    const { cmd, args } = crear();
    proc = spawn(cmd, args, { windowsHide: true });
    readline.createInterface({ input: proc.stdout }).on('line', (line) => {
      try {
        const d = JSON.parse(line.replace(/^\uFEFF/, ''));
        if (d.error && d.id === undefined) { log(nombre + (d.tipo ? ' (' + d.tipo + ')' : '') + ': ' + d.error); return; }
        fallos = 0;
        onDato(d);
      } catch { log(nombre + ' (línea rara): ' + line); }
    });
    proc.stderr.on('data', (b) => log(nombre + ' stderr: ' + b.toString().trim()));
    proc.on('exit', (code) => {
      log(nombre + ': terminó con código ' + code);
      if (alSalir) alSalir();
      if (parado) return;
      if (++fallos > maxFallos) { if (alRendirse) alRendirse(); return; }
      setTimeout(lanzar, espera(fallos));   // reintenta, cada vez con más calma
    });
    proc.on('error', (e) => log(nombre + ': no pude lanzarlo: ' + e.message));
  };
  lanzar();
  const parar = () => { parado = true; if (proc) proc.kill(); };
  // manda un pedido (objeto → una línea JSON); false si no hay con quién hablar
  parar.enviar = (obj) => { try { if (!proc || proc.exitCode !== null || !proc.stdin.writable) return false; proc.stdin.write(JSON.stringify(obj) + '\n'); return true; } catch { return false; } };
  return parar;
}

function lanzarScript(nombre, onDato, opciones = {}) {
  if (process.platform !== 'win32') { log(nombre + ': solo funciona en Windows'); return () => {}; }
  const script = enAsar(path.join(__dirname, '..', nombre));
  return lanzarProceso(nombre, onDato, {
    ...opciones,
    crear: () => ({ cmd: 'powershell.exe', args: ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script] }),
  });
}

// Primero el vigilante nativo; si falta, o se cae 4 veces seguidas sin dar ni una línea, PowerShell.
// COMPANEROS_VIGILANTE=ps1 fuerza PowerShell (para comparar o por si algo raro pasa).
function lanzarVigilante(onDato, { alSalir, exe = enAsar(path.join(__dirname, '..', 'bin', 'vigilante.exe')), existe = fs.existsSync, plataforma = process.platform, usarScript = lanzarScript, usarProceso = lanzarProceso, espera } = {}) {
  if (plataforma !== 'win32') { log('vigilante: solo funciona en Windows'); return () => {}; }
  let parar = () => {}, parado = false;
  let nativo = true;
  const aPowerShell = () => { if (parado) return; nativo = false; log('vigilante: uso PowerShell (vigia.ps1)'); parar = usarScript('vigia.ps1', onDato); };
  if (process.env.COMPANEROS_VIGILANTE === 'ps1' || !existe(exe)) { aPowerShell(); }
  else parar = usarProceso('vigilante.exe', onDato, { crear: () => ({ cmd: exe, args: [] }), maxFallos: 3, espera, alRendirse: aPowerShell, alSalir });
  const salida = () => { parado = true; parar(); };
  salida.enviar = (obj) => (nativo && parar.enviar ? parar.enviar(obj) : false);   // con PowerShell no hay con quién hablar
  return salida;
}

// El vigilante hace tres trabajos en un solo proceso (sistema, medios y ventanas): cada quien se suscribe a su tipo.
// Pedidos al servicio nativo (ver vigilante/src/ordenes.rs): pedir('salud.estado', {...}) → Promise con los datos.
// Si no hay servicio nativo (se usa PowerShell, no es Windows, se cayó) se rechaza y quien pidió usa su respaldo.
function crearPedidor(enviar) {
  const pendientes = new Map(); let n = 0;
  const cerrar = (id, f) => { const p = pendientes.get(id); if (p) { pendientes.delete(id); clearTimeout(p.reloj); f(p); } };
  return {
    pedir(pide, args = {}, ms = 15000) {
      return new Promise((ok, mal) => {
        const id = ++n;
        const reloj = setTimeout(() => cerrar(id, (p) => p.mal(new Error(pide + ': el servicio nativo no contestó'))), ms);
        pendientes.set(id, { ok, mal, reloj });
        if (!enviar({ id, pide, args })) cerrar(id, (p) => p.mal(new Error('sin servicio nativo')));
      });
    },
    recibir(d) { cerrar(d.id, (p) => (d.ok ? p.ok(d.datos) : p.mal(new Error(d.error || 'falló')))); },
    fallar(msg) { for (const id of [...pendientes.keys()]) cerrar(id, (p) => p.mal(new Error(msg))); },
    pendientes: () => pendientes.size,
  };
}
const pedidor = crearPedidor((o) => !!pararVigia?.enviar?.(o));

const subs = {};
let pararVigia = null;
function iniciarVigilante() {
  if (!pararVigia) pararVigia = lanzarVigilante((d) => { if (d.id !== undefined) pedidor.recibir(d); else subs[d.tipo]?.(d); }, { alSalir: () => pedidor.fallar('el servicio nativo se cerró') });
}
function pedirNativo(pide, args, ms) { iniciarVigilante(); return pedidor.pedir(pide, args, ms); }
function vigia(tipo, cb) {
  subs[tipo] = cb;
  iniciarVigilante();
  return () => {
    delete subs[tipo];
    if (!Object.keys(subs).length && pararVigia) { pararVigia(); pararVigia = null; }
  };
}

module.exports = { lanzarScript, lanzarProceso, lanzarVigilante, vigia, pedirNativo, crearPedidor };
