// Vida social de los compas (4.21, ajuste general.vidaSocial): amistades de arranque, peleítas con reconciliación y antojos por clima/hora.
// Lógica pura: sin Electron ni pantalla. Los datos viven en src/social.json; el renderer solo ejecuta lo que decide esto (renderer/social.js).
// "Sin crecer": nada de esto sube niveles ni suma galletas; solo mueve la cercanía (vida.amistad) y habla/come.
export const clavePar = (a, b) => [a, b].sort().join('|');
const mismo = (x, k1, k2) => clavePar(x.a, x.b) === clavePar(k1, k2);
const en = (r, azar) => r[0] + azar * (r[1] - r[0]);

// cercanía inicial entre dos especies (0 si no hay semilla)
export function semilla(datos, kindA, kindB) { return (datos.semillas || []).find((s) => mismo(s, kindA, kindB))?.valor || 0; }
export function pique(datos, kindA, kindB) { return (datos.piques || []).find((s) => mismo(s, kindA, kindB)) || null; }

// ¿empieza una peleíta entre estos dos? Solo piques conocidos, amigos que no estén ya peleados. azar en [0,1)
export function decidirPeleita(datos, { kindA, kindB, amistad, peleados, azar }) {
  const p = datos.peleita || {}, q = pique(datos, kindA, kindB);
  if (!q || peleados || (amistad || 0) < (p.amistadMinima ?? 0) || azar >= (p.probabilidadPorRevision ?? 0.5)) return null;
  return { motivo: q.motivo };
}
// resultado de contentarse: cuánto sube la cercanía y cuántos segundos dura el enojo
export function peleita(datos, azar) { const p = datos.peleita || {}; return { dura: en(p.duracionSeg || [40, 90], azar), castigo: p.castigo ?? 0.02, premio: p.premioReconciliar ?? 0.05 }; }
export const siguienteRevision = (datos, azar) => en(datos.peleita?.revisionSeg || [90, 180], azar);
export const siguienteAntojo = (datos, azar) => en(datos.antojos?.esperaSeg || [240, 480], azar);

// antojo del momento: por la noche, leche; si no, según el clima (tipo: lluvia|nieve|frio|calor|sol|nublado o null). hambre: 0..1 del compa
export function antojo(datos, { clima, noche, hambre = 0, azar = 0 }) {
  const a = datos.antojos || {};
  const lista = noche && a.porHora?.noche ? [a.porHora.noche] : (clima && a.porClima?.[clima]) || a.sinClima || [];
  if (!lista.length) return null;
  const x = lista[Math.floor(azar * lista.length) % lista.length];
  return { ...x, hambreDespues: Math.max(0, hambre - (x.hambre || 0)) };
}
export const frase = (lista, azar) => (lista && lista.length ? lista[Math.floor(azar * lista.length) % lista.length] : '');
