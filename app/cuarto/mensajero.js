// Compa mensajero (S11): el 3D solo camina los pasos que main decide (src/mensajero.js, puro). Se une a cuarto.js con `crearMensajero(ctx)`.
// Revisa al abrir la casita y cada vez que main avisa que cambió algo (llegó una carta): si hay viaje, un compa lleva las cartas al buzón.
import * as THREE from 'three';

export function crearMensajero(ctx) {
  const { app, mascotas, zonaG, dejar, rutaA, avisar } = ctx;
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let enViaje = false;

  function objeto(id) {
    const z = zonaG(); if (!z) return null;
    return z.children.find((c) => { if (c.isSprite) return false; let si = false; c.traverse((x) => { if (x.userData?.zona?.id === 'zona-' + id) si = true; }); return si; }) || null;
  }
  function caminar(o, puntos) {
    return new Promise((ok) => {
      const ruta = puntos.map((p) => (p.pos ? p : { pos: p }));
      if (!ruta.length) return ok();
      ruta.at(-1).alLlegar = ok;
      dejar(o); o.espera = 0; o.ruta = ruta;
      setTimeout(ok, 20000);   // tope por si algo lo atora
    });
  }

  async function correr(v) {
    const o = mascotas.get(v.compa) || [...mascotas.values()][0];
    if (!o) return false;
    for (const p of v.pasos) {
      if (p.hacer === 'decir') { avisar(`${v.nombre}: ${p.texto}`); await espera(900); }
      else if (p.hacer === 'cruzar') { const r = o.cuarto !== p.cuarto ? (rutaA(o.cuarto, p.cuarto) || []) : []; if (r.length) await caminar(o, r); }
      else if (p.hacer === 'caminar') await caminar(o, [new THREE.Vector3(p.a[0], 0, p.a[1])]);
      else if (p.hacer === 'dejar') { const g = objeto(p.objeto); if (g) { g.scale.y = 1.25; setTimeout(() => { g.scale.y = 1; }, 450); } await espera(500); }
      else if (p.hacer === 'aviso') avisar(p.texto);
    }
    return true;
  }

  // una sola a la vez; si falla, no se marca como entregada y se reintenta en la siguiente revisión
  async function revisar() {
    if (enViaje) return;
    enViaje = true;
    try {
      const v = await app.mensajero.pide();
      if (v && await correr(v)) await app.mensajero.entregadas(v.cartas);
    } catch { /* se reintenta luego */ } finally { enViaje = false; }
  }
  return { revisar, correr };
}
