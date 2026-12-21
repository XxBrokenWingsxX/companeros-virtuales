// Menú lateral de la casita como "edición" (4.29.0). Lógica pura, sin Electron ni pantalla. Datos: cuarto/edicion.json.
// Modo edición = mundo único + «Comprar hablando» prendido: la Tienda deja de ser pestaña, se compra en el mostrador.
// Cualquier otro caso (mundo clásico, ajuste apagado) deja el menú como siempre.

// entrada: { mundo, comprarHablando } (como las manda main: estado.mundo, ajustesCasa.comprarHablando)
export function modoMenu(datos, { mundo, comprarHablando } = {}) {
  return mundo === 'unico' && comprarHablando !== false ? 'edicion' : 'clasico';
}

// { modo, titulo, pestanas: ids visibles en orden, inicial, baulVacio, irTienda }; pestanaActual = la que está abierta
export function menu(datos, entrada = {}, pestanaActual = null) {
  const modo = modoMenu(datos, entrada);
  const pestanas = datos.pestanas.filter((p) => modo === 'clasico' || p !== 'tienda');
  const inicial = datos.inicial[modo];
  return { modo, titulo: datos.titulo[modo], pestanas, inicial, actual: pestanas.includes(pestanaActual) ? pestanaActual : inicial, baulVacio: datos.baulVacio[modo], irTienda: modo === 'edicion' ? datos.irTienda : null };
}
