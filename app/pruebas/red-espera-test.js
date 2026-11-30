// node pruebas/red-espera-test.js — la otra compu apagada no se vuelve a llamar a cada rato.
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { Red } = require('../src/red.js');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'red-espera-'));
const ID = 'abcdef0123456789';
const aj = { red: { nombreEquipo: 'Prueba', portapapeles: false, emparejados: [{ id: ID, nombre: 'Otra', ip: '192.168.1.50', puerto: 47999 }] } };
const r = new Red({ carpeta: path.join(tmp, 'a'), ajustes: () => aj, guardar: () => {}, descargas: path.join(tmp, 'd'), puerto: 47990 });
let llamadas = 0, responde = false;
r.abrir = async () => { llamadas++; if (!responde) throw new Error('connect ECONNREFUSED 192.168.1.50:47999'); return { nonceC: null, plano() {} }; };
let ok = 0; const bien = (m) => { ok++; console.log('ok  -', m); };
const ya = () => r.intentando?.clear();   // en la app esto lo hace un temporizador de 4 s

(async () => {
  await r.conectar(ID); ya(); assert.strictEqual(llamadas, 1); bien('primer intento sale');
  await r.conectar(ID); ya(); await r.conectar(ID); ya(); assert.strictEqual(llamadas, 1); bien('con la otra compu apagada no vuelve a llamar enseguida');
  const f = r.fallosConexion.get(ID);
  assert.strictEqual(f.n, 1); assert.ok(f.hasta - Date.now() > 10000 && f.hasta - Date.now() <= 15000); bien('la primera espera es de ~15 s');
  f.hasta = Date.now() - 1; await r.conectar(ID); ya(); assert.strictEqual(llamadas, 2);
  const f2 = r.fallosConexion.get(ID); assert.strictEqual(f2.n, 2); assert.ok(f2.hasta - Date.now() > 20000 && f2.hasta - Date.now() <= 30000); bien('pasada la espera reintenta, y la siguiente es el doble (~30 s)');
  for (let i = 0; i < 12; i++) { r.fallosConexion.get(ID).hasta = 0; await r.conectar(ID); ya(); }
  assert.ok(r.fallosConexion.get(ID).hasta - Date.now() <= 600000); bien('la espera nunca pasa de 10 min');
  r.encontrado({ txt: { id: ID, nombre: 'Otra' }, addresses: ['192.168.1.50'], port: 47999, name: 'Otra' }); ya();
  assert.ok(!r.fallosConexion.has(ID)); bien('si la otra compu reaparece en la red, se reinicia la espera');
  responde = true; await new Promise((x) => setTimeout(x, 10)); ya(); const antes = llamadas; await r.conectar(ID); ya();
  assert.ok(llamadas > antes && !r.fallosConexion.has(ID)); bien('si contesta, se borra la espera');
  console.log(`\n${ok} pruebas bien`); try { r.parar(); } catch {} fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0);
})().catch((e) => { console.error('FALLÓ:', e.stack); process.exit(1); });
