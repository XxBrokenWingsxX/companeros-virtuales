// Dibujo de los adornos de temporada (4.25.0): solo pinta lo que dice src/adornos.mjs (la lógica) con los datos de adornos.json.
// Cada adorno es un <span> con un SVG de fondo y una animación CSS (compositor, sin JS por cuadro). Compartido por el panel y la casita.
import { plan } from './src/adornos.mjs';

const uri = (f, color) => 'url("data:image/svg+xml,' + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${f.w}' height='${f.h}' viewBox='0 0 ${f.w} ${f.h}'>${f.svg.replaceAll('COLOR', color)}</svg>`) + '")';
let llave = '';

// t = lo que manda main (tema:actual): { id, quieto, adornos (ajuste), adornosDatos, festivos }; zona = id del cuarto o 'panel'; ancho = % de la ventana que ocupa la escena
export function pintarAdornos(capa, t, zona, ancho = 100) {
  if (!capa || !t) return;
  const items = t.adornos === false || !t.adornosDatos ? [] : plan(t.adornosDatos, { tema: t.id, zona, quieto: !!t.quieto, festivos: t.festivos, ancho });
  const k = [t.id, zona, !!t.quieto, items.length, (t.festivos || []).join(), ancho].join('|');
  if (k === llave) return;
  llave = k;
  const piezas = items.map((a) => {
    const f = t.adornosDatos.formas[a.forma], s = document.createElement('span');
    s.className = 'ad ad-' + a.lugar + (a.anima ? ' ad-anima' : '');
    s.style.cssText = `left:${a.x}%;width:${a.tam}px;height:${Math.round(a.tam * f.h / f.w)}px;background-image:${uri(f, a.color)};--rot:${a.rot}deg;--amp:${a.amp || 0}px;` +
      (a.lugar === 'suelo' ? `bottom:${a.y}%;` : `top:${a.lugar === 'arriba' ? a.y + '%' : '0'};`) + (a.dur ? `animation-duration:${a.dur}s;animation-delay:${a.ret}s;` : '');
    return s;
  });
  capa.replaceChildren(...piezas);
}

// con la ventana oculta no gastar nada: las animaciones se pausan
document.addEventListener('visibilitychange', () => { document.documentElement.dataset.oculto = document.hidden ? '1' : ''; });
