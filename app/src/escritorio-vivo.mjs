// S14 "Escritorio vivo" (4.22+, puro: sin Electron ni pantalla). Datos: app/escritorio-vivo.json.
//   - Modo concentración: si lo que tienes al frente es trabajo (Word, Excel, código...) un buen rato, los compas se sientan a
//     "trabajar" y de vez en cuando te recuerdan tomar agua y descansar. Solo se mira el nombre del programa, nunca su contenido.
//   - Reaccionar a lo que ves: según el título que suena/se ve (cocina, reggaetón, terror) eligen una reacción.
// La parte visual vive en renderer/escritorio-vivo.js; aquí solo se decide QUÉ pasa y CUÁNDO (el tiempo entra como parámetro).

const MIN = 60000;

// Máquina de estados de la concentración. `app(esTrabajo, t)` dice qué hay al frente; `paso(t)` devuelve eventos nuevos:
// 'entrar' | 'agua' | 'pausa' | 'salir'. Los saltos breves a otro programa (menos de minutosParaSalir) no cuentan como salir.
export function crearConcentracion(cfg) {
  const c = { minutosParaEntrar: 5, minutosParaSalir: 2, aguaCadaMin: 45, pausaCadaMin: 90, ...(cfg || {}) };
  let trabajo = false, ultimoT = -Infinity, racha = null, dentro = false, proxAgua = 0, proxPausa = 0;
  return {
    get dentro() { return dentro; },
    app(esTrabajo, t) { trabajo = !!esTrabajo; if (trabajo) ultimoT = t; },
    paso(t) {
      const ev = [];
      if (trabajo) ultimoT = t;
      const activo = t - ultimoT < c.minutosParaSalir * MIN;
      if (!activo) {
        racha = null;
        if (dentro) { dentro = false; ev.push('salir'); }
        return ev;
      }
      if (racha == null) racha = t;
      if (!dentro && t - racha >= c.minutosParaEntrar * MIN) {
        dentro = true; ev.push('entrar');
        proxAgua = t + c.aguaCadaMin * MIN; proxPausa = t + c.pausaCadaMin * MIN;
      }
      if (dentro) {
        if (t >= proxPausa) { ev.push('pausa'); proxPausa = t + c.pausaCadaMin * MIN; proxAgua = Math.max(proxAgua, t + 20 * MIN); }   // la pausa ya incluye "agua"
        else if (t >= proxAgua) { ev.push('agua'); proxAgua = t + c.aguaCadaMin * MIN; }
      }
      return ev;
    },
  };
}

// Qué regla de pantalla aplica a lo que suena/se ve. media = world.media (tipo: musica|video, titulo, artista). null si ninguna.
export function reaccionPantalla(media, reglas) {
  if (!media?.activo) return null;
  const texto = [media.titulo, media.artista].filter(Boolean).join(' ');
  if (!texto) return null;
  for (const r of reglas || []) {
    if (r.tipo && r.tipo !== media.tipo) continue;
    if (new RegExp(r.re, 'i').test(texto)) return r;
  }
  return null;
}

// Cada cuántos segundos se repite la reacción de una regla (aplausos/susto): [min, max] o nada.
export function proximaVez(regla, azar = Math.random) {
  const [a, b] = regla?.cadaSeg || (regla?.accion === 'aplaudir' ? [45, 90] : [null]);
  return a == null ? null : a + azar() * (b - a);
}
