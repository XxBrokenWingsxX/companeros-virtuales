// cv tema [--sueltos]
// Revisa app/temas.json: contraste (mínimo 4.5 a 1) de cada par texto/fondo en cada tema y ventana.
// --sueltos: cuenta los colores #hex escritos a mano en panel.css y cuarto.css fuera de :root (los que un tema no puede cambiar).
const L = require('../lib');
const { fs, path } = L;

module.exports = async (o) => {
  const app = L.cfg.fuente, T = require(path.join(app, 'src', 'temas.js')), datos = JSON.parse(fs.readFileSync(path.join(app, 'temas.json'), 'utf8'));
  let mal = 0;
  const pares = (v, w) => [['tinta', v['--tinta'], v['--fondo']], ['tinta/tarjeta', v['--tinta'], v['--tarjeta'] || v['--panel']], ['suave', v['--suave'], v['--fondo']], ['blanco/acento', '#FFFFFF', v['--rosa']], w.startsWith('panel') ? ['enlaces', v['--morado'], v['--fondo']] : ['galletas', v['--galleta'], v['--panel']]];
  for (const [id, t] of Object.entries(datos.temas)) for (const w of ['panel', 'cuarto', 'panelOscuro', 'cuartoOscuro']) {
    if (!t[w] || !Object.keys(t[w]).length) continue;
    for (const [n, a, b] of pares(t[w], w)) { const c = T.contraste(a, b), bien = c >= 4.5; if (!bien) mal++; console.log(`  ${bien ? '✔' : '✘'} ${id}/${w} ${n}: ${c.toFixed(2)}`); }
  }
  if (o.sueltos) for (const f of ['panel/panel.css', 'cuarto/cuarto.css']) {
    const t = fs.readFileSync(path.join(app, f), 'utf8').replace(/:root\s*\{[^}]*\}/, ''), n = (t.match(/#[0-9a-fA-F]{6}\b/g) || []).length;
    console.log(`  ${f}: ${n} colores #hex sueltos fuera de :root`);
  }
  if (mal) L.falla(`${mal} par(es) con poco contraste`); else L.bien('Todos los temas pasan el contraste');
};
