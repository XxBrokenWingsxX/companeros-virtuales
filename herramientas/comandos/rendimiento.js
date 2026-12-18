// cv rendimiento [--etiqueta antes]  → mide la casita por cuarto con muchos muebles (dibujados, triángulos, geometrías, texturas, luces, ms por cuadro).
// Guarda medidas y fotos en CV_TRABAJO/rendimiento/<etiqueta>/; si existe `antes`, compara contra ella (tabla y % de foto distinta).
// El ms es de SwiftShader (3D por CPU): sirve para comparar entre sí, no dice los FPS de una PC real.
const L = require('../lib');
const { fs, path } = L;

module.exports = async (o) => {
  const etiqueta = typeof o.etiqueta === 'string' ? o.etiqueta : 'despues';
  const { base, electron } = L.prepararCopia('rendimiento-src');
  const raiz = path.join(L.cfg.trabajo, 'rendimiento'), out = path.join(raiz, etiqueta), home = path.join(raiz, 'home');
  for (const d of [out, home]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, '.config'), TMPDIR: home, OUT: out, PASOS: './pasos-rendimiento-fotos.js', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' };
  const x = L.tiene('xvfb-run') ? ['xvfb-run', '-a', '-s', '-screen 0 1280x1024x24'] : [];
  const [cmd, ...args] = [...x, electron, '--no-sandbox', path.join('pruebas', 'prueba.js')];
  const r = L.correr(cmd, args, { cwd: base, env, timeout: 420000, tolerar: true });
  const f = path.join(out, 'medidas.json');
  if (!fs.existsSync(f)) L.falla('No se pudo medir:\n' + (r.stdout + r.stderr).slice(-2000));
  (r.stdout.match(/^AVISO.*$/gm) || []).forEach((l) => L.log(l));
  const ahora = L.leerJson(f), previo = path.join(raiz, 'antes', 'medidas.json');
  const antes = etiqueta !== 'antes' && fs.existsSync(previo) ? L.leerJson(previo) : null;
  const col = ['muebles', 'llamadas', 'triangulos', 'geometrias', 'texturas', 'luces', 'ms', 'heapMB'];
  L.log(`\n| cuarto | ${col.join(' | ')} |${antes ? ' foto distinta % |' : ''}`);
  L.log('|' + '---|'.repeat(col.length + (antes ? 2 : 1)));
  for (const [id, m] of Object.entries(ahora)) L.log(`| ${id} | ${col.map((k) => (antes && antes[id]?.[k] !== undefined ? `${antes[id][k]} → ${m[k]}` : m[k])).join(' | ')} |${antes ? ` ${m.fotoDistinta ?? '?'} |` : ''}`);
  L.log('\nFotos y medidas: ' + out);
};
