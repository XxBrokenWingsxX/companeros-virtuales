// cv ajustes-mundo [--revisar]
// Genera app/ajustes-mundo.json (los ajustes que se mueven DENTRO de la casita, en la pantalla de la compu) leyendo
// la pestaña Ajustes de panel/panel.html: interruptores, deslizadores, listas y horas, con su grupo y su caja.
// Así el catálogo nunca se desfasa del panel (Norma 1). --revisar no escribe: sale con error si el JSON está viejo.
const L = require('../lib');
const { fs, path } = L;

const { leer, leerRecordatorios, leerCompu } = require(path.join(L.cfg.fuente, 'src', 'leer-ajustes-panel'));

module.exports = (o = {}) => {
  const html = fs.readFileSync(path.join(L.cfg.fuente, 'panel', 'panel.html'), 'utf8');
  const json = { _: 'GENERADO por "cv ajustes-mundo" desde panel/panel.html (no editar a mano). Los ajustes que se mueven dentro de la casita; lógica en src/pantalla.js.', grupos: [...leer(html), ...leerCompu(html)], recordatorios: leerRecordatorios(html) };
  const dest = path.join(L.cfg.fuente, 'ajustes-mundo.json'), nuevo = JSON.stringify(json, null, 2) + '\n';
  if (o.revisar) { if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== nuevo) L.falla('ajustes-mundo.json está viejo: corre "cv ajustes-mundo"'); L.bien('ajustes-mundo.json al día'); return; }
  fs.writeFileSync(dest, nuevo);
  L.bien(`ajustes-mundo.json: ${json.grupos.length} grupos, ${json.grupos.reduce((n, g) => n + g.cajas.reduce((m, c) => m + c.controles.length, 0), 0)} ajustes`);
};
