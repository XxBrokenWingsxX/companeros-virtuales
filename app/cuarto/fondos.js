// Lo que se ve detrás de las ventanas: escenas animadas, imágenes subidas y el lienzo para dibujar.
export const FONDOS = { ninguno: '🚫 Sin fondo', sol: '☀️ Cielo con sol', jardin: '🌷 Jardín', colina: '⛰️ Colina' };
const TOPE = 80000;   // caracteres del data URL (~60 KB); src/fondos.js rechaza lo que pase de ahí

const disco = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
function cielo(g, W, H, noche, arriba, abajo) {
  const d = g.createLinearGradient(0, 0, 0, H); d.addColorStop(0, noche ? '#0d1438' : arriba); d.addColorStop(1, noche ? '#2b3a72' : abajo);
  g.fillStyle = d; g.fillRect(0, 0, W, H);
}
function estrellas(g, W, H, t) { for (let i = 0; i < 18; i++) disco(g, (i * 47 + 13) % W, (i * 29 + 7) % (H * .6), 1 + Math.max(0, Math.sin(t * 2 + i)), '#fff'); }
function astro(g, x, y, noche, t) {
  if (noche) { disco(g, x, y, 17, '#fff5c0'); disco(g, x + 8, y - 5, 14, '#131b44'); return; }
  g.strokeStyle = '#ffd23f'; g.lineWidth = 4;
  for (let i = 0; i < 8; i++) { const a = t * .3 + i * Math.PI / 4; g.beginPath(); g.moveTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22); g.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30); g.stroke(); }
  disco(g, x, y, 18, '#ffd23f');
}
function nube(g, W, x, y, noche, t) {
  const p = (x + t * 7) % (W + 80) - 40, c = noche ? '#4a5794' : '#fff';
  disco(g, p, y, 11, c); disco(g, p + 13, y - 6, 14, c); disco(g, p + 28, y, 11, c);
}
function loma(g, W, H, cx, cy, r, color) { g.fillStyle = color; g.beginPath(); g.ellipse(cx, cy, r, r * .6, 0, 0, 7); g.fill(); }
const ESCENAS = {
  sol(g, W, H, t, noche) {
    cielo(g, W, H, noche, '#5bb8f5', '#cdeeff'); if (noche) estrellas(g, W, H, t);
    astro(g, W * .7, H * .3, noche, t); nube(g, W, 10, H * .45, noche, t); nube(g, W, W * .6, H * .75, noche, t * .6);
  },
  jardin(g, W, H, t, noche) {
    cielo(g, W, H, noche, '#7cc8f8', '#e2f5ff'); if (noche) estrellas(g, W, H, t);
    astro(g, W * .2, H * .22, noche, t); nube(g, W, W * .5, H * .2, noche, t);
    g.fillStyle = noche ? '#1f5a45' : '#6fbf6a'; g.fillRect(0, H * .65, W, H * .35);
    for (let i = 0; i < 7; i++) {
      const x = (i + .5) * W / 7, y = H * (i % 2 ? .62 : .72), v = Math.sin(t * 1.5 + i) * 3;
      g.strokeStyle = noche ? '#2f7a55' : '#3f8f4a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, H * .9); g.lineTo(x + v, y); g.stroke();
      disco(g, x + v, y, 8, ['#e8577a', '#ffd23f', '#b08cff'][i % 3]); disco(g, x + v, y, 3, '#fff6d8');
    }
    const bx = W / 2 + Math.sin(t * .7) * W * .35, by = H * .45 + Math.sin(t * 1.9) * 12;
    if (noche) for (let i = 0; i < 3; i++) disco(g, bx + i * 25 - 25, by + Math.sin(t * 2 + i * 2) * 10, 2.5, '#eaff7a');
    else { const a = 2 + Math.abs(Math.sin(t * 8)) * 4; disco(g, bx - a, by, a, '#ff9a5a'); disco(g, bx + a, by, a, '#ff9a5a'); }
  },
  colina(g, W, H, t, noche) {
    cielo(g, W, H, noche, '#8fb8ff', '#ffe3c4'); if (noche) estrellas(g, W, H, t);
    astro(g, W * .75, H * .25, noche, t); nube(g, W, 0, H * .22, noche, t);
    loma(g, W, H, W * .8, H, W * .6, noche ? '#24506a' : '#9ed67f'); loma(g, W, H, W * .2, H * 1.05, W * .65, noche ? '#173c48' : '#5fae5c');
    g.fillStyle = '#6b4a33'; g.fillRect(W * .22, H * .52, 6, H * .18); disco(g, W * .22 + 3, H * .5, 15, noche ? '#1d5a3c' : '#2f8a4a');
    if (!noche) { g.strokeStyle = '#4a4a5a'; g.lineWidth = 2; for (let i = 0; i < 2; i++) { const x = (t * 14 + i * 30) % (W + 40) - 20, y = H * .38 + i * 9, a = Math.sin(t * 5 + i) * 4; g.beginPath(); g.moveTo(x - 6, y - a); g.lineTo(x, y); g.lineTo(x + 6, y - a); g.stroke(); } }
  },
};

// el canvas de una ventana; pinta(t) lo redibuja y avisa con alCambiar (la imagen carga después)
export function crearFondo(v, noche, aspecto, alCambiar = () => {}) {
  if (v.fondo !== 'imagen' && !ESCENAS[v.fondo]) return null;
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(160 * aspecto), height: 160 });
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  const f = { canvas, animado: !!ESCENAS[v.fondo], pinta: (t = 0) => { ESCENAS[v.fondo]?.(g, W, H, t, noche); alCambiar(); } };
  if (f.animado) { f.pinta(); return f; }
  g.fillStyle = noche ? '#24305e' : '#9fd8ff'; g.fillRect(0, 0, W, H);
  const img = new Image();
  img.onload = () => {   // cubre todo el vidrio, recortando lo que sobre
    const k = Math.max(W / img.width, H / img.height);
    g.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
    if (noche) { g.fillStyle = 'rgba(14, 22, 70, .5)'; g.fillRect(0, 0, W, H); }
    alCambiar();
  };
  img.src = v.img;
  return f;
}

function comprimir(fuente) {
  for (const lado of [256, 192, 128]) {
    const k = Math.min(1, lado / Math.max(fuente.width, fuente.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(fuente.width * k)), height: Math.max(1, Math.round(fuente.height * k)) });
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(fuente, 0, 0, c.width, c.height);
    for (const q of [.85, .65, .45]) { const url = c.toDataURL('image/webp', q); if (url.length <= TOPE) return url; }
  }
  throw new Error('No pude hacer esa imagen lo bastante chiquita.');
}

// un archivo elegido -> data URL chico. No confía en la extensión: mira los primeros bytes y la decodifica.
export async function prepararImagen(archivo) {
  if (archivo.size > 10e6) throw new Error('Esa imagen pesa demasiado (máximo 10 MB).');
  const cab = String.fromCharCode(...new Uint8Array(await archivo.slice(0, 12).arrayBuffer()));
  if (!(cab.startsWith('\x89PNG') || cab.startsWith('\xff\xd8\xff') || (cab.startsWith('RIFF') && cab.slice(8) === 'WEBP'))) throw new Error('Solo se aceptan imágenes PNG, JPG o WebP.');
  let bmp;
  try { bmp = await createImageBitmap(archivo); } catch { throw new Error('No pude abrir esa imagen: parece dañada.'); }
  try {
    if (bmp.width * bmp.height > 40e6) throw new Error('Esa imagen es enorme (máximo 40 megapíxeles).');
    return comprimir(bmp);
  } finally { bmp.close(); }
}

// lienzo chiquito para dibujar a mano: colores, tres pinceles, borrar todo, guardar
export function crearLienzo(previa, guardar, cancelar) {
  const el = (tag, props) => Object.assign(document.createElement(tag), props);
  const canvas = el('canvas', { id: 'lienzo-fondo', width: 256, height: 192, ariaLabel: 'Lienzo para dibujar' });
  const g = canvas.getContext('2d');
  let color = '#e8577a', grosor = 8, antes = null;
  const limpiar = () => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 192); };
  limpiar();
  const vieja = new Image();
  if (previa) { vieja.onload = () => g.drawImage(vieja, 0, 0, 256, 192); vieja.src = previa; }
  const punto = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * 256 / r.width, (e.clientY - r.top) * 192 / r.height]; };
  const trazo = (a, b) => { g.strokeStyle = color; g.lineWidth = grosor; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
  canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); antes = punto(e); trazo(antes, antes); };
  canvas.onpointermove = (e) => { if (!antes) return; const p = punto(e); trazo(antes, p); antes = p; };
  canvas.onpointerup = canvas.onpointercancel = () => { antes = null; };
  const colores = el('div', { className: 'fila' });
  for (const [c, nombre] of [['#e8577a', 'Rosa'], ['#ff9a3d', 'Naranja'], ['#ffd23f', 'Amarillo'], ['#4fae5c', 'Verde'], ['#4aa8f0', 'Azul'], ['#8a63d2', 'Morado'], ['#6b4a33', 'Café'], ['#2b2433', 'Negro'], ['#ffffff', 'Blanco (borrador)']]) {
    const b = el('button', { className: 'color', title: nombre, ariaLabel: nombre, onclick: () => { color = c; } }); b.style.background = c; b.dataset.color = c; colores.append(b);
  }
  const abajo = el('div', { className: 'fila' });
  for (const [n, t] of [[3, '• Fino'], [8, '● Medio'], [20, '⬤ Grueso']]) abajo.append(el('button', { textContent: t, onclick: () => { grosor = n; } }));
  const acciones = el('div', { className: 'fila' });
  const boton = (accion, texto, onclick, className = '') => { const b = el('button', { textContent: texto, onclick, className }); b.dataset.accion = accion; return b; };
  acciones.append(boton('limpiar', '🧽 Borrar todo', () => { vieja.onload = null; limpiar(); }), boton('cancelar', 'Cancelar', cancelar), boton('guardar-dibujo', '💾 Guardar', () => guardar(comprimir(canvas)), 'primario'));
  return [canvas, colores, abajo, acciones];
}
