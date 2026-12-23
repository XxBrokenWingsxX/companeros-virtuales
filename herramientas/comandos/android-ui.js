// cv android-ui [--temas claro,medio,oscuro] [--orient vertical,horizontal] [--pantallas a,b] [--salida carpeta] [--etiqueta texto] [--min 4.5] [--sin-armar]
// Revisión de la UI del cel (android-app/): arma www/, la abre en Chromium con el tamaño de un teléfono (con barras de Android
// simuladas), saca las 8 pantallas de la queja de David por tema y orientación, y mide el contraste de cada texto visible con código.
// Sale con error si algún texto baja de --min (4.5 por omisión) o si la estructura falla: menú abierto sin ✕ tocable, controles encimados, tapados o cortados,
// pestaña marcada sin panel, texto partido en renglones, fila de cuartos sin indicador de deslizar. Capturas en --salida (por omisión /mnt/project-files/capturas/android-ui/<etiqueta>/).
// Pantallas: mundo, baul, estilo, galletas, ajustes, ajustes2, companeros, tienda, tienda-sala, tienda-destino, tienda-confirmar. Temas: ver android-app/temas-movil.json.
const L = require('../lib');
const { fs, path } = L;
const http = require('http'), { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..', '..', 'android-app');
const TAMANOS = { vertical: { w: 393, h: 878, safe: { t: 30, b: 48, l: 0, r: 0 } }, horizontal: { w: 886, h: 393, safe: { t: 0, b: 0, l: 0, r: 48 } } };   // 1080x2436 a 2.75 px/dp; barra de navegación abajo (vertical) o a la derecha (horizontal)
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.svg': 'image/svg+xml' };

function servir(dir) {
  return new Promise((ok) => {
    const s = http.createServer((q, r) => {
      const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => ok(s));
  });
}

// contraste de cada texto visible contra su fondo real (se compone la pila de fondos); corre dentro de la página
const MEDIR = () => {
  const num = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
  const mezcla = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = (c) => { const v = [c.r, c.g, c.b].map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const rel = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const fondo = (el) => {
    const pila = []; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage !== 'none' && !/^url/.test(cs.backgroundImage)) { const g = [...cs.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map((m) => num(m[0])); if (g.length) { pila.push(g[g.length - 1]); break; } } const c = num(cs.backgroundColor); if (c && c.a > 0) { pila.push(c); if (c.a >= .99) break; } }
    let b = { r: 255, g: 255, b: 255, a: 1 }; for (const c of pila.reverse()) b = mezcla(c, b); return b;
  };
  const malos = [], vistos = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const t = n.textContent.trim(); if (!t || /^[\p{Emoji}\p{Emoji_Presentation}\u200d\ufe0f\s·×+−\-–—0-9.,%/]*$/u.test(t) && !/[A-Za-zÁ-ú]/.test(t)) continue;
    const el = n.parentElement; if (!el || ['SCRIPT', 'STYLE'].includes(el.tagName) || el.closest('button:disabled, [disabled]')) continue;   // lo desactivado no se exige (WCAG)
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
    if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) continue;
    const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)), tope = document.elementFromPoint(cx, cy); if (tope && !el.contains(tope) && !tope.contains(el)) continue;   // tapado por otra capa: no se ve, no se mide
    let oculto = false; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || e.classList?.contains('oculto')) { oculto = true; break; } } if (oculto) continue;
    const f = fondo(el), c = num(cs.color); if (!c) continue; const fg = mezcla({ ...c, a: c.a * (+cs.opacity || 1) }, f);
    const ratio = rel(fg, f), grande = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700);
    if (ratio < (grande ? 3 : 4.5)) { const k = el.tagName + t.slice(0, 20); if (vistos.has(k)) continue; vistos.add(k); malos.push({ texto: t.slice(0, 40), ratio: +ratio.toFixed(2), el: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '') }); }
  }
  return malos;
};

// revisión de estructura (lo que el contraste no ve): ✕ en cada menú abierto, controles encimados / tapados / cortados, pestaña marcada sin panel,
// texto partido en renglones y la fila de cuartos con indicador de deslizar. Corre dentro de la página.
const REVISAR = () => {
  const mal = [], vis = (e) => { if (!e) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 1 && r.height > 1 && c.display !== 'none' && c.visibility !== 'hidden' && !e.closest('.oculto'); };
  const nombre = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : '')) + (e.textContent?.trim() ? ` «${e.textContent.trim().slice(0, 16)}»` : '');
  const modal = document.querySelector('#aj.abierto') != null;   // ajustes tapa todo a propósito: lo de abajo no se exige
  const tapable = (e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (e === t || e.contains(t) || t.contains(e) || t.id === 'menu-puerta'); };
  const panelAbierto = !!document.querySelector('aside.abierta');
  // 1. ✕ en cada menú abierto
  const abiertos = [[panelAbierto, '#aside-x', 'panel'], [vis(document.querySelector('#menu-puerta')), '#menu-puerta .cerrar', 'menú'], [vis(document.querySelector('#charla')), '#charla .cerrar', 'charla de la tienda'], [document.querySelector('#aj.abierto') != null, '#aj-x', 'ajustes']];
  for (const [abierto, sel, que] of abiertos) {
    if (!abierto) continue; const x = document.querySelector(sel);
    if (!x || !vis(x)) { mal.push(`${que} abierto sin ✕ visible`); continue; }
    const r = x.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) mal.push(`${que}: ✕ de ${Math.round(r.width)}×${Math.round(r.height)} px (mínimo 40)`);
    if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) mal.push(`${que}: ✕ cortada por el borde`);
    if (!tapable(x)) mal.push(`${que}: ✕ tapada por otro control`);
  }
  // 2. controles flotantes: tapados, cortados o encimados
  const flot = ['#barrita', '.giro-botones', '#pestanas', '#aj-btn', '#atajos', '#m-galletas', '#cuartos-sig', '#herramientas'].map((q) => document.querySelector(q)).filter(vis);
  const cuartos = document.querySelector('#cuartos'); if (vis(cuartos)) flot.push(cuartos);
  for (const e of flot) {
    const r = e.getBoundingClientRect();
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) mal.push(`${nombre(e)} cortado por el borde de la pantalla`);
    if (!modal && !tapable(e)) { const q = e.getBoundingClientRect(), t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); mal.push(`${nombre(e)} tapado por ${t ? nombre(t) : 'nada'}`); }
  }
  for (let i = 0; i < flot.length; i++) for (let j = i + 1; j < flot.length; j++) {
    const a = flot[i].getBoundingClientRect(), b = flot[j].getBoundingClientRect(), w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 3 && h > 3) mal.push(`${nombre(flot[i])} encimado con ${nombre(flot[j])} (${Math.round(w)}×${Math.round(h)} px)`);
  }
  // 3. pestaña marcada (rosa) sin panel abierto
  const rosa = getComputedStyle(document.documentElement).getPropertyValue('--rosa').trim();
  const aRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
  if (!panelAbierto) for (const b of document.querySelectorAll('#pestanas button')) if (vis(b) && rosa && getComputedStyle(b).backgroundColor === aRgb(rosa)) mal.push(`pestaña ${nombre(b)} marcada sin panel abierto`);
  // 4. texto partido o recortado en botones de una sola línea
  for (const e of document.querySelectorAll('#barrita .dato, #barrita button, #pestanas button, #cuartos button, #atajos button, #m-galletas')) {
    if (!vis(e)) continue;
    const r = document.createRange(); r.selectNodeContents(e); const lineas = new Set([...r.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top / 6)));
    if (lineas.size > 1) mal.push(`${nombre(e)} se parte en ${lineas.size} renglones`);
    if (e.closest('#pestanas') && e.scrollWidth > e.clientWidth + 1) mal.push(`${nombre(e)} con el texto recortado`);
  }
  // 5. la fila de cuartos se desliza: tiene que haber indicador
  if (vis(cuartos) && cuartos.scrollWidth - cuartos.clientWidth - cuartos.scrollLeft > 6 && !vis(document.querySelector('#cuartos-sig'))) mal.push('la fila de cuartos se corta y no hay indicador de que se desliza');
  // 6. letreros de las zonas (tienda sin panel abierto): legibles, dentro de la pantalla y sin encimarse
  const ls = !panelAbierto && !modal && window.__cuarto?.letreros ? window.__cuarto.letreros() : [];
  for (const l of ls) {
    if (l.h < 28 || l.w < 120) mal.push(`letrero «${l.texto}» muy chico (${Math.round(l.w)}×${Math.round(l.h)} px)`);
    if (l.x - l.w / 2 < -1 || l.x + l.w / 2 > innerWidth + 1 || l.y - l.h / 2 < -1 || l.y + l.h / 2 > innerHeight + 1) mal.push(`letrero «${l.texto}» cortado por el borde`);
  }
  const fijos = ls.length ? window.__cuarto.controlesFijos() : [];
  for (const l of ls) for (const f of fijos) if (window.__cuarto.rotulosEncimados([l, f]).length) mal.push(`letrero «${l.texto}» tapado por un control fijo`);
  for (const [i, j] of window.__cuarto?.rotulosEncimados?.(ls) || []) mal.push(`letreros «${ls[i].texto}» y «${ls[j].texto}» encimados`);
  return mal;
};

module.exports = async (o) => {
  let playwright; try { playwright = require('playwright'); } catch { playwright = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); }
  const temas = String(o.temas || 'claro,medio,oscuro').split(','), orients = String(o.orient || 'vertical,horizontal').split(',');
  const quePantallas = o.pantallas ? String(o.pantallas).split(',') : null, min = Number(o.min || 4.5);
  const etiqueta = String(o.etiqueta || 'despues'), salida = o.salida || path.join('/mnt/project-files/capturas/android-ui', etiqueta);
  fs.mkdirSync(salida, { recursive: true });
  if (!o['sin-armar']) { L.paso?.('armando www/'); execFileSync('node', ['preparar.js'], { cwd: RAIZ, stdio: 'inherit' }); }
  const srv = await servir(path.join(RAIZ, 'www')), url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const b = await playwright.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  let total = 0, fallas = 0; const hojas = {};
  try {
    for (const orient of orients) for (const tema of temas) {
      const T = TAMANOS[orient], ctx = await b.newContext({ viewport: { width: T.w, height: T.h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
      const p = await ctx.newPage(), errores = []; p.on('pageerror', (e) => errores.push(e.message));
      await p.addInitScript(({ safe, tema }) => {
        localStorage.setItem('cv.movil', JSON.stringify({ tema, novedades: false })); const sem = sessionStorage.getItem('cvSemilla'), v = localStorage.getItem('cv.vida'); if (sem && v) { const o = JSON.parse(v); o.galletas = Number(sem); localStorage.setItem('cv.vida', JSON.stringify(o)); }   // galletas de cada pantalla (la app guarda su vida en memoria y pisaría un cambio hecho después de cargar)
        document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.id = 'sim-barras'; s.textContent = `:root{--safe-area-inset-top:${safe.t}px;--safe-area-inset-bottom:${safe.b}px;--safe-area-inset-left:${safe.l}px;--safe-area-inset-right:${safe.r}px}`; document.head.append(s);
          const barra = (css) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;background:#000;z-index:99999;pointer-events:none;' + css; document.body.append(d); };
          if (safe.t) barra(`left:0;right:0;top:0;height:${safe.t}px`); if (safe.b) barra(`left:0;right:0;bottom:0;height:${safe.b}px`); if (safe.r) barra(`top:0;bottom:0;right:0;width:${safe.r}px`); if (safe.l) barra(`top:0;bottom:0;left:0;width:${safe.l}px`); });
      }, { safe: T.safe, tema });
      const pausa = (ms) => p.waitForTimeout(ms), nueva = async (galletas = 60) => { await p.goto(url); await p.waitForURL(/cuarto\.html/); await p.evaluate((g) => sessionStorage.setItem('cvSemilla', String(g)), galletas); await p.reload(); await pausa(4500); };
      const irATienda = async (compra = true) => { if (compra) await p.evaluate(async () => { await window.app.cuarto.comprar('cojin', 'baul').catch(() => {}); }); await p.evaluate(() => [...document.querySelectorAll('#cuartos button')].find((b) => /Tienda/.test(b.textContent)).click()); await pausa(2500); };
      const PANTALLAS = {
        mundo: async () => {},
        baul: async () => { await p.locator('#pestanas button[data-p="baul"]').click({ force: true }); },
        estilo: async () => { await p.locator('#pestanas button[data-p="estilo"]').click({ force: true }); },
        galletas: async () => { await p.locator('#pestanas button[data-p="galletas"]').click({ force: true }); },
        ajustes: async () => { await p.evaluate(() => window.cvAbrirAjustes()); },
        ajustes2: async () => { await p.evaluate(() => { window.cvAbrirAjustes(); const h = document.querySelector('#aj .aj-hoja'); h.scrollTop = h.scrollHeight * 0.45; }); },
        companeros: async () => { await p.evaluate(() => document.querySelector('#atajos button[data-vista="mascotas"]').click()); },
        tienda: async () => { await irATienda(); await p.evaluate(() => window.__cuarto.abrirVista('zona-estante-descanso')); },
        'tienda-faltan': async () => { await irATienda(false); await p.evaluate(() => window.__cuarto.abrirVista('zona-estante-descanso')); },
        'tienda-sala': async () => { await irATienda(); },
        'tienda-destino': async () => { await irATienda(); await p.evaluate(() => window.__cuarto.abrirVista('zona-estante-descanso')); await pausa(600); await p.locator('#charla .articulo:not(.no)').first().click(); },
        'tienda-confirmar': async () => { await irATienda(); await p.evaluate(() => window.__cuarto.abrirVista('zona-estante-descanso')); await pausa(600); await p.locator('#charla .articulo:not(.no)').first().click(); await pausa(500); await p.locator('#charla .opciones button').first().click(); },
      };
      for (const [nombre, abrir] of Object.entries(PANTALLAS)) {
        if (quePantallas && !quePantallas.includes(nombre)) continue;
        await nueva(nombre === 'tienda-faltan' ? 12 : 60);
        try { await abrir(); } catch (e) { console.log(`  ✘ ${orient}/${tema}/${nombre}: no se pudo abrir (${e.message.split('\n')[0]})`); fallas++; continue; }
        await pausa(1500);
        const f = path.join(salida, `${orient}-${tema}-${nombre}.png`); await p.screenshot({ path: f }); (hojas[`${orient}-${tema}`] ||= []).push(f);
        const malos = await p.evaluate(MEDIR), estructura = await p.evaluate(REVISAR); total++;
        if (estructura.length) { fallas += estructura.length; console.log(`  ✘ ${orient}/${tema}/${nombre}: ${estructura.length} problema(s) de estructura`); for (const m of estructura.slice(0, 8)) console.log(`      ${m}`); }
        if (!estructura.length && !malos.length) console.log(`  ✔ ${orient}/${tema}/${nombre}`);
        else if (malos.length) { fallas += malos.length; console.log(`  ✘ ${orient}/${tema}/${nombre}: ${malos.length} texto(s) con poco contraste`); for (const m of malos.slice(0, 6)) console.log(`      ${m.ratio} < ${min}  <${m.el}> «${m.texto}»`); }
      }
      if (errores.length) { console.log(`  ✘ ${orient}/${tema}: errores de JS: ${[...new Set(errores)].slice(0, 3).join(' | ')}`); fallas++; }
      await ctx.close();
    }
  } finally { await b.close(); srv.close(); }
  // hoja de contacto por orientación y tema (para mirarlas de un vistazo)
  try {
    const { execFileSync: ex } = require('child_process');
    for (const [k, fs_] of Object.entries(hojas)) ex('python3', ['-c', 'import sys;from PIL import Image\nims=[Image.open(f) for f in sys.argv[2:]];c=4;w,h=ims[0].size;m=Image.new("RGB",(w*min(c,len(ims)),h*((len(ims)+c-1)//c)),"white")\nfor i,im in enumerate(ims):m.paste(im,((i%c)*w,(i//c)*h))\nm.save(sys.argv[1])', path.join(salida, `hoja-${k}.png`), ...fs_]);
  } catch {}
  console.log(`\n${total} pantallas revisadas · capturas en ${salida}`);
  if (fallas) L.falla(`${fallas} problema(s) en la UI del cel`); else L.bien('UI del cel: sin textos con poco contraste ni errores');
};
