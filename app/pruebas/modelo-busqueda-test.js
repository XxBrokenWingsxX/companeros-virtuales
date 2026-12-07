// node pruebas/modelo-busqueda-test.js — búsqueda inteligente (E5) sin Electron ni modelo real:
// tokenizador, pooling, mezcla con la ligera, motor perezoso, descarga con huella (servidor local) y degradación limpia.
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), crypto = require('crypto');
(async () => {
  let fallas = 0; const ok = (c, m, x = '') => { console.log(c ? 'OK  ' : 'FALLA', m, c ? '' : x); if (!c) fallas++; };
  const M = await import('../cuarto/busqueda-modelo.mjs'), B = await import('../cuarto/busqueda.mjs');
  const cat = JSON.parse(fs.readFileSync(path.join(__dirname, '../cuarto/catalogo.json'), 'utf8'));

  // tokenizador WordPiece con un vocab chico
  const vocab = ['[PAD]', '[UNK]', '[CLS]', '[SEP]', 'cama', 'dorm', '##ir', 'algo', 'para', '.', 'n', '##a'].join('\n');
  const tk = M.crearTokenizador(vocab, 8), t = tk('Algo para dormir.');
  ok(JSON.stringify(t.input_ids) === JSON.stringify([2, 7, 8, 5, 6, 9, 3]), 'wordpiece: «Algo para dormir.»', t.input_ids);
  ok(tk('CÁMA').input_ids.join() === '2,4,3' && tk('zzz').input_ids.includes(1), 'acentos y mayúsculas fuera; palabra desconocida → [UNK]');
  ok(tk('cama cama cama cama cama cama cama cama').input_ids.length === 8, 'respeta el largo máximo (con [SEP] al final)');
  ok(t.attention_mask.every((x) => x === 1) && t.token_type_ids.every((x) => x === 0), 'máscaras bien');

  // pooling + coseno
  const v = M.agrupar(new Float32Array([1, 0, 0, 1, 9, 9]), 3, 2, [1, 1, 0]);
  ok(Math.abs(Math.hypot(...v) - 1) < 1e-6 && Math.abs(M.coseno(v, v) - 1) < 1e-6, 'agrupar normaliza y respeta la máscara');

  // mezcla: la ligera manda, el modelo solo refuerza
  const e = (...x) => Float32Array.from(x), vecs = { cama: e(1, 0), sillon: e(.9, .43589), tapete: e(0, 1) }, piezas = { cama: { cat: 'descanso' }, sillon: { cat: 'sala' }, tapete: { cat: 'deco' } };
  ok(M.reforzar(['a', 'b', 'c'], vecs, e(1, 0)).join() === 'a,b,c', 'si la ligera halló ≥3, no se toca');
  ok(M.reforzar([], vecs, e(1, 0), { piezas }).join() === 'cama,sillon', 'sin resultados: el modelo propone por parecido (con umbral)');
  ok(M.reforzar(['tapete'], vecs, e(1, 0), { piezas }).join() === 'tapete,cama,sillon', 'lo ya hallado se queda primero');
  ok(M.reforzar([], vecs, e(1, 0), { cat: 'sala', piezas }).join() === 'sillon', 'respeta la categoría');
  ok(M.reforzar(null, vecs, null).length === 0 && M.reforzar(['x'], vecs, null).join() === 'x', 'sin modelo (vq null) → igual que la ligera');

  // motor perezoso con reloj falso
  let abiertos = 0, cerrados = 0, tareas = [];
  const reloj = { set: (f) => { tareas.push(f); return tareas.length; }, clear: () => {} };
  const abrir = async () => { abiertos++; return { embed: async (ts) => ts.map(() => e(1, 0)), cerrar: () => cerrados++ }; };
  const motor = M.crearMotor({ abrir, temporizador: reloj });
  ok(abiertos === 0 && !motor.cargado(), 'perezoso: no carga nada hasta la primera búsqueda');
  const r = await motor.consultar('luz', { cama: cat.piezas.cama || { nombre: 'Cama' } }, B.ETIQUETAS);
  ok(abiertos === 1 && motor.cargado() && r.vq && r.vectores.cama, 'primera búsqueda carga y embebe el catálogo');
  await motor.consultar('otra', { cama: { nombre: 'Cama' } }, B.ETIQUETAS); ok(abiertos === 1, 'segunda búsqueda reutiliza la sesión');
  tareas.at(-1)(); ok(cerrados === 1 && !motor.cargado(), 'tras inactividad suelta la sesión (RAM)');
  await motor.consultar('x', { cama: { nombre: 'Cama' } }, B.ETIQUETAS); ok(abiertos === 2, 'vuelve a cargar al necesitarla');
  const malo = M.crearMotor({ abrir: async () => { throw new Error('sin modelo'); }, temporizador: reloj });
  let cayo = false; try { await malo.consultar('x', {}, {}); } catch { cayo = true; } ok(cayo, 'si no abre, avisa con error (el cuarto se queda con la ligera)');

  const real = M.crearMotor({ abrir }); real.olvidar(); await real.consultar('x', { cama: { nombre: 'Cama' } }, B.ETIQUETAS); real.olvidar(); ok(!real.cargado(), 'con el reloj real (setTimeout) no da Illegal invocation');

  // descarga con huella contra servidor local
  const { crear } = require('../src/modelo-busqueda');
  const cuerpo = { model: crypto.randomBytes(5000), vocab: Buffer.from('[PAD]\n[UNK]\n') }, sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
  let corrompido = false;
  const srv = http.createServer((q, s) => {
    if (q.url === '/m') { s.writeHead(302, { location: '/model.bin' }); return s.end(); }
    if (q.url === '/model.bin') { const b = corrompido ? Buffer.alloc(5000, 1) : cuerpo.model; s.writeHead(200, { 'content-length': b.length }); return s.end(b); }
    if (q.url === '/vocab.txt') { s.writeHead(200, { 'content-length': cuerpo.vocab.length }); return s.end(cuerpo.vocab); }
    s.writeHead(404); s.end();
  });
  await new Promise((r2) => srv.listen(0, '127.0.0.1', r2));
  const base = 'http://127.0.0.1:' + srv.address().port, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'modelo-'));
  const cfg = (conHuella) => ({ id: 'prueba', archivos: [
    { archivo: 'model.onnx', url: base + '/m', bytes: 5000, sha256: conHuella ? sha(cuerpo.model) : null },
    { archivo: 'vocab.txt', url: base + '/vocab.txt', bytes: cuerpo.vocab.length, sha256: conHuella ? sha(cuerpo.vocab) : null }] });
  let g = crear(tmp, { cfg: cfg(false) });
  ok(!(await g.estado()).descargable, 'sin huella: no es descargable');
  let msg = ''; try { await g.descargar(); } catch (x) { msg = x.message; } ok(/huella/.test(msg) && !fs.existsSync(g.dir), 'sin huella: se niega y no baja nada', msg);
  g = crear(tmp, { cfg: cfg(true) }); const prog = [];
  await g.descargar((x) => prog.push(x));
  let st = await g.estado(); ok(st.instalado && st.descargable && !st.ocupado, 'descarga con redirección e instala');
  ok(prog.length && prog.at(-1) === 1 && prog.every((x, i) => !i || x >= prog[i - 1]), 'progreso sube hasta 1');
  const l = await g.leer(); ok(l['model.onnx'].equals(cuerpo.model) && l['vocab.txt'].equals(cuerpo.vocab), 'leer devuelve los archivos');
  fs.appendFileSync(path.join(g.dir, 'model.onnx'), 'x'); let tocado = ''; try { await g.leer(); } catch (x) { tocado = x.message; }
  ok(/huella/.test(tocado), 'si alguien cambia el archivo, no se usa', tocado);
  g.borrar(); ok(!(await g.estado()).instalado && !fs.existsSync(g.dir), 'borrar libera el espacio');
  corrompido = true; msg = ''; try { await g.descargar(); } catch (x) { msg = x.message; }
  ok(/no coincide/.test(msg) && !(await g.estado()).instalado && !fs.readdirSync(g.dir).some((f) => f.endsWith('.part') || f === 'model.onnx'), 'huella mala: se descarta, no queda nada a medias', msg);
  srv.close(); fs.rmSync(tmp, { recursive: true, force: true });

  // cableado estático
  const raiz = path.join(__dirname, '..'), leer = (f) => fs.readFileSync(path.join(raiz, f), 'utf8');
  ok(/busquedaModelo: false/.test(leer('src/ajustes.js')), 'ajuste casa.busquedaModelo apagado por defecto');
  ok(leer('cuarto/cuarto.html').includes("'wasm-unsafe-eval'"), 'CSP del cuartito permite wasm');
  ok(/modelo:archivos[\s\S]{0,160}busquedaModelo !== true/.test(leer('main.js')), 'main solo entrega el modelo si el ajuste está prendido');
  const pk = JSON.parse(leer('package.json')), files = pk.build.files.join('|');
  ok(files.includes('!node_modules/onnxruntime-web/dist/*') && files.includes('ort-wasm-simd-threaded.wasm') && !files.includes('model.onnx'), 'instalador: solo el runtime wasm, nunca el modelo');
  for (const f of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) ok(fs.existsSync(path.join(raiz, 'node_modules/onnxruntime-web/dist', f)), 'runtime presente: ' + f);
  console.log(fallas ? 'HAY FALLAS ' + fallas : 'TODO BIEN'); process.exit(fallas ? 1 : 0);
})();
