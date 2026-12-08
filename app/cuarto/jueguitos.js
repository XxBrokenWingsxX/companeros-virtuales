// 4.7 (ajuste casa.jueguitos): jueguitos inventados para la tele y el monitor, en un lienzo chiquito.
// Todo se calcula con t (segundos): sin estado, sin imágenes y sin juegos de nadie más.
export const ANCHO = 128, ALTO = 72;

const marco = (x, fondo) => { x.fillStyle = fondo; x.fillRect(0, 0, ANCHO, ALTO); };
const cuadro = (x, color, a, b, w, h = w) => { x.fillStyle = color; x.fillRect(Math.round(a), Math.round(b), w, h); };
const vaiven = (v, max) => { const k = v % (max * 2); return k < max ? k : max * 2 - k; };   // rebota entre 0 y max
const puntos = (x, n) => { x.fillStyle = '#ffffff'; x.font = '9px monospace'; x.fillText(String(Math.floor(n)).padStart(4, '0'), 100, 10); };

// un cubito que corre y brinca piedras
function saltarin(x, t) {
  marco(x, '#8fd8ff');
  cuadro(x, '#fff3b8', 14, 8, 12);
  cuadro(x, '#6dbf5b', 0, 56, ANCHO, 16);
  for (let i = 0; i < 9; i++) cuadro(x, '#4f9c48', (i * 16 - t * 40 % 16), 56, 8, 3);
  const piedra = 140 - (t * 40) % 160;
  cuadro(x, '#6b6672', piedra, 48, 8);
  const cerca = piedra - 28, salto = Math.abs(cerca) < 18 ? (1 - (cerca / 18) ** 2) * 20 : 0;
  cuadro(x, '#ff6b8b', 26, 46 - salto, 10);
  cuadro(x, '#2d2438', 32, 48 - salto, 2);
  puntos(x, t * 10);
}
// una navecita que junta estrellas
function estrellas(x, t) {
  marco(x, '#241c45');
  for (let i = 0; i < 20; i++) cuadro(x, '#8f86c8', (i * 37) % ANCHO, (i * 23 + t * (12 + i % 3 * 9)) % ALTO, 1);
  const nave = 56 + Math.sin(t * 1.7) * 44;
  for (let i = 0; i < 3; i++) {
    const k = (t * .6 + i / 3) % 1;
    cuadro(x, '#ffd23f', 56 + Math.sin((t - k + 1 + i / 3) * 1.7) * 44 + 3, k * 62, 5);
  }
  cuadro(x, '#6dd5ff', nave, 62, 12, 5); cuadro(x, '#ffffff', nave + 4, 57, 4, 5); cuadro(x, '#ff9a3c', nave + 4, 67, 4, 3);
  puntos(x, t * 3);
}
// pelotita contra una pared de bloques
function bloques(x, t) {
  marco(x, '#2d2438');
  const colores = ['#ff6b8b', '#ffd23f', '#3ecf8e'], rotos = Math.floor(t * 2) % 21;
  for (let i = rotos; i < 21; i++) cuadro(x, colores[Math.floor(i / 7)], 5 + (i % 7) * 17, 14 + Math.floor(i / 7) * 7, 15, 5);
  const bx = vaiven(t * 53, ANCHO - 4), by = 36 + vaiven(t * 37, 27);
  cuadro(x, '#ffffff', bx, by, 4);
  cuadro(x, '#7fd0ff', Math.max(0, Math.min(ANCHO - 24, bx - 10)), 67, 24, 3);
  puntos(x, rotos * 10);
}

const JUEGOS = [saltarin, estrellas, bloques];
export const pintarJueguito = (x, i, t) => JUEGOS[i % JUEGOS.length](x, t);
