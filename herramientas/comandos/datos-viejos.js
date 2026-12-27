// cv datos-viejos [--desde 4.0] [--revisar]
// Genera app/pruebas/datos-viejos/<versión>/{ajustes,vida}.json: cómo guardaba los datos CADA versión publicada (4.0.0 → la última),
// sacándolos del git (ajustesIniciales / vidaInicial / casa de ESE commit, más unos datos "de la persona" fáciles de reconocer).
// Los usa pruebas/migracion-datos-test.js para comprobar, sin PC ni Electron, que la versión nueva abre y conserva lo de las viejas.
// (Las 3.x no están en el git de app/: sus fixtures están hechas a mano en pruebas/datos-viejos/3.x-*/.)  --revisar: solo cuenta lo que hay.
const L = require('../lib');
const { fs, path } = L;
const { execFileSync } = require('child_process');

const git = (...a) => execFileSync('git', a, { cwd: L.cfg.fuente, encoding: 'utf8', maxBuffer: 1 << 28 });
const nums = (v) => v.split('.').map(Number);

module.exports = (o = {}) => {
  const destino = path.join(L.cfg.fuente, 'pruebas', 'datos-viejos');
  if (o.revisar) { const n = fs.existsSync(destino) ? fs.readdirSync(destino).length : 0; if (!n) L.falla('no hay datos viejos: corre "cv datos-viejos"'); return L.bien(`${n} versiones de datos viejos`); }
  const minimo = nums(String(o.desde || '4.0')), hechas = new Set();
  const commits = git('log', '--format=%h', '--', 'package.json').split('\n').filter(Boolean);
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cv-viejos-'));
  let n = 0;
  for (const c of commits) {   // del más nuevo al más viejo: nos quedamos con el commit más nuevo de cada versión
    let v; try { v = JSON.parse(git('show', `${c}:app/package.json`)).version; } catch { continue; }
    const [a, b] = nums(v); if (hechas.has(v) || a < minimo[0] || (a === minimo[0] && b < (minimo[1] || 0))) continue;
    if (v.split('.')[2] !== '0') continue;   // una por versión menor (x.y.0)
    hechas.add(v);
    const dir = path.join(tmp, v); fs.mkdirSync(dir, { recursive: true });
    execFileSync('sh', ['-c', `git archive ${c} app/src app/cuarto app/package.json | tar -x -C "${dir}"`], { cwd: path.dirname(L.cfg.fuente) });
    const out = JSON.parse(execFileSync(process.execPath, ['-e', `
      const a = require('./src/ajustes'), c = require('./src/casa');
      const A = a.ajustesIniciales(), V = a.vidaInicial();
      A.mascotas[0].nombre = 'Capi de David'; if (A.mascotas[1]) { A.mascotas[1].activo = true; A.mascotas[1].nombre = 'Tibu querido'; }
      if (A.general) A.general.volumen = 33;
      V.amistad = { 'capi-tibu': 9 }; V.pets = { [A.mascotas[0].id]: { xp: 42 } };
      c.crearCasa({ vida: () => V, guardar() {} }).casa();
      V.galletas = 777;   // después de la casa: ella regala galletas al migrar y aquí queremos un número reconocible
      V.casa.piezas.push({ ...V.casa.piezas.find((p) => !p.seto) || V.casa.piezas[0], id: 'compra-de-la-persona', x: 1.5, z: 1.5 });
      console.log(JSON.stringify({ ajustes: A, vida: V }));`], { cwd: path.join(dir, 'app'), encoding: 'utf8', maxBuffer: 1 << 28 }));
    const d = path.join(destino, v); fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'ajustes.json'), JSON.stringify(out.ajustes)); fs.writeFileSync(path.join(d, 'vida.json'), JSON.stringify(out.vida)); n++;
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  L.bien(`datos de ${n} versiones en pruebas/datos-viejos/`);
};
