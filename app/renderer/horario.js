// Horario propio de cada compa (4.11, ajuste rutinas.porHora). Funciones puras: se prueban sin ventana (pruebas/horario-test.js).
// Cada compa corre su día unos minutos antes o después que los demás, según su id y su forma de ser.
export const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const SESGO = { dormilon: 40, tranquilo: 10, jugueton: -10, normal: 0 };
// minutos que se corre su día respecto al horario base (entre -35 y +75)
export function desfase(id, personalidad) { return (hash(id) % 61) - 30 + (SESGO[personalidad] ?? 0); }
export const minutosDe = (hhmm) => { const [h, m] = String(hhmm || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const entre = (m, a, b) => { a = ((a % 1440) + 1440) % 1440; b = ((b % 1440) + 1440) % 1440; return a <= b ? m >= a && m < b : m >= a || m < b; };
// bloques del día (minutos desde las 0:00) con la hora de desayuno y sus ventanas
export const BLOQUES = { desayuno: [0, 60], chamba: [150, 240], siesta: [420, 465], cena: [720, 780], jugar: [800, 880] };
// el día en curso de un compa: devuelve la clave del bloque, o null (m = minutos del día; base = { desayuno, siesta?, piyama })
export function bloqueDe(m, base, d = 0) {
  const des = minutosDe(base.desayuno ?? '08:00'), sie = minutosDe(base.siesta ?? '15:00');
  const ini = { desayuno: des + d, chamba: des + 150 + d, siesta: sie + d, cena: minutosDe('20:00') + d, jugar: minutosDe('21:00') + d };
  const dur = { desayuno: 60, chamba: 90, siesta: 45, cena: 60, jugar: 60 };
  for (const k of Object.keys(ini)) if (entre(m, ini[k], ini[k] + dur[k])) return k;
  return null;
}
