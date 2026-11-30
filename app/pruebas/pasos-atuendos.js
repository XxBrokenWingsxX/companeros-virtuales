module.exports = async ({ ventanas, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await espera(3000);
  const casos = [[0,3,'nieve'],[2,0,'frio'],[7,3,'frio'],[12,3,'nublado'],[15,0,'sol'],[16,3,'nublado'],[21,0,'sol'],[26,0,'sol'],[33,0,'calor'],[8,61,'lluvia'],[20,61,'lluvia'],[10,61,'lluvia']];
  for (const [t, code, tipo] of casos) {
    const r = await O(`(() => { const w = __mascotas; w.clima = { temp: ${t}, sens: ${t}, viento: 25, code: ${code}, dia: true, tipo: '${tipo}' }; const p = w.pets[0]; p.setState('espera', 99); p.air = false; return p.ropa().join('+'); })()`);
    console.log('ATUENDO', t + '° ' + tipo + ' (code ' + code + '):', r || '(nada)');
  }
  const off = await O(`(() => { const w = __mascotas; w.ajustes.clima.atuendos = false; w.clima = { temp: 15, sens: 15, viento: 0, code: 0, dia: true, tipo: 'sol' }; return w.pets[0].ropa().join('+'); })()`);
  console.log('ATUENDO apagado 15° sol:', off || '(nada)');
};
