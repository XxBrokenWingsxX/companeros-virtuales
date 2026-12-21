// Barrita no diegética de la casita (4.30.0). Lógica pura, sin Electron ni pantalla. Datos: cuarto/barrita.json.
// estado = { escondidos, noMolestar, galletas, buzonNuevos } (lo que manda main en datosCuarto).
// Devuelve lo que la casita dibuja: [{ id, tipo, texto, activo, accion?, aviso?, abre? }]. Sin mensajes sin leer, la insignia no sale.
export function items(datos, estado = {}) {
  const r = [];
  for (const it of datos.items) {
    const on = it.alterna ? !!estado[it.alterna.campo] : false;
    if (it.tipo === 'insignia') { const n = estado[it.campo] || 0; if (n > 0) r.push({ id: it.id, tipo: it.tipo, texto: `${it.emoji} ${n}`, titulo: `${n} ${it.nombre.toLowerCase()}`, abre: it.abre }); continue; }
    if (it.tipo === 'dato') { r.push({ id: it.id, tipo: it.tipo, texto: `${it.emoji} ${estado[it.campo] || 0}`, titulo: it.nombre }); continue; }
    r.push({ id: it.id, tipo: it.tipo, texto: `${on && it.alterna.emoji ? it.alterna.emoji : it.emoji}`, titulo: on ? it.alterna.nombre : it.nombre, activo: on, accion: it.accion, valor: it.id === 'esconder' ? !on : undefined, aviso: it.aviso });
  }
  return r;
}
// mostrar solo en el mundo único, con el ajuste prendido y sin estar de visita
export const visible = ({ mundo, barrita, visita }) => mundo === 'unico' && barrita !== false && !visita;
