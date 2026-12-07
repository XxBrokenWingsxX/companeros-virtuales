// Worker de la búsqueda inteligente: onnxruntime-web (wasm, CPU) + MiniLM. Vive solo mientras se usa (el motor lo termina).
import * as ort from '../node_modules/onnxruntime-web/dist/ort.wasm.min.mjs';
import { crearTokenizador, agrupar } from './busqueda-modelo.mjs';

ort.env.wasm.wasmPaths = new URL('../node_modules/onnxruntime-web/dist/', import.meta.url).href;
ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
let sesion = null, token = null;

const responder = (id, datos, tr) => postMessage({ id, ...datos }, tr || []);
onmessage = async ({ data: { id, cmd, modelo, vocab, textos } }) => {
  try {
    if (cmd === 'cargar') {
      token = crearTokenizador(vocab);
      sesion = await ort.InferenceSession.create(new Uint8Array(modelo), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
      responder(id, { ok: true });
    } else if (cmd === 'embed') {
      const vs = [];
      for (const t of textos) {
        const k = token(t), L = k.input_ids.length, big = (a) => new ort.Tensor('int64', BigInt64Array.from(a, BigInt), [1, L]);
        const r = await sesion.run({ input_ids: big(k.input_ids), attention_mask: big(k.attention_mask), token_type_ids: big(k.token_type_ids) });
        const o = r.last_hidden_state || Object.values(r)[0];
        vs.push(agrupar(o.data, L, o.dims[2], k.attention_mask));
      }
      responder(id, { vectores: vs }, vs.map((v) => v.buffer));
    }
  } catch (e) { responder(id, { error: String(e && e.message || e) }); }
};
