// Sala de compañeros (S6): el 3D solo dibuja. Las reglas (quién puede salir, qué pasos siguen) vienen de main
// (src/zona-salaCompas.js, puro) como una lista de pasos; aquí solo se caminan y se pintan. Se une a cuarto.js con `crearSala(ctx)`.
import * as THREE from 'three';

export function crearSala(ctx) {
  const { app, mascotas, estado, zonaG, dejar, rutaA, avisar, actualizar, abrirCaja, cerrarCaja, crear } = ctx;
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const vec = (a) => new THREE.Vector3(a[0], 0, a[1]);

  // objeto 3D de la zona por id de objeto ('puerta') para animarlo
  function objeto(id) {
    const z = zonaG(); if (!z) return null;
    return z.children.find((c) => { if (c.isSprite) return false; let si = false; c.traverse((x) => { if (x.userData?.zona?.id === 'zona-' + id) si = true; }); return si; }) || null;
  }
  const abrirObjeto = (id, si) => { const g = objeto(id); if (g) g.scale.x = si ? .22 : 1; };

  // camina un compa por una lista de puntos y avisa al llegar (con tope por si algo lo atora)
  function caminar(o, puntos, alFinal) {
    return new Promise((ok) => {
      const ruta = puntos.map((p) => (p.pos ? p : { pos: p }));
      ruta.at(-1).alLlegar = () => { alFinal?.(); ok(); };
      dejar(o); o.espera = 0; o.ruta = ruta;
      setTimeout(ok, 15000);
    });
  }

  async function correr({ pasos, compa }) {
    const o = mascotas.get(compa), c = estado().mascotas.find((m) => m.id === compa);
    if (!o || !pasos?.length) { if (pasos) for (const p of pasos) if (p.hacer === 'cambio') actualizar(await app.cuarto.compa(compa, p.cambios)); return; }
    const nombre = c?.nombre || 'Tu compa';
    for (const p of pasos) {
      if (p.hacer === 'caminar') {
        const aqui = o.cuarto !== 'salaCompas' ? (rutaA(o.cuarto, 'salaCompas') || []) : [];
        await caminar(o, [...aqui, vec(p.a)]);
      } else if (p.hacer === 'abrir') { abrirObjeto(p.objeto, true); await espera(500); }
      else if (p.hacer === 'cerrar') { abrirObjeto(p.objeto, false); await espera(400); }
      else if (p.hacer === 'despedirse') { avisar(`${nombre}: ${p.texto}`); await espera(900); }
      else if (p.hacer === 'cruzar') { await caminar(o, [new THREE.Vector3(o.pos.x, 0, -3.3)], () => { o.g.visible = false; }); }
      else if (p.hacer === 'aparecer') { o.cuarto = 'salaCompas'; o.pos.set(p.en[0], 0, p.en[1]); o.g.position.copy(o.pos); o.g.visible = true; }
      else if (p.hacer === 'cambio') { actualizar(await app.cuarto.compa(compa, p.cambios)); }
      else if (p.hacer === 'sentarse') { o.g.rotation.y = 0; o.espera = 12; }
    }
    avisar(pasos.some((p) => p.hacer === 'cruzar') ? `🖥️ ${nombre} ya anda en tu escritorio` : `🏡 ${nombre} se sentó en su cojín`);
  }

  // puerta o timbre sin compa elegido: se pregunta quién (main devuelve { elegir: [{ id, nombre }] })
  function menu(obj, elegir, titulo) {
    const hijos = elegir.length ? elegir.map((e) => crear('button', { textContent: e.nombre, onclick: async () => { cerrarCaja(); const r = await app.zona(obj.zona, obj.accion, obj.id, e.id); if (r?.error) avisar(r.error); else correr(r); } }))
      : [crear('p', { className: 'pista', textContent: obj.accion === 'salir' ? 'Todos andan en el escritorio.' : 'Todos están en casa.' })];
    abrirCaja('', crear('h2', { textContent: titulo }), crear('div', { className: 'fila' }, ...hijos));
  }
  return { correr, menu, abrirObjeto };
}
