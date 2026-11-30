// node pruebas/firma-test.js — revisa la lógica de la firma sin Windows (PowerShell falso)
const { crearVerificador, esNuestra, HUELLA } = require('../src/firma');
let fallas = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FALLA', m); if (!c) fallas++; };
const falso = (resp) => (_exe, _args, opts, cb) => { falso.ultimo = opts; setImmediate(() => typeof resp === 'string' ? cb(null, resp) : cb(resp)); };
(async () => {
  ok(esNuestra({ estado: 'UnknownError', huella: HUELLA }), 'casera sin confianza de Windows pero huella nuestra: pasa');
  ok(esNuestra({ estado: 'Valid', huella: HUELLA.toLowerCase() }), 'válida con huella nuestra: pasa');
  ok(!esNuestra({ estado: 'HashMismatch', huella: HUELLA }), 'archivo cambiado después de firmar: no pasa');
  ok(!esNuestra({ estado: 'NotSigned', huella: '' }), 'sin firma: no pasa');
  ok(!esNuestra({ estado: 'Valid', huella: 'AAAA' }), 'firma válida de otro: no pasa');
  const exigir = crearVerificador({ modo: () => 'exigir', correr: falso(JSON.stringify({ estado: 'NotSigned', huella: '' })) });
  ok(typeof (await exigir(['x'], "C:\\Temp\\a';calc;'.exe")) === 'string', 'en modo exigir rechaza sin firma');
  ok(falso.ultimo.env.CV_ARCHIVO === "C:\\Temp\\a';calc;'.exe", 'la ruta viaja por variable de entorno, no dentro del comando');
  const avisar = crearVerificador({ modo: () => 'avisar', correr: falso(JSON.stringify({ estado: 'NotSigned', huella: '' })) });
  ok((await avisar(['x'], 'a.exe')) === null, 'en modo avisar deja pasar (solo anota)');
  const buena = crearVerificador({ modo: () => 'exigir', correr: falso(JSON.stringify({ estado: 'UnknownError', huella: HUELLA })) });
  ok((await buena(['x'], 'a.exe')) === null, 'en modo exigir deja pasar la nuestra');
  const rota = crearVerificador({ modo: () => 'exigir', correr: falso(new Error('no hay powershell')) });
  ok(typeof (await rota(['x'], 'a.exe')) === 'string', 'si PowerShell falla, en exigir no se instala');
  // servicio nativo (WinVerifyTrust): se usa primero y PowerShell queda de respaldo
  const nativo = (resp) => async (pide, args) => { nativo.ultimo = { pide, args }; if (resp instanceof Error) throw resp; return resp; };
  const sinPS = () => { throw new Error('no debía usarse PowerShell'); };
  const n1 = crearVerificador({ modo: () => 'exigir', correr: sinPS, pedir: nativo({ estado: 'UnknownError', huella: HUELLA }) });
  ok((await n1(['x'], 'C:\\Temp\\a.exe')) === null, 'nativo: la nuestra pasa sin abrir PowerShell');
  ok(nativo.ultimo.pide === 'firma.leer' && nativo.ultimo.args.archivo === 'C:\\Temp\\a.exe', 'nativo: pide firma.leer con la ruta como dato');
  const n2 = crearVerificador({ modo: () => 'exigir', correr: sinPS, pedir: nativo({ estado: 'HashMismatch', huella: HUELLA }) });
  ok(typeof (await n2(['x'], 'a.exe')) === 'string', 'nativo: archivo alterado no pasa en exigir');
  const n3 = crearVerificador({ modo: () => 'exigir', correr: sinPS, pedir: nativo({ estado: 'NotSigned', huella: '' }) });
  ok(typeof (await n3(['x'], 'a.exe')) === 'string', 'nativo: sin firma no pasa en exigir');
  const n4 = crearVerificador({ modo: () => 'exigir', correr: falso(JSON.stringify({ estado: 'UnknownError', huella: HUELLA })), pedir: nativo(new Error('sin servicio nativo')) });
  ok((await n4(['x'], 'a.exe')) === null, 'si el nativo no está, PowerShell lo revisa igual');
  const n5 = crearVerificador({ modo: () => 'exigir', correr: falso(JSON.stringify({ estado: 'NotSigned', huella: '' })), pedir: nativo({ cosa: 'rara' }) });
  ok(typeof (await n5(['x'], 'a.exe')) === 'string', 'si el nativo contesta algo raro, se usa PowerShell y manda su resultado');
  console.log('RESUMEN', fallas ? fallas + ' FALLAS' : 'TODO BIEN');
  process.exit(fallas ? 1 : 0);
})();
