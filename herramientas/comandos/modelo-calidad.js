// cv modelo-calidad [--dir carpeta]   — mide si el modelo de la búsqueda inteligente ayuda con piezas REALES del catálogo.
// Baja el modelo (una vez, con huella verificada) a --dir (por defecto en CV_TRABAJO), embebe el catálogo y, por cada consulta
// de herramientas/modelo-calidad.json, dice: qué halla la búsqueda ligera, qué propone el modelo, y qué umbral conviene.
// Pensado para correr en una PC con internet (la nube no alcanza huggingface.co). Solo lee/escribe en su carpeta.
const L = require('../lib');
const { fs, path } = L;
const url = require('url');
module.exports = async (o) => {
  const app = L.cfg.fuente, dir = o.dir || path.join(L.cfg.trabajo, 'modelo-calidad');
  const { crear } = require(path.join(app, 'src', 'modelo-busqueda.js'));
  const gestor = crear(dir); fs.mkdirSync(dir, { recursive: true });
  if (!(await gestor.estado()).instalado) { L.log('Bajando modelo (~22 MB)…'); await gestor.descargar((x) => process.stdout.write(`\r  ${Math.round(x * 100)}%`)); L.log(''); }
  const archivos = await gestor.leer();
  const ort = require(path.join(app, 'node_modules/onnxruntime-web/dist/ort.wasm.min.js'));
  ort.env.wasm.numThreads = 1;
  const M = await import(url.pathToFileURL(path.join(app, 'cuarto/busqueda-modelo.mjs')));
  const B = await import(url.pathToFileURL(path.join(app, 'cuarto/busqueda.mjs')));
  const cat = L.leerJson(path.join(app, 'cuarto/catalogo.json')), casos = L.leerJson(path.join(__dirname, '..', 'modelo-calidad.json'));
  const tk = M.crearTokenizador(archivos['vocab.txt'].toString('utf8')), ses = await ort.InferenceSession.create(new Uint8Array(archivos['model.onnx']), { executionProviders: ['wasm'] });
  const emb = async (t) => { const k = tk(t), big = (a) => new ort.Tensor('int64', BigInt64Array.from(a, BigInt), [1, a.length]); const r = await ses.run({ input_ids: big(k.input_ids), attention_mask: big(k.attention_mask), token_type_ids: big(k.token_type_ids) }); const h = r.last_hidden_state; return M.agrupar(h.data, k.input_ids.length, h.dims[2], k.attention_mask); };
  const vec = {}; for (const [t, p] of Object.entries(cat.piezas)) vec[t] = await emb(M.textoPieza(t, p, B.ETIQUETAS));
  const ix = B.indexar(cat.piezas, cat.temporadas);
  const filas = []; let ligOk = 0, modOk = 0, juntosOk = 0;
  for (const c of casos) {
    const lig = B.buscar(ix, c.consulta) || [], vq = await emb(B.norm(c.consulta));
    const sem = Object.entries(vec).map(([t, v]) => [t, M.coseno(vq, v)]).sort((a, b) => b[1] - a[1]);
    const esp = new Set(c.esperadas), top = (l, n) => l.slice(0, n).some((t) => esp.has(t));
    const l3 = top(lig, 3), m3 = sem.slice(0, 3).some(([t]) => esp.has(t)), j = top(M.reforzar(lig, vec, vq, { piezas: cat.piezas, umbral: 0 }), 3);
    ligOk += l3; modOk += m3; juntosOk += j;
    filas.push(`${l3 ? '✔' : '✘'} lig ${m3 ? '✔' : '✘'} modelo ${j ? '✔' : '✘'} junto  «${c.consulta}» → ${c.esperadas.join('/')}  | lig: ${lig.slice(0, 3).join(',') || '-'} | modelo: ${sem.slice(0, 3).map(([t, s]) => t + ' ' + s.toFixed(2)).join(', ')}`);
  }
  filas.forEach((f) => L.log(f));
  L.log(`\nTop-3 acierta: ligera ${ligOk}/${casos.length} · solo modelo ${modOk}/${casos.length} · ligera+modelo ${juntosOk}/${casos.length}`);
  // umbral: el más alto que aun deja pasar a la mayoría de las esperadas que la ligera NO halló
  const puntos = []; for (const c of casos) { const lig = B.buscar(ix, c.consulta) || []; if (c.esperadas.some((t) => lig.slice(0, 3).includes(t))) continue; const vq = await emb(B.norm(c.consulta)); puntos.push(Math.max(...c.esperadas.map((t) => M.coseno(vq, vec[t])))); }
  puntos.sort((a, b) => a - b); L.log(puntos.length ? `Para rescatar las que la ligera no halla, similitud de la mejor esperada: min ${puntos[0].toFixed(2)} · mediana ${puntos[puntos.length >> 1].toFixed(2)} · máx ${puntos.at(-1).toFixed(2)} (umbral actual 0.35)` : 'La ligera halló todas: el modelo no aporta con estos casos.');
  L.log('\nSi "ligera+modelo" no pasa claramente a "ligera", conviene probar el multilingüe.');
};
