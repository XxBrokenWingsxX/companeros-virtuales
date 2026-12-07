// node pruebas/busqueda-test.js — búsqueda ligera de la tienda (sinónimos, sin acentos, typos, categoría). Sin Electron.
const fs = require('fs'), path = require('path');
(async () => {
  const B = await import('../cuarto/busqueda.mjs');
  const cat = JSON.parse(fs.readFileSync(path.join(__dirname, '../cuarto/catalogo.json'), 'utf8'));
  let fallas = 0; const ok = (c, m, x = '') => { console.log(c ? 'OK  ' : 'FALLA', m, c ? '' : x); if (!c) fallas++; };
  const ix = B.indexar(cat.piezas, cat.temporadas), q = (s, c) => B.buscar(ix, s, c);
  const primero = (s, esperado, c) => { const r = q(s, c) || []; ok(r[0] === esperado, `«${s}» → ${esperado}`, 'salió: ' + r.slice(0, 4)); };
  primero('algo para dormir', 'cama'); primero('Algo para DORMIR', 'cama'); primero('sofá', 'sillon'); primero('camma', 'cama'); primero('ranita', 'estanque');
  primero('bañarme', 'tina'); primero('quiero cocinar', 'estufa'); primero('peses', 'pecera'); primero('mesa de noche', 'buro'); primero('pajaros', 'casapajaros');
  ok((q('lus') || []).includes('lampara'), 'typo corto: lus → luz'); ok((q('luz') || []).includes('lampara') && q('luz').includes('farolito'), '«luz» trae lámparas y farolitos');
  ok(q('luz', 'jardin').every((t) => cat.piezas[t].cat === 'jardin'), 'respeta la categoría');
  ok((q('xyzqw') || []).length === 0, 'basura → sin resultados');
  ok(q('') === null && q('   para el  ') === null, 'consulta vacía o solo relleno → sin filtro');
  ok(q('navidad').includes('arbol-navidad'), 'temporada por nombre');
  ok(B.distancia('cama', 'cmaa', 2) <= 2 && B.distancia('abc', 'xyz', 1) > 1, 'distancia con tope');
  const sin = Object.keys(cat.piezas).filter((t) => !B.ETIQUETAS[t]);
  ok(!sin.length, 'toda pieza del catálogo tiene etiquetas', sin.join(','));
  const raras = Object.keys(B.ETIQUETAS).filter((t) => !cat.piezas[t]);
  ok(!raras.length, 'no hay etiquetas de piezas que no existen', raras.join(','));
  for (const t of Object.keys(cat.piezas)) { const r = q(cat.piezas[t].nombre) || []; if (!r.includes(t)) ok(false, `buscar su propio nombre encuentra ${t}`); }
  // 20 consultas en lenguaje natural medidas el 7/12 (la ligera acertaba 17/20; las etiquetas se ajustaron): al menos una esperada en el top 3
  const casos = JSON.parse(fs.readFileSync(path.join(__dirname, 'consultas-busqueda.json'), 'utf8'));
  const malos = casos.filter((c) => !c.esperadas.some((e) => (q(c.consulta) || []).slice(0, 3).includes(e)));
  ok(malos.length <= 1, `consultas naturales: ${casos.length - malos.length}/${casos.length} aciertan en el top 3`, malos.map((c) => c.consulta).join(' | '));
  const t0 = Date.now(); for (let i = 0; i < 200; i++) q('algo para dormir'); ok(Date.now() - t0 < 1500, 'rápida: 200 búsquedas en ' + (Date.now() - t0) + ' ms');
  const html = fs.readFileSync(path.join(__dirname, '../cuarto/cuarto.html'), 'utf8');
  ok(html.includes('id="q"') && html.includes('id="f-pagable"'), 'la casita tiene buscador y filtros');
  console.log(fallas ? 'HAY FALLAS ' + fallas : 'TODO BIEN'); process.exit(fallas ? 1 : 0);
})();
