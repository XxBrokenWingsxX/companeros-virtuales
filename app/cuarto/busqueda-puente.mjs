// Puente del cuartito con el worker del modelo: pide los archivos al proceso principal (verificados) y arma la sesión.
export async function abrirModelo(api) {
  const f = await api.archivos();
  if (!f || f.error) throw new Error((f && f.error) || 'sin modelo');
  const w = new Worker(new URL('./busqueda-worker.mjs', import.meta.url), { type: 'module' });
  const pend = new Map(); let n = 0;
  w.onmessage = ({ data }) => { const p = pend.get(data.id); if (!p) return; pend.delete(data.id); data.error ? p.mal(new Error(data.error)) : p.ok(data); };
  w.onerror = (e) => { for (const p of pend.values()) p.mal(new Error(e.message || 'worker')); pend.clear(); };
  const llamar = (msg) => new Promise((ok, mal) => { const id = ++n; pend.set(id, { ok, mal }); w.postMessage({ id, ...msg }); });
  try { await llamar({ cmd: 'cargar', modelo: f['model.onnx'], vocab: new TextDecoder().decode(f['vocab.txt']) }); }
  catch (e) { w.terminate(); throw e; }
  return { embed: async (textos) => (await llamar({ cmd: 'embed', textos })).vectores, cerrar: () => w.terminate() };
}
