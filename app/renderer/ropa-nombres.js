// Cómo se llama cada prenda en el panel (para dejar quitar cualquiera). Si sale una prenda nueva sin nombre, se muestra con su clave.
export const NOMBRES_ROPA = {
  moño: '🎀 Moño', gorrito: '🧶 Gorrito', lentes: '👓 Lentes', bufanda: '🧣 Bufanda', bufandaGruesa: '🧣 Bufanda gruesa (frío)', bufandaFina: '🧣 Bufanda fina (fresquito)',
  gorroLana: '🧢 Gorro de lana (frío)', gorroLluvia: '🌧️ Gorro de lluvia', paraguas: '☂️ Paraguas', sombreroPaja: '👒 Sombrero de paja (calor)',
  lentesSol: '🕶️ Lentes de sol', gorra: '🧢 Gorra (sol)', visera: '🧢 Visera (sol)', sombrilla: '⛱️ Sombrilla (sol)',
  santa: '🎅 Gorro de Santa', fiesta: '🥳 Gorro de fiesta', bruja: '🧙 Sombrero de bruja', flor: '🌼 Flor', corazon: '💕 Corazones', sombrero: '🤠 Sombrero',
  gorroDormir: '😴 Gorro de dormir', corona: '👑 Corona', capita: '🦸 Capita', alitas: '🪽 Alitas', aureola: '😇 Aureola',
};
export const nombreRopa = (k) => NOMBRES_ROPA[k] || k;
