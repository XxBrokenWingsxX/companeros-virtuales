// Acciones de la zona «álbum» de la Sala de recuerdos (4.38: sacado de main.js, sin Electron: shell y rutas llegan por dep).
// dep: { A, fs, path, shell, carpetaAlbum, listaAlbum, guardarPNG, anual }
const crear = (d) => ({
  lista: () => ({ fotos: d.listaAlbum() }),
  // "tu año con los compas" (mismo cálculo que la lista clásica)
  anual: () => (d.A().fechas?.albumAnual === false ? { apagado: true } : d.anual.album(new Date().getFullYear(), d.A().mascotas.map(({ id, nombre }) => ({ id, nombre })))),
  borrar(nombre) { try { d.fs.unlinkSync(d.path.join(d.carpetaAlbum(), d.path.basename(String(nombre)))); } catch {} return { fotos: d.listaAlbum() }; },
  abrir() { d.fs.mkdirSync(d.carpetaAlbum(), { recursive: true }); d.shell.openPath(d.carpetaAlbum()); return { ok: true }; },
  // stickers de los compas (la casita dibuja las imágenes; aquí solo se guardan)
  stickers(lista) {
    const ok = (Array.isArray(lista) ? lista : []).slice(0, 20).filter((x) => x && typeof x.nombre === 'string' && typeof x.dataURL === 'string' && x.dataURL.startsWith('data:image/png'));
    if (!ok.length) return { error: 'No hay compas para hacerles sticker.' };
    const dir = d.path.join(d.carpetaAlbum(), 'Stickers');
    for (const x of ok) d.guardarPNG(dir, `${x.nombre.replace(/[<>:"/\\|?*]/g, '_')}.png`, x.dataURL);
    d.shell.openPath(dir); return { ok: true, n: ok.length };
  },
});
module.exports = { crear };
