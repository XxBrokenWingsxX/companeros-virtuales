// node pruebas/diario-test.js — diario de pareja entre dos compus de mentiritas (sin red de verdad)
const fs = require('fs'), os = require('os'), path = require('path');
const { crearDiario } = require('../src/diario');
let fallas = 0; const ok = (c, m, x = '') => { console.log(c ? 'OK  ' : 'FALLA', m, c ? '' : x); if (!c) fallas++; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const jpg = (n) => { const b = Buffer.alloc(n, 7); b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; return 'data:image/jpeg;base64,' + b.toString('base64'); };
(async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'diario-'));
  const compus = {}; let enLinea = true;
  const hacer = (id, nombre) => {
    const llegadas = [];
    const red = {
      conectados: () => (enLinea ? Object.keys(compus).filter((k) => k !== id) : []),
      mandar: (para, obj) => { if (!enLinea) return false; const otra = compus[para]; setImmediate(() => otra.d.recibir({ de: { id, nombre }, m: JSON.parse(JSON.stringify(obj)) })); return true; },
      esperarCola: async () => {},
    };
    const d = crearDiario({ carpeta: path.join(base, id), yo: () => ({ id, nombre }), red: () => red, alLlegar: (e) => llegadas.push(e) });
    compus[id] = { d, red, llegadas };
    return compus[id];
  };
  const A = hacer('aaaaaaaaaaaaaaaa', 'David'), B = hacer('bbbbbbbbbbbbbbbb', 'Amor');

  const e1 = A.d.agregar({ texto: 'Hoy fuimos por tacos 🌮', foto: jpg(400 * 1024) });   // foto de 3 pedazos
  await espera(100);
  const lb = B.d.lista();
  ok(lb.length === 1 && lb[0].texto === 'Hoy fuimos por tacos 🌮' && lb[0].autorNombre === 'David' && !lb[0].mia, 'la nota llega a la otra compu', JSON.stringify(lb));
  ok(lb[0].foto && fs.readFileSync(lb[0].foto).length === 400 * 1024, 'la foto llega completita (en pedazos)');
  ok(B.llegadas.length === 1, 'la otra compu se entera (para que una mascota avise)');
  ok(A.d.lista()[0].mia, 'en mi compu sale como mía');
  ok(!B.d.borrar(e1.id) && B.d.lista().length === 1, 'la otra persona no puede borrar lo mío');
  ok(A.d.borrar(e1.id) && A.d.lista().length === 0, 'yo sí puedo borrar lo mío');
  await espera(50);
  ok(B.d.lista().length === 0 && !fs.existsSync(lb[0].foto), 'el borrado llega a la otra compu (y su foto)');

  // ataques: B no puede inventar entradas como si fueran de A, ni borrar las de A
  const e2 = A.d.agregar({ texto: 'te quiero' }); await espera(30);
  await A.d.recibir({ de: { id: B.d && 'bbbbbbbbbbbbbbbb' }, m: { t: 'diario-entrada', e: { id: e2.id, autor: 'aaaaaaaaaaaaaaaa', borrado: true } } });
  ok(A.d.lista().length === 1, 'la otra compu no puede borrar mis entradas');
  await A.d.recibir({ de: { id: 'bbbbbbbbbbbbbbbb' }, m: { t: 'diario-entrada', e: { id: 'cccccccccccccccc', autor: 'dddddddddddddddd', texto: 'falsa' } } });
  ok(A.d.lista().length === 1, 'no acepta entradas que se hacen pasar por otra compu');
  await A.d.recibir({ de: { id: 'bbbbbbbbbbbbbbbb' }, m: { t: 'diario-entrada', e: { id: '../../x', autor: 'bbbbbbbbbbbbbbbb', texto: 'ruta' } } });
  ok(A.d.lista().length === 1, 'ids raros (rutas) no pasan');
  let tiro = false; try { A.d.agregar({ texto: '', foto: 'data:image/png;base64,iVBOR' }); } catch { tiro = true; }
  ok(tiro, 'solo acepta fotos JPEG de verdad');

  // sin conexión: se escribe y al reconectar se pone al día (incluida la foto)
  enLinea = false;
  const e3 = B.d.agregar({ texto: 'cuando no estabas', foto: jpg(20000) });
  await espera(30); ok(!A.d.lista().some((e) => e.id === e3.id), 'sin conexión no llega todavía');
  enLinea = true; B.d.alConectar('aaaaaaaaaaaaaaaa'); A.d.alConectar('bbbbbbbbbbbbbbbb');
  await espera(150);
  const nueva = A.d.lista().find((e) => e.id === e3.id);
  ok(nueva && nueva.foto && B.d.lista().length === 2, 'al reconectar se pone al día solito', JSON.stringify(A.d.lista()));
  ok(JSON.parse(fs.readFileSync(path.join(base, 'aaaaaaaaaaaaaaaa', 'diario', 'diario.json'), 'utf8')).entradas.length >= 2, 'se guarda en diario.json');
  fs.rmSync(base, { recursive: true });
  console.log('RESUMEN', fallas ? fallas + ' FALLAS' : 'TODO BIEN');
})();
