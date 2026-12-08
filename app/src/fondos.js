// Fondos de ventana: qué se puede guardar o recibir de otra compu. Sin Electron ni disco (lo usan casa, visitas y la mezcla).
const ESCENAS = ['sol', 'jardin', 'colina'];
// cada imagen <= 60 KB; todas juntas con tope para no inflar vida.json y que la sincronización quepa en un mensaje de red (512 KB)
const MAX_IMAGEN = 82000, MAX_IMAGENES = 350000;
const IMAGEN = /^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo|webp;base64,UklGR)[A-Za-z0-9+/]*={0,2}$/;
const esImagen = (s) => typeof s === 'string' && s.length <= MAX_IMAGEN && IMAGEN.test(s);
// solo los campos válidos de una ventana; sin `fondo` = nunca se eligió (o la guardó una versión anterior)
function fondoDe(v) {
  if (v?.fondo === 'imagen') return esImagen(v.img) ? { fondo: 'imagen', img: v.img } : {};
  return v?.fondo === 'ninguno' || ESCENAS.includes(v?.fondo) ? { fondo: v.fondo } : {};
}

module.exports = { ESCENAS, MAX_IMAGEN, MAX_IMAGENES, esImagen, fondoDe };
