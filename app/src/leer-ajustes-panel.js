// Lee la pestaña Ajustes de panel/panel.html y saca el catálogo de ajustes de la casita (puro; lo usan cv ajustes-mundo y su prueba).
const limpiar = (h) => h.replace(/<small[\s\S]*?<\/small>/g, '').replace(/<select[\s\S]*?<\/select>/g, '').replace(/<input[^>]*>/g, '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

function cajasDe(trozo, saltar = () => false) {
  const cajas = [];
  for (const c of trozo.split('<div class="caja').slice(1)) {
    const titulo = limpiar(/<h3>([\s\S]*?)<\/h3>/.exec(c)?.[1] || ''), controles = [];
    if (saltar(titulo)) continue;
    for (const m of c.matchAll(/<label[^>]*>([\s\S]*?)<\/label>/g)) {
      const h = m[1], ruta = /data-ruta="([\w.]+)"/.exec(h)?.[1]; if (!ruta) continue;
      const texto = limpiar(/<b>([\s\S]*?)<\/b>/.exec(h)?.[1] || h);
      if (/type="checkbox"/.test(h)) controles.push({ ruta, tipo: 'bool', texto });
      else if (/type="range"/.test(h)) controles.push({ ruta, tipo: 'rango', texto, min: +/min="([\d.]+)"/.exec(h)[1], max: +/max="([\d.]+)"/.exec(h)[1], paso: +(/step="([\d.]+)"/.exec(h)?.[1] || 1) });
      else if (/<select/.test(h)) controles.push({ ruta, tipo: 'opciones', texto, numero: /data-num/.test(h), opciones: [...h.matchAll(/<option(?: value="([^"]*)")?>([^<]*)<\/option>/g)].map((o) => ({ v: o[1] ?? o[2], t: o[2] })) });
      else if (/type="time"/.test(h)) controles.push({ ruta, tipo: 'hora', texto: limpiar(h) || ruta });
    }
    // horas sueltas (fuera de un <label>), como "de [..] a [..]" del no molestar
    const sinLabels = c.replace(/<label[\s\S]*?<\/label>/g, '');
    for (const m of sinLabels.matchAll(/<input[^>]*type="time"[^>]*data-ruta="([\w.]+)"/g)) controles.push({ ruta: m[1], tipo: 'hora', texto: /desde$/.test(m[1]) ? 'Desde' : /hasta$/.test(m[1]) ? 'Hasta' : m[1] });
    if (controles.length) cajas.push({ titulo, controles });
  }
  return cajas;
}
const pestana = (html, id) => { const ini = html.indexOf(`<section id="tab-${id}"`); return html.slice(ini, html.indexOf('</section>', ini)); };

function leer(html) {
  const tab = pestana(html, 'ajustes');
  const chips = {}; for (const m of tab.matchAll(/<button data-grupo="(\w+)"[^>]*>([^<]+)<\/button>/g)) chips[m[1]] = m[2].trim();
  const grupos = [];
  for (const g of tab.split('<div class="grupo').slice(1)) {
    const id = /data-grupo="(\w+)"/.exec(g)?.[1]; if (!id) continue;
    const cajas = cajasDe(g);
    if (cajas.length) grupos.push({ id, nombre: chips[id] || id, cajas });
  }
  return grupos;
}
// la pestaña Mi compu: escritorio con vida y ordenar Descargas (el modo gaming tiene su propia pantalla)
const leerCompu = (html) => { const cajas = cajasDe(pestana(html, 'compu'), (t) => /gaming/i.test(t)); return cajas.length ? [{ id: 'escritorio', nombre: '🖥️ Escritorio con vida', cajas }] : []; };
// la pestaña Recordatorios: agua, estirar, pomodoro y las casillas de fechas (el calendario de Google lleva una dirección: sigue en la lista clásica)
const leerRecordatorios = (html) => cajasDe(pestana(html, 'recordatorios'), (t) => /Google/.test(t));

module.exports = { leer, leerRecordatorios, leerCompu };
