// Logros (4.11): insignias con premio de galletas. Todo vive en vida.logros = { n: {contadores}, hechos: {id: fecha}, vistos: {clave: {valor: 1}} }.
// Este módulo no toca Electron: recibe la vida, cómo guardar, cómo pagar el premio y cómo avisar.
const LOGROS = [
  { id: 'primerSpa', emoji: '🛁', nombre: 'Primer spa', texto: 'Dales un baño de burbujas', clave: 'spa', meta: 1, premio: 10 },
  { id: 'spa20', emoji: '🫧', nombre: 'Rey del relax', texto: '20 baños de burbujas', clave: 'spa', meta: 20, premio: 80 },
  { id: 'primeraCosecha', emoji: '🌱', nombre: 'Manitas verdes', texto: 'Cosecha por primera vez', clave: 'cosechas', meta: 1, premio: 8 },
  { id: 'cosechas100', emoji: '🥕', nombre: '100 cosechas', texto: 'Cosecha 100 veces', clave: 'cosechas', meta: 100, premio: 150 },
  { id: 'cuatroEstaciones', emoji: '🍂', nombre: 'Las cuatro estaciones', texto: 'Cosecha una planta de cada estación', clave: 'estacionales', meta: 4, premio: 120 },
  { id: 'primerPlatillo', emoji: '🍳', nombre: 'Primer platillo', texto: 'Cocina algo con ingredientes del huerto', clave: 'platillos', meta: 1, premio: 15 },
  { id: 'chef', emoji: '👨‍🍳', nombre: 'Chef del huerto', texto: 'Cocina 25 platillos', clave: 'platillos', meta: 25, premio: 120 },
  { id: 'recetario', emoji: '📖', nombre: 'Recetario completo', texto: 'Cocina 5 platillos distintos', clave: 'distintos', meta: 5, premio: 60 },
  { id: 'horneadas10', emoji: '🥧', nombre: 'Panadero', texto: 'Hornea 10 veces', clave: 'horneadas', meta: 10, premio: 40 },
  { id: 'chambas5', emoji: '💼', nombre: 'Compas trabajadores', texto: '5 chambas', clave: 'chambas', meta: 5, premio: 30 },
  { id: 'juegos20', emoji: '🎮', nombre: 'Día de juegos', texto: 'Juega 20 veces con ellos', clave: 'juegos', meta: 20, premio: 40 },
  { id: 'pomodoros10', emoji: '🍅', nombre: 'Enfocados', texto: '10 pomodoros', clave: 'pomodoros', meta: 10, premio: 50 },
  { id: 'visita', emoji: '🚪', nombre: 'De visita', texto: 'Visita (o recibe) a otra compu', clave: 'visitas', meta: 1, premio: 20 },
  { id: 'primerAmigo', emoji: '💛', nombre: 'Primeros amigos', texto: 'Que dos compas lleguen a ser amigos', clave: 'amigos', meta: 1, premio: 20 },
  { id: 'mejoresAmigos', emoji: '💞', nombre: 'Mejores amigos', texto: 'Que dos compas lleguen a ser mejores amigos', clave: 'mejores', meta: 1, premio: 40 },
  { id: 'inseparables', emoji: '💖', nombre: 'Inseparables', texto: 'Que dos compas sean inseparables', clave: 'inseparables', meta: 1, premio: 80 },
];
const POR_ID = Object.fromEntries(LOGROS.map((l) => [l.id, l]));

function crearLogros({ vida, guardar = () => {}, premiar = () => {}, avisar = () => {}, activo = () => true, ahora = () => new Date() }) {
  const datos = () => { const v = vida(); const l = (v.logros ||= {}); l.n ||= {}; l.hechos ||= {}; l.vistos ||= {}; return l; };
  function revisar(clave) {
    const l = datos(), nuevos = [];
    for (const g of LOGROS) {
      if (g.clave !== clave || l.hechos[g.id] || (l.n[clave] || 0) < g.meta) continue;
      l.hechos[g.id] = ahora().toISOString().slice(0, 10);
      premiar(g.premio, g);
      avisar(`🏆 ¡Logro: ${g.nombre}! +${g.premio} 🍪`);
      nuevos.push(g.id);
    }
    if (nuevos.length) guardar();
    return nuevos;
  }
  return {
    // suma al contador (no hace nada si los logros están apagados)
    contar(clave, n = 1) { if (!activo()) return []; const l = datos(); l.n[clave] = (l.n[clave] || 0) + n; return revisar(clave); },
    // pone el contador en un valor (nunca baja), para cosas que se calculan: amistades
    fijar(clave, valor) { if (!activo()) return []; const l = datos(); if (valor <= (l.n[clave] || 0)) return []; l.n[clave] = valor; return revisar(clave); },
    // cuenta valores distintos (platillos distintos, plantas de estación distintas)
    marcar(clave, id, contadorEn = clave) {
      if (!activo()) return [];
      const l = datos(), v = (l.vistos[clave] ||= {});
      if (v[id]) return [];
      v[id] = 1; l.n[contadorEn] = Object.keys(v).length; return revisar(contadorEn);
    },
    lista() { const l = datos(); return LOGROS.map((g) => ({ ...g, n: Math.min(g.meta, l.n[g.clave] || 0), hecho: l.hechos[g.id] || null })); },
  };
}

module.exports = { LOGROS, POR_ID, crearLogros };
