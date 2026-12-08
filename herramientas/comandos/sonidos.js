// cv sonidos [--salida carpeta]
// Una muestra WAV por compa (balbuceo + pop, boing, ñam y wii) con el MISMO app/renderer/sonidos.js, sobre un
// OfflineAudioContext: las tiernas en <salida>/<compa>.wav y las de siempre en <salida>/antes/<compa>.wav.
// Falla si alguna sale vacía o saturada. Salida por defecto: CV_TRABAJO/sonidos.
const L = require('../lib');
const { fs, path, cp } = L;

const KINDS = ['capi', 'tibu', 'zana', 'cala', 'flan', 'yemita', 'bolita', 'serpi', 'murloc', 'mailo'];
const HZ = 44100, SEG = 5;

// corre dentro de Electron: abre una página vacía junto a la app y le pide las muestras
const PRINCIPAL = `const { app, BrowserWindow } = require('electron');
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false });
  await w.loadFile(require('path').join(__dirname, 'sonidos-pagina.html'));
  for (const tierno of [true, false]) for (const kind of ${JSON.stringify(KINDS)}) {
    const b64 = await w.webContents.executeJavaScript('(' + muestra + ')(' + JSON.stringify(kind) + ',' + tierno + ')');
    require('fs').writeFileSync(require('path').join(process.env.OUT, (tierno ? '' : 'antes/') + kind + '.f32'), Buffer.from(b64, 'base64'));
  }
  app.exit(0);
}).catch((e) => { console.error(e); app.exit(1); });
`;
async function muestra(kind, tierno) {
  const { crearSonidos } = await import('./renderer/sonidos.js');
  const ctx = new OfflineAudioContext(1, 44100 * 5, 44100);
  const sonar = crearSonidos({ general: { sonidos: true, volumen: 60, balbuceo: true, balbuceoVol: 60, sonidosTiernos: tierno } }, ctx);
  const pet = () => ({ kind, cfg: { volumen: 70 } });
  const guion = [[0.1, () => sonar.habla(pet(), '¡hola! ¿jugamos un ratito?')], [1.6, () => sonar('pop', pet())], [2.1, () => sonar('boing', pet())],
    [2.7, () => sonar('nam', pet())], [3.3, () => sonar('wii', pet())], [3.9, () => sonar.habla(pet(), 'te quiero mucho')]];
  for (const [t, f] of guion) ctx.suspend(t).then(() => { f(); ctx.resume(); });
  const datos = new Uint8Array((await ctx.startRendering()).getChannelData(0).buffer);
  let s = ''; for (let i = 0; i < datos.length; i += 32768) s += String.fromCharCode(...datos.subarray(i, i + 32768));
  return btoa(s);
}

function wav(f32) {
  const b = Buffer.alloc(44 + f32.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + f32.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(HZ, 24); b.writeUInt32LE(HZ * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(f32.length * 2, 40);
  f32.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return b;
}

module.exports = async (o) => {
  const salida = o.salida || path.join(L.cfg.trabajo, 'sonidos');
  fs.rmSync(salida, { recursive: true, force: true }); fs.mkdirSync(path.join(salida, 'antes'), { recursive: true });
  L.paso('Preparando copia de la app');
  const { base, electron } = L.prepararCopia('sonidos-src');
  fs.writeFileSync(path.join(base, 'sonidos-pagina.html'), '<!doctype html><meta charset="utf-8">');
  fs.writeFileSync(path.join(base, 'sonidos-render.js'), `const muestra = ${JSON.stringify(muestra.toString())};\n` + PRINCIPAL);
  L.paso('Generando las muestras');
  const args = ['--no-sandbox', 'sonidos-render.js'];
  const r = cp.spawnSync(L.tiene('xvfb-run') ? 'xvfb-run' : electron, L.tiene('xvfb-run') ? ['-a', electron, ...args] : args, { cwd: base, encoding: 'utf8', timeout: 180000, env: { ...process.env, OUT: salida } });
  if (r.status !== 0) L.falla('Electron no terminó:\n' + (r.stderr || r.stdout || r.error));
  let malas = 0;
  for (const dir of ['', 'antes']) for (const kind of KINDS) {
    const crudo = path.join(salida, dir, kind + '.f32'), buf = fs.readFileSync(crudo);
    const f32 = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
    let pico = 0, suma = 0; for (const v of f32) { pico = Math.max(pico, Math.abs(v)); suma += v * v; }
    const rms = Math.sqrt(suma / f32.length), bien = f32.length === HZ * SEG && pico > 0.03 && pico < 0.99 && rms > 0.003;
    if (!bien) malas++;
    fs.writeFileSync(crudo.replace(/f32$/, 'wav'), wav(f32)); fs.rmSync(crudo);
    L.log(`  ${bien ? '✔' : '✘'} ${path.join(dir, kind + '.wav').padEnd(20)} pico ${pico.toFixed(3)}  rms ${rms.toFixed(4)}`);
  }
  if (malas) L.falla(malas + ' muestra(s) vacías o saturadas');
  L.bien('Muestras en ' + salida);
};
