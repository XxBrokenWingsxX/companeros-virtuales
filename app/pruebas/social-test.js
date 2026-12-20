// node pruebas/social-test.js — 4.21: semillas, peleítas, antojos (lógica pura, sin Electron)
let fallas = 0; const ok = (n, c, x = '') => { if (!c) fallas++; console.log(c ? 'OK   ' : 'FALLA', n, x); };
(async () => {
  const S = await import('../src/social.mjs'); const D = require('../src/social.json');
  ok('Capi y Tibu arrancan como mejores amigos', S.semilla(D, 'tibu', 'capi') >= 0.4);
  ok('sin semilla = 0', S.semilla(D, 'capi', 'serpi') === 0);
  ok('Serpi y Salchicha se pican', !!S.pique(D, 'zana', 'serpi') && !S.pique(D, 'capi', 'tibu'));
  ok('peleíta empieza con azar bajo', !!S.decidirPeleita(D, { kindA: 'serpi', kindB: 'zana', amistad: 0.3, peleados: false, azar: 0.1 }));
  ok('no con azar alto, ni si ya pelean, ni sin pique', !S.decidirPeleita(D, { kindA: 'serpi', kindB: 'zana', amistad: 0.3, peleados: false, azar: 0.9 }) && !S.decidirPeleita(D, { kindA: 'serpi', kindB: 'zana', amistad: 0.3, peleados: true, azar: 0.1 }) && !S.decidirPeleita(D, { kindA: 'capi', kindB: 'tibu', amistad: 0.9, peleados: false, azar: 0 }));
  const p = S.peleita(D, 0.5); ok('la peleíta dura y al final premia más de lo que castiga', p.dura >= 40 && p.dura <= 90 && p.premio > p.castigo);
  const a = S.antojo(D, { clima: 'lluvia', noche: false, hambre: 0.5, azar: 0 }); ok('lluvia = chocolate', /chocolat/.test(a.texto) && a.hambreDespues < 0.5);
  ok('noche = leche', /leche/.test(S.antojo(D, { clima: 'lluvia', noche: true, azar: 0 }).texto));
  ok('sin clima también antoja', !!S.antojo(D, { clima: null, noche: false, azar: 0.5 }));
  ok('revisión y antojo dentro de rango', S.siguienteRevision(D, 0) === 90 && S.siguienteAntojo(D, 1) === 480);
  console.log(fallas ? 'HAY FALLAS ' + fallas : 'TODO BIEN'); process.exit(fallas ? 1 : 0);
})();
