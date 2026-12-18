// Cómo se llama cada prenda en el panel (para dejar quitar cualquiera). Si sale una prenda nueva sin nombre, se muestra con su clave.
export const NOMBRES_ROPA = {
  moño: '🎀 Moño', gorrito: '🧶 Gorrito', lentes: '👓 Lentes', bufanda: '🧣 Bufanda', bufandaGruesa: '🧣 Bufanda gruesa (frío)', bufandaFina: '🧣 Bufanda fina (fresquito)',
  gorroLana: '🧢 Gorro de lana (frío)', gorroLluvia: '🌧️ Gorro de lluvia', paraguas: '☂️ Paraguas', sombreroPaja: '👒 Sombrero de paja (calor)',
  lentesSol: '🕶️ Lentes de sol', gorra: '🧢 Gorra (sol)', visera: '🧢 Visera (sol)', sombrilla: '⛱️ Sombrilla (sol)',
  santa: '🎅 Gorro de Santa', fiesta: '🥳 Gorro de fiesta', bruja: '🧙 Sombrero de bruja', flor: '🌼 Flor', corazon: '💕 Corazones', sombrero: '🤠 Sombrero',
  gorroDormir: '😴 Gorro de dormir', corona: '👑 Corona', capita: '🦸 Capita', alitas: '🪽 Alitas', aureola: '😇 Aureola',
  orejitasGato: '🐱 Orejitas de gato', floresPelo: '🌸 Flores en el pelo', pomPom: '🧶 Pompón', pantuflas: '🥿 Pantuflas', bata: '🥋 Bata', sombreroJardinero: '👒 Sombrero de jardinero', azada: '⛏️ Azada', trinche: '🔱 Trinche', ninguno: '🚫 Nada',
};
export const nombreRopa = (k) => NOMBRES_ROPA[k] || k;
// lo que se puede elegir a mano, un hueco para cada parte (igual que src/ajustes.js; lo revisa pasos-casa-closet.js)
export const HUECOS = {
  accesorio: ['ninguno', 'moño', 'gorrito', 'lentes', 'bufanda', 'orejitasGato', 'sombreroJardinero', 'floresPelo', 'pomPom'],
  cuerpo: ['ninguno', 'bata'],
  pies: ['ninguno', 'pantuflas'],
};
// su ropa + su premio, menos lo quitado (la corona no va encima de otro sombrero)
const SOMBREROS = ['gorrito', 'sombreroJardinero'];
export const ropaDe = (m) => [...new Set([m.accesorio, m.cuerpo, m.pies, m.premio === 'corona' && SOMBREROS.includes(m.accesorio) ? null : m.premio])]
  .filter((x) => x && x !== 'ninguno' && !(m.quitar || []).includes(x)).join('+') || 'ninguno';
