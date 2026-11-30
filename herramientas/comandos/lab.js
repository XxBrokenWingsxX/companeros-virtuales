// cv lab iniciar [--perfil tres-compas] | foto [nombre] [--panel|--cuarto] | js "codigo" [--panel] | compas | perfil <nombre> | perfiles | estado | detener
// Laboratorio: la app real corriendo en modo prueba (xvfb, HOME limpio) con un perfil sembrado, para mirarla y probar ideas en segundos.
const L = require('../lib');
const { fs, path, cp } = L;
const net = require('net');
const dirLab = () => path.join(L.cfg.trabajo, 'lab');
const archPuerto = () => path.join(dirLab(), 'puerto');
const perfilRuta = (n) => { const r = path.join(__dirname, '..', 'lab', 'perfiles', n + '.json'); if (!fs.existsSync(r)) L.falla('No existe el perfil "' + n + '". Hay: ' + fs.readdirSync(path.dirname(r)).map((f) => f.replace('.json', '')).join(', ')); return r; };

function pedir(m, ms = 60000) {
  return new Promise((res, rej) => {
    if (!fs.existsSync(archPuerto())) return rej(new Error('El laboratorio no está corriendo. Inicia con: cv lab iniciar --perfil tres-compas'));
    const s = net.connect(Number(fs.readFileSync(archPuerto(), 'utf8')), '127.0.0.1'); let buf = '';
    const t = setTimeout(() => { s.destroy(); rej(new Error('el laboratorio no contestó')); }, ms);
    s.on('error', (e) => { clearTimeout(t); fs.rmSync(archPuerto(), { force: true }); rej(new Error('El laboratorio ya no está (' + e.code + '). Inicia otra vez con cv lab iniciar')); });
    s.on('data', (d) => { buf += d; if (buf.includes('\n')) { clearTimeout(t); s.end(); const r = JSON.parse(buf); r.ok ? res(r.valor) : rej(new Error(r.error)); } });
    s.write(JSON.stringify(m) + '\n');
  });
}

module.exports = async (o) => {
  const [sub = 'estado', ...r] = o._;
  const salida = (v) => console.log(typeof v === 'string' ? v : JSON.stringify(v, null, 2));
  if (sub === 'perfiles') { for (const f of fs.readdirSync(path.join(__dirname, '..', 'lab', 'perfiles'))) L.log(`  ${f.replace('.json', '').padEnd(14)} ${L.leerJson(path.join(__dirname, '..', 'lab', 'perfiles', f))._ || ''}`); return; }
  if (sub === 'iniciar') {
    if (fs.existsSync(archPuerto())) { try { await pedir({ tipo: 'ventanas' }, 3000); L.falla('Ya hay un laboratorio corriendo. cv lab detener para reiniciarlo.'); } catch { fs.rmSync(archPuerto(), { force: true }); } }
    const { base, electron } = L.prepararCopia('pruebas-src');
    const home = path.join(dirLab(), 'home'); fs.rmSync(home, { recursive: true, force: true }); fs.mkdirSync(home, { recursive: true });
    const fotos = path.join(dirLab(), 'fotos'); fs.mkdirSync(fotos, { recursive: true });
    const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, '.config'), TMPDIR: home, APP: base, OUT: fotos, PUERTO_ARCHIVO: archPuerto(), ELECTRON_DISABLE_SECURITY_WARNINGS: '1', ...(o.perfil ? { PERFIL: perfilRuta(o.perfil) } : {}), ...(o.main ? { MAIN: o.main } : {}) };
    const log = fs.openSync(path.join(dirLab(), 'lab.log'), 'w');
    const runner = L.tiene('xvfb-run') ? ['xvfb-run', '-a', '-s', '-screen 0 1280x1024x24'] : [];
    const hijo = cp.spawn(runner[0] || electron, [...runner.slice(1), ...(runner.length ? [electron] : []), '--no-sandbox', path.join(__dirname, '..', 'lab', 'arnes.js')], { env, detached: true, stdio: ['ignore', log, log] });
    hijo.unref(); fs.writeFileSync(path.join(dirLab(), 'pid'), String(hijo.pid));
    L.paso('Levantando la app (perfil ' + (o.perfil || 'ninguno') + ')…');
    for (let i = 0; i < 90 && !fs.existsSync(archPuerto()); i++) await new Promise((x) => setTimeout(x, 1000));
    if (!fs.existsSync(archPuerto())) L.falla('No levantó en 90 s. Mira ' + path.join(dirLab(), 'lab.log'));
    L.bien('listo. Prueba: cv lab foto · cv lab js "__mascotas.pets.length" · cv lab compas · cv lab detener');
    return;
  }
  if (sub === 'detener') { try { await pedir({ tipo: 'salir' }, 5000); } catch {} fs.rmSync(archPuerto(), { force: true }); try { process.kill(-Number(fs.readFileSync(path.join(dirLab(), 'pid'), 'utf8'))); } catch {} L.bien('detenido'); return; }
  const ventana = o.panel ? 'panel' : o.cuarto ? 'cuarto' : 'overlay';
  if (sub === 'foto') { const nombre = r[0] || 'lab-' + Date.now(); const f = await pedir({ tipo: 'foto', ventana, nombre }); L.bien(f); return; }
  if (sub === 'js') { if (!r[0]) L.falla('Uso: cv lab js "codigo" [--panel]'); salida(await pedir({ tipo: 'js', ventana, codigo: r.join(' ') })); return; }
  if (sub === 'compas') { for (const c of await pedir({ tipo: 'compas' })) L.log(`  ${c.nombre.padEnd(12)} ${c.kind.padEnd(8)} ${c.estado.padEnd(10)} (${c.x},${c.y}) ${c.ropa || ''}`); return; }
  if (sub === 'perfil') { await pedir({ tipo: 'perfil', perfil: L.leerJson(perfilRuta(r[0])) }); L.bien('perfil ' + r[0] + ' aplicado'); return; }
  if (sub === 'estado') { try { salida(await pedir({ tipo: 'ventanas' }, 5000)); } catch (e) { L.log(e.message); } return; }
  L.falla('Subcomandos: iniciar, foto, js, compas, perfil, perfiles, estado, detener');
};
