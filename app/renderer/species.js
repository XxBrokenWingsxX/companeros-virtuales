// Especies de mascotas. Todas son redonditas y gorditas a propósito: cuerpos grandes,
// panzas protagonistas y patitas cortas. Para crear una especie nueva basta con
// añadir una entrada aquí (colores, tamaño, tipo de orejas/cola y frases).
const SPECIES = {
  // Capi constructor: el castor de peluche de David, tal cual sale en sus videos low poly
  // (casco amarillo, tronquito con hojita, un dientote). El modelo está en personajes.js.
  capi: {
    nombre: 'Capi', is3d: true, w: 130, h: 165, speed: 55,
    body: '#B5642B', belly: '#D49A6A', dark: '#5E3426', inner: '#C99872', ears: 'round', tail: 'paddle', mouth: 'smile',
    frases: ['¿me das un abrazo?', 'aquí construyendo', '*mueve la colita*', 'este tronco es mío', 'hoy toca siesta larga'],
    caricia: '¡más, más! ♥',
  },
  // El escaneo real del peluche (assets/capi.glb), animado moviendo el modelo entero.
  capiScan: {
    nombre: 'Capi (escaneado)', is3d: true, scan: 'viejo', w: 170, h: 158, speed: 55,
    body: '#A86B3C', belly: '#E8C39E', dark: '#6B3F1E', inner: '#D9A07A', ears: 'round', tail: 'paddle', mouth: 'smile',
    low: {},
    frases: ['soy el original', 'suavecito de verdad', '*mueve la colita*'],
    caricia: '¡más, más! ♥',
  },
  // El escaneo nuevo de Capi (assets/capi-nuevo.glb): recortado, de frente y con su cola.
  capiScan2: {
    nombre: 'Capi (escaneo nuevo)', is3d: true, scan: 'nuevo', yawQuieto: 0.04, w: 170, h: 158, speed: 55,
    body: '#A86B3C', belly: '#E8C39E', dark: '#6B3F1E', inner: '#D9A07A', ears: 'round', tail: 'paddle', mouth: 'smile',
    low: {},
    frases: ['soy el nuevo', 'mírame de frente', '*mueve la colita*'],
    caricia: '¡más, más! ♥',
  },
  // Los peluches de David (de izq. a der. en su foto: Capi, Tibu, Salchicha, Calabaza,
  // el Pomposo, Guevito y Balli), en low poly (personajes.js). "andar": camina, brinca o nada.
  murloc: {
    nombre: 'Murlocito', is3d: true, w: 150, h: 145, speed: 70, andar: 'camina', yawAnda: 0.7,   // con 1.05 la lanza se ve en diagonal
    body: '#3AA2C6', belly: '#A6DCEB', dark: '#1F6A88', inner: '#9A3F1E', ears: null, tail: null, mouth: 'wide',
    frases: ['¡mrglglgl!', 'aaaughibbrgubugbugrguburgle!', 'mrrrggk', '¡mi lancita!', 'mglrmglmglmgl ♪'],
    caricia: '¡mrgl mrgl! ♥',
  },
  // 4.8: Mailo, el perrito manchado de la casa. Ladra quedito (sonidos.js: guau).
  mailo: {
    nombre: 'Mailo', is3d: true, w: 150, h: 130, speed: 70, andar: 'camina', yawQuieto: 0.7, ladra: 'guau',
    body: '#F4EFE6', belly: '#FFFFFF', dark: '#5A3A28', inner: '#E89AA0', ears: null, tail: null, mouth: 'smile',
    frases: ['¡guau!', '¡guau guau! ♥', '*mueve la colita*', '¿vamos a pasear?', '¿eso es una galleta?'],
    caricia: '¡guau! ♥',
  },
  tibu: {
    nombre: 'Tibu', is3d: true, w: 220, h: 95, speed: 75, andar: 'nada', largo: true, yawQuieto: 1.0,
    body: '#557F97', belly: '#EEE6DC', dark: '#2E4A5A', inner: '#EEE6DC', ears: null, tail: null, mouth: 'wide',
    frases: ['¿alguien dijo abrazo?', 'soy un tiburón suavecito', 'nado en el escritorio', 'ñam... ¿galletas?'],
    caricia: '¡glub glub! ♥',
  },
  zana: {
    nombre: 'Salchicha', is3d: true, w: 110, h: 165, speed: 60, andar: 'brinca',
    body: '#FF6D12', belly: '#FF8A3D', dark: '#B84A08', inner: '#7A4A2C', ears: null, tail: null, mouth: 'smile',
    frases: ['¡vivo en una zanahoria!', '¿y si me como mi casa?', 'calientito aquí adentro', 'crunch crunch'],
    caricia: '¡jiji, cosquillas! ♥',
  },
  cala: {
    nombre: 'Calabaza', is3d: true, w: 150, h: 105, speed: 50, andar: 'brinca',
    body: '#FF7A1A', belly: '#FF9A4A', dark: '#C2470F', inner: '#6E4426', ears: null, tail: null, mouth: 'smile',
    frases: ['soy redondita y feliz', '¿ya es otoño?', 'huelo a pay', 'rodando voy'],
    caricia: '¡ay, qué rico! ♥',
  },
  flan: {
    nombre: 'El Pomposo', is3d: true, w: 140, h: 130, speed: 55, andar: 'camina',
    body: '#FFE07A', belly: '#FFEAA0', dark: '#C9A43A', inner: '#6B3A22', ears: 'round', tail: null, mouth: 'smile',
    frases: ['¿pudín? ¿dónde?', 'mi boina es mi orgullo', 'qué sueñito', 'soy pura panza ♥'],
    caricia: '¡guau guau! ♥',
  },
  yemita: {
    nombre: 'Guevito', is3d: true, w: 170, h: 62, speed: 45, andar: 'brinca',
    body: '#FFD52E', belly: '#F3F1EC', dark: '#C99A10', inner: '#F3F1EC', ears: null, tail: null, mouth: 'smile',
    frases: ['¡buenos días!', 'estoy bien estrellado', 'mi yemita y yo', 'sunny side up ☀'],
    caricia: '¡qué tierno! ♥',
  },
  bolita: {
    nombre: 'Balli', is3d: true, w: 80, h: 72, speed: 50, andar: 'brinca',
    body: '#22B5D6', belly: '#ECE0C4', dark: '#14788F', inner: '#ECE0C4', ears: null, tail: null, mouth: 'smile',
    frases: ['¡soy Balli!', 'chiquita pero valiente', 'blub blub', '¡llévame contigo!'],
    caricia: '¡blub! ♥',
  },
  // Serpi: serpiente de maíz bebé, verde menta, lisita con panza crema. Repta haciendo una S.
  serpi: {
    nombre: 'Serpi', is3d: true, w: 120, h: 40, speed: 48, andar: 'repta', largo: true, yawQuieto: 1.15,
    body: '#9FE3C3', belly: '#F7F3DF', dark: '#6FB898', inner: '#F3EFE4', ears: null, tail: null, mouth: 'smile',
    frases: ['sssalu2 ♥', '¿me das un abracito? sss', 'soy larguita y apapachable', 'sssiesta time', '¡sss-sorpresa!'],
    caricia: '¡sssí, ahí! ♥',
  },
};

const FRASES = {
  arrastre: ['¡bájame!', '¡wiii!', '¡ay, ay, ay!', '¡que me mareo!'],
  despertar: ['¡qué buena siesta!', '*bosteza*', '¿eh? ¿qué pasó?'],
  dormir: ['zzz...', 'buenas noches', '*ronca bajito*'],
  saludo: ['¡hola!', '¿jugamos?', '¡qué bonita panza!', '¿compartimos snack?', '¿viste eso?'],
  respuesta: ['¡claro!', 'jeje', '¡la tuya también!', '¡sí, sí!', 'obvio'],
  panzazo: ['¡panzazo!', '¡boing!', '¡choca esa panza!'],
  aplastado: ['¡uf!', '¡oye!', 'soy un trampolín, ok'],
  mareo: ['@_@', 'todo da vueltas...'],
};

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Modelos propios (.glb que la dueña cargó desde Ajustes): cada uno es una especie 'ext_<id>' que se dibuja como un escaneo.
// Se llama al arrancar y cada vez que cambia la lista; con la lista vacía se quitan todas.
function registrarModelosExternos(lista) {
  const ids = new Set((lista || []).map((m) => 'ext_' + m.id));
  for (const k of Object.keys(SPECIES)) if (k.startsWith('ext_') && !ids.has(k)) delete SPECIES[k];
  for (const m of lista || []) {
    const c = m.colores || {};
    SPECIES['ext_' + m.id] = {
      ...(SPECIES['ext_' + m.id] || {}),
      nombre: m.nombre, is3d: true, ext: true, sprite: m.tipo === 'sprite', hoja: m.hoja || null, scan: 'ext:' + m.id, giro: m.giro || 0, cabezaFrac: m.cabezaFrac || 0.5,
      w: Math.round((m.alto || 170) * (m.tipo === 'sprite' ? (m.aspecto || 0.7) : 0.7)), h: m.alto || 170, speed: 55, andar: 'camina',
      body: c.body || '#C9A27A', belly: c.belly || '#F1D8BD', dark: c.dark || '#6B4B34', inner: '#F1D8BD', ears: null, tail: null, mouth: 'smile', low: {},
      frases: m.frases || ['¡hola!', 'aquí andamos', '¿qué hacemos hoy?', '*saluda con la mano*'],
      caricia: '¡jiji! ♥',
    };
  }
}

// "const" no cuelga de globalThis: lo exponemos para los módulos (escena3d lee giro y sprite de aquí)
globalThis.SPECIES = SPECIES;
