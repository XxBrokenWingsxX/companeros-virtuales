// cv ajustes-mundo [--revisar]
// Genera app/ajustes-mundo.json (los ajustes que se mueven DENTRO de la casita, en la pantalla de la compu) leyendo
// la pestaña Ajustes de panel/panel.html: interruptores, deslizadores, listas y horas, con su grupo y su caja.
// Así el catálogo nunca se desfasa del panel (Norma 1). --revisar no escribe: sale con error si el JSON está viejo.
const L = require('../lib');
const { fs, path } = L;

const limpiar = (h) => h.replace(/<small[\s\S]*?<\/small>/g, '').replace(/<select[\s\S]*?<\/select>/g, '').replace(/<input[^>]*>/g, '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

function leer(html) {
  const ini = html.indexOf('<section id="tab-ajustes"'), fin = html.indexOf('</section>', ini);
  const tab = html.slice(ini, fin);
  const chips = {}; for (const m of tab.matchAll(/<button data-grupo="(\w+)"[^>]*>([^<]+)<\/button>/g)) chips[m[1]] = m[2].trim();
  const grupos = [];
  for (const g of tab.split('<div class="grupo').slice(1)) {
    const id = /data-grupo="(\w+)"/.exec(g)?.[1]; if (!id || id === 'acerca') continue;
    const cajas = [];
    for (const c of g.split('<div class="caja').slice(1)) {
      const titulo = limpiar(/<h3>([\s\S]*?)<\/h3>/.exec(c)?.[1] || ''), controles = [];
      for (const m of c.matchAll(/<label[^>]*>([\s\S]*?)<\/label>/g)) {
        const h = m[1], ruta = /data-ruta="([\w.]+)"/.exec(h)?.[1]; if (!ruta) continue;
        const texto = limpiar(/<b>([\s\S]*?)<\/b>/.exec(h)?.[1] || h);
        if (/type="checkbox"/.test(h)) controles.push({ ruta, tipo: 'bool', texto });
        else if (/type="range"/.test(h)) controles.push({ ruta, tipo: 'rango', texto, min: +/min="([\d.]+)"/.exec(h)[1], max: +/max="([\d.]+)"/.exec(h)[1], paso: +(/step="([\d.]+)"/.exec(h)?.[1] || 1) });
        else if (/<select/.test(h)) controles.push({ ruta, tipo: 'opciones', texto, numero: /data-num/.test(h), opciones: [...h.matchAll(/<option(?: value="([^"]*)")?>([^<]*)<\/option>/g)].map((o) => ({ v: o[1] ?? o[2], t: o[2] })) });
        else if (/type="time"/.test(h)) controles.push({ ruta, tipo: 'hora', texto: limpiar(h) || ruta });
      }
      if (controles.length) cajas.push({ titulo, controles });
    }
    if (cajas.length) grupos.push({ id, nombre: chips[id] || id, cajas });
  }
  return grupos;
}

module.exports = (o = {}) => {
  const html = fs.readFileSync(path.join(L.cfg.fuente, 'panel', 'panel.html'), 'utf8');
  const json = { _: 'GENERADO por "cv ajustes-mundo" desde panel/panel.html (no editar a mano). Los ajustes que se mueven dentro de la casita; lógica en src/pantalla.js.', grupos: leer(html) };
  const dest = path.join(L.cfg.fuente, 'ajustes-mundo.json'), nuevo = JSON.stringify(json, null, 2) + '\n';
  if (o.revisar) { if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== nuevo) L.falla('ajustes-mundo.json está viejo: corre "cv ajustes-mundo"'); L.bien('ajustes-mundo.json al día'); return; }
  fs.writeFileSync(dest, nuevo);
  L.bien(`ajustes-mundo.json: ${json.grupos.length} grupos, ${json.grupos.reduce((n, g) => n + g.cajas.reduce((m, c) => m + c.controles.length, 0), 0)} ajustes`);
};
module.exports.leer = leer;
