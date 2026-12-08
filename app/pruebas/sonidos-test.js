// 4.7: voces tiernas (general.sonidosTiernos) con un AudioContext de mentiras: qué ondas y tonos se piden.
let fallas = 0; const ok = (n, c, x = '') => { if (!c) fallas++; console.log(c ? 'OK   ' : 'FALLA', n, x); };
const osc = [];
const rampa = () => ({ value: 0, setValueAtTime(v) { this.value = v; }, exponentialRampToValueAtTime() {} });
const nodo = (extra) => ({ connect: (d) => d, start() {}, stop() {}, ...extra });
const falso = { state: 'running', currentTime: 0, destination: {}, createOscillator() { const o = nodo({ type: 'sine', frequency: rampa() }); osc.push(o); return o; }, createGain: () => nodo({ gain: rampa() }) };

(async () => {
  const { crearSonidos, vozDe } = await import('../renderer/sonidos.js');
  const KINDS = ['capi', 'tibu', 'zana', 'cala', 'flan', 'yemita', 'bolita', 'serpi', 'murloc', 'mailo'];
  const tiernas = KINDS.map((k) => vozDe(k, '', true));
  ok('cada compa tiene su voz tierna, redonda y más aguda', tiernas.every((v, i) => v.tipo === 'sine' && v.f > vozDe(KINDS[i]).f) && new Set(tiernas.map((v) => v.f)).size === KINDS.length);
  ok('un modelo propio también tiene voz tierna', vozDe('ext_x', 'Luna', true).f > vozDe('ext_x', 'Luna').f);

  const world = { general: { sonidos: true, volumen: 60, balbuceo: true, balbuceoVol: 60, sonidosTiernos: false } };
  const sonar = crearSonidos(world, falso);
  const pet = (kind) => ({ kind, cfg: { volumen: 70 } });
  const ondas = (f) => { osc.length = 0; f(); return osc.map((o) => o.type); };
  ok('apagado: el ñam suena como siempre (cuadrada)', ondas(() => sonar('nam', pet('capi'))).join() === 'square,square');
  ok('apagado: Zana habla con onda cuadrada', ondas(() => sonar.habla(pet('zana'), 'hola amiga')).every((t) => t === 'square'));
  world.general.sonidosTiernos = true;
  for (const k of KINDS) {
    const t = ondas(() => { sonar.habla(pet(k), 'hola amiga, ¿cómo estás?'); sonar('nam', pet(k)); sonar('error', pet(k)); });
    ok(`tierno: ${k} no usa ondas ásperas`, t.length > 0 && t.every((x) => x === 'sine' || x === 'triangle'), t.join());
  }
  world.general.sonidos = false;
  ok('con los sonidos apagados no suena nada', !ondas(() => sonar('pop', pet('capi'))).length);
  console.log(fallas ? `\n${fallas} FALLAS` : '\nTodo bien'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('FALLA', e); process.exit(1); });
