// Búsqueda ligera de la tienda (D10): sin modelo, sin descargas, sin peso extra.
// Etiquetas/sinónimos por pieza + sin acentos + tolera typos (Damerau-Levenshtein) + prefijos + por categoría.
// Módulo puro: lo usa cuarto.js en la casita y lo prueban las pruebas en Node.

export const SIN_RELLENO = new Set('algo para un una unos unas de del el la las los lo que quiero quisiera busco buscar necesito con mi mis tu en y o a al por poner tener donde sirve sirven cosa cosas mueble muebles hay tienes algun alguna ver mostrar mas'.split(' '));

// Etiquetas por pieza: lo que la gente diría para pedirla (el nombre y la categoría ya cuentan solos).
export const ETIQUETAS = {
  tapete: 'alfombra piso suelo pies decoracion', cama: 'dormir duerme duermen dormitorio sueno siesta descansar colchon acostarse noche almohada', cojin: 'almohada suave sentarse comodo dormir almohadon',
  sillon: 'sofa sentarse comodo descansar ver tele relajarse relajar', lampara: 'luz luces iluminar alumbrar prender foco noche', planta: 'maceta verde hojas naturaleza decorar',
  mesita: 'mesa chica apoyo sostener cosas', repisa: 'estante estanteria pared colgar guardar', cuadro: 'pintura foto imagen pared colgar arte decorar',
  tocador: 'espejo maquillaje peinar peinarse arreglarse', caballete: 'pintar pintura dibujar arte lienzo cuadro', florero: 'flores ramo jarron decoracion planta', nido: 'pajaro pajaros huevos huevitos aves bebe cuna', closet: 'ropero armario guardar ropa', buro: 'mesa de noche cajon guardar velador',
  timbre: 'timbre puerta llamar', cajaAdopcion: 'caja cajita adoptar adopcion mascota companero nuevo', corchoNotas: 'corcho notas recados papelitos pegar', baulJuguetes: 'baul juguetes pelota camita comedero cofre', puertaExterior: 'puerta salida afuera escritorio', compugrande: 'computadora compu escritorio pantalla monitor memoria', cargadorpila: 'cargador bateria pila enchufe energia', termometro: 'termometro temperatura calor calorcito repisa',
  estanteTienda: 'tienda estante repisa vitrina productos', mostrador: 'tienda vender comprar caja registradora vendedor atender mostrador', tele: 'television pantalla ver peliculas series entretenimiento', librero: 'libros leer biblioteca estante lectura guardar', mesacentro: 'mesa sala centro cafe',
  espejo: 'verse reflejo mirarse', reloj: 'hora tiempo horas', guirnalda: 'fiesta adorno colgar decorar', pecera: 'peces pez acuario agua pescados nadar mascota',
  jarron: 'florero flores adorno', plantita: 'maceta verde flor suculenta',
  refri: 'refrigerador nevera frio comida guardar helado', estufa: 'cocinar preparar cena cenar almuerzo cocina fuego quemador comida hervir', mesa: 'comer comedor cenar desayunar', silla: 'sentarse asiento comer',
  horno: 'hornear preparar cena galletas pastel pan cocinar', alacena: 'despensa guardar comida gabinete', taza: 'cafe te beber bebida', pastel: 'postre dulce cumpleanos torta',
  consola: 'videojuegos jugar gamer play control', pantalla: 'monitor jugar gamer computadora', arcade: 'maquinita videojuegos jugar retro', puf: 'sentarse asiento comodo relajarse',
  escritorio: 'trabajar computadora estudiar tarea mesa', 'silla-gamer': 'sentarse jugar escritorio asiento', neon: 'luz letrero brillar luces noche', poster: 'cartel pared decorar', control: 'joystick mando jugar videojuegos',
  parcela: 'huerto sembrar cultivar plantar verduras cosechar tierra', estanque: 'agua rana lago laguna ranita charco pecera', columpio: 'jugar balancear mecerse parque',
  banca: 'banco sentarse descansar parque', arbol: 'sombra arbol hojas manzanas naturaleza', espantapajaros: 'huerto cultivo pajaros', flores: 'jardin flor ramo petalos',
  regadera: 'regar agua plantas', fuente: 'agua chorro estanque', casapajaros: 'pajaro aves comedero casita', 
  inodoro: 'bano wc taza excusado retrete sanitario', lavabo: 'lavamanos bano lavar manos dientes agua', champu: 'shampoo cabello pelo bano banarse', jabon: 'lavar manos bano burbujas', cepillos: 'cepillo dientes boca lavarse bano', garrafon: 'agua beber tomar sed dispensador cocina bidon',
  cajonera: 'comoda cajones ropa guardar recamara', perchero: 'colgador gancho abrigos ropa sombreros recamara', camagrande: 'cama grande king matrimonial dormir descansar recamara colchon',
  ventiladorTecho: 'abanico aire fresco calor clima climatizacion aspas', ventiladorPie: 'abanico aire fresco calor clima climatizacion parado torre', ventiladorPared: 'abanico aire fresco calor clima climatizacion colgar',
  minisplit: 'aire acondicionado clima climatizacion frio calor fresco', asador: 'parrilla carne asada carbon brasas humo barbacoa terraza comida', mesaterraza: 'picnic comedor exterior bancas comer carne asada terraza', deck: 'tarima piso madera terraza patio tablas',
  tina: 'banera banarse agua espuma spa relajarse relajar', ducha: 'banarse agua regadera', sauna: 'vapor calor relajarse relajar', banquito: 'sentarse spa', velas: 'luz relajar aroma fuego',
  toallero: 'toallas colgar bano', toallas: 'secarse bano', piedras: 'zen masaje relajar', bambu: 'zen planta relajar', tapetito: 'alfombra bano pies', patito: 'hule bano agua juguete tina', orquidea: 'flor estante planta vela spa', toallagancho: 'secarse bano gancho',
  'arbol-navidad': 'navidad pino adorno diciembre regalos', calcetin: 'navidad media chimenea', 'muneco-nieve': 'navidad nieve invierno frio', regalos: 'navidad cumpleanos paquetes sorpresa',
  'luces-navidad': 'navidad foquitos luces', 'calabaza-tallada': 'halloween calabaza miedo octubre', telarana: 'halloween arana miedo', fantasma: 'halloween miedo susto',
  caldero: 'halloween bruja pocion', ofrenda: 'muertos dia de muertos altar', 'papel-picado': 'muertos fiesta mexico adorno', 'corazon-gigante': 'san valentin amor romantico',
  osito: 'peluche oso amor regalo', 'globos-corazon': 'san valentin amor fiesta', tulipanes: 'primavera flores', cometa: 'papalote volar viento primavera', picnic: 'comer parque canasta manta',
  sombrilla: 'sol playa verano sombra', chapoteadero: 'alberca piscina agua verano nadar', 'tabla-surf': 'playa verano olas', hojas: 'otono hojarasca', 'cesta-manzanas': 'otono manzanas fruta canasta',
  arbusto: 'seto setos planta verde jardin cerca hojas', 'pecera-mediana': 'peces pez acuario agua pescados nadar mascota', 'pecera-grande': 'peces pez acuario agua pescados nadar mascota enorme',
  foquitos: 'luces luz guirnalda iluminar foquito noche', farolito: 'luz linterna iluminar noche faro', candelabro: 'velas luz elegante iluminar', aplique: 'luz lampara de pared iluminar foco noche', foco: 'luz reflector de pared iluminar spot lampara noche',
  cocineta: 'cocina cocinar mueble fregadero', isla: 'cocina barra mesa cocinar', taburete: 'sentarse banco cocina', microondas: 'calentar comida recalentar', cafetera: 'cafe bebida desayuno', campana: 'extractor humo cocina', frutero: 'fruta manzanas platano comer',
};

// Frases completas que no se resuelven palabra por palabra: «algo para dormir» → cama.
export const FRASES = { 'dormir': ['cama', 'cojin', 'nido'], 'sentarme': ['sillon', 'silla', 'banca', 'puf'], 'jugar': ['consola', 'arcade', 'columpio'] };

export const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ñ/g, 'n').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
export const palabras = (s) => norm(s).split(' ').filter(Boolean);

// Damerau-Levenshtein con tope: devuelve el tope+1 si ya se pasó (rápido para palabras cortas).
export function distancia(a, b, tope = 2) {
  if (a === b) return 0; if (Math.abs(a.length - b.length) > tope) return tope + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
const tolera = (len) => (len <= 2 ? 0 : len <= 6 ? 1 : 2);   // en palabras de 3 letras solo si empiezan igual (lus → luz)
const singular = (w) => (w.length > 4 && w.endsWith('es') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);

// Puntos de una palabra de la consulta contra las palabras de una pieza.
function puntosPalabra(q, campo) {
  let mejor = 0;
  for (const w of campo.palabras) {
    let p = 0;
    if (w === q || singular(w) === singular(q)) p = 1;
    else if (q.length >= 3 && (w.startsWith(q) || (w.length >= 4 && q.startsWith(w)))) p = .8;
    else { const m = Math.min(q.length, w.length), t = tolera(m); if (t && (m > 3 || q[0] === w[0]) && distancia(q, w, t) <= t) p = .6; }
    if (p > mejor) mejor = p;
  }
  return mejor * campo.peso;
}

// Prepara el índice una vez: [{tipo, nombre:{palabras,peso}, etiquetas, cat}].
export function indexar(piezas, temporadas = {}, etiquetas = ETIQUETAS) {
  return Object.entries(piezas).map(([tipo, p]) => ({
    tipo, cat: p.cat,
    campos: [
      { palabras: palabras(p.nombre), peso: 3 },
      { palabras: palabras(etiquetas[tipo] || ''), peso: 2 },
      { palabras: palabras(tipo.replace(/-/g, ' ')), peso: 2 },
      { palabras: palabras((p.cat || '') + ' ' + (p.temporada ? (temporadas[p.temporada]?.nombre || p.temporada) : '')), peso: 1.2 },
    ],
  }));
}

// Devuelve los tipos que casan, del mejor al peor. `cat` ('todo' o una categoría) acota. Sin consulta → null (sin filtro).
export function buscar(indice, consulta, cat = 'todo') {
  const qs = palabras(consulta).filter((w) => !SIN_RELLENO.has(w));
  if (!qs.length) return null;
  const extra = new Set(qs.flatMap((q) => FRASES[q] || []));
  const res = [];
  for (const it of indice) {
    if (cat !== 'todo' && it.cat !== cat) continue;
    let total = 0, casadas = 0;
    for (const q of qs) {
      const p = Math.max(...it.campos.map((c) => puntosPalabra(q, c)));
      if (p > 0) { casadas++; total += p; }
    }
    if (extra.has(it.tipo)) { total += 2; casadas = Math.max(casadas, 1); }
    if (!casadas) continue;
    // si hay varias palabras, premia que casen todas (pero basta con una)
    res.push({ tipo: it.tipo, puntos: total + (casadas === qs.length ? 1 : 0) });
  }
  return res.sort((a, b) => b.puntos - a.puntos).map((r) => r.tipo);
}
