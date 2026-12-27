// Lógica pura de 'cv probar-pc' (sin Electron, sin red, sin PowerShell): veredictos y reporte para pegar en el hilo.
// Entrada: el JSON que deja windows/probar-pc.ps1 + lista.json. Salida: texto Markdown. Probado en app/pruebas/probar-pc-test.js.
const ICONO = { ok: '✅', aviso: '⚠️', mal: '❌', sin: '➖' };

// "mayor es peor" (RAM, GPU…) con umbral {aviso, mal}; "menor es peor" (cuadros activos) con {aviso_menor, mal_menor}.
function veredicto(valor, u) {
  if (valor == null || !u || !Number.isFinite(+valor)) return 'sin';
  const v = +valor;
  if (u.mal != null && v >= u.mal) return 'mal';
  if (u.aviso != null && v >= u.aviso) return 'aviso';
  if (u.mal_menor != null && v < u.mal_menor) return 'mal';
  if (u.aviso_menor != null && v < u.aviso_menor) return 'aviso';
  if (u.aviso_mayor != null && v > u.aviso_mayor) return 'aviso';
  return 'ok';
}

// cuadros: { segundos, dibujados, saltados } → por segundo
function porSeg(c) {
  if (!c || !(c.segundos > 0)) return null;
  const r = (n) => Math.round((n / c.segundos) * 10) / 10;
  return { dibujados: r(c.dibujados || 0), saltados: r(c.saltados || 0) };
}

const peor = (vs) => ['mal', 'aviso', 'ok'].find((x) => vs.includes(x)) || 'sin';
const num = (v, d = '') => (v == null ? '—' : `${v}${d}`);

function filaMedicion(nombre, valor, clave, umbrales, sufijo) {
  const v = veredicto(valor, umbrales[clave]);
  return { v, texto: `| ${nombre} | ${num(valor, sufijo)} | ${ICONO[v]} |` };
}

function evaluar(rep, lista) {
  const U = lista.umbrales, filas = [], vs = [];
  for (const fase of ['quieto', 'activo']) {
    const f = rep.fases?.[fase]; if (!f) continue;
    const m = f.medicion || {}, c = porSeg(f.cuadros);
    const cs = [
      ['RAM privada', m.ram_privada_mb_prom, 'ram_privada_mb', ' MB'],
      ['GPU 3D', m.gpu_3d_pct_prom, 'gpu_3d_pct_prom', ' %'],
      ['VRAM', m.vram_mb_prom, 'vram_mb_prom', ' MB'],
      ['CPU', m.cpu_pct_total, 'cpu_pct_total', ' %'],
    ].map(([n, val, k, s]) => filaMedicion(n, val, k, U, s));
    if (c) cs.push(filaMedicion('Cuadros dibujados/s', c.dibujados, fase === 'activo' ? 'dibujados_por_seg_activo' : 'dibujados_por_seg_quieto', U, ''), { v: 'sin', texto: `| Cuadros saltados/s | ${c.saltados} | ➖ |` });
    else cs.push({ v: 'sin', texto: '| Cuadros | no se pudo contar | ➖ |' });
    for (const x of cs) vs.push(x.v);
    filas.push({ fase, aviso: m.cerro_sola_durante_medicion ? 'La app se cerró sola durante la medición: repetir.' : '', juego: !!m.juego_abierto, cs });
  }
  const resp = rep.respuestas || [], porId = new Map(resp.map((r) => [r.id, r]));
  const pruebas = lista.pruebas.map((p) => ({ ...p, estado: porId.get(p.id)?.estado || 'sin', nota: porId.get(p.id)?.nota || '' }));
  const malas = pruebas.filter((p) => p.estado === 'mal'), criticasSin = pruebas.filter((p) => p.critica && p.estado === 'sin');
  return { filas, pruebas, malas, criticasSin, medidas: peor(vs), cuenta: { ok: pruebas.filter((p) => p.estado === 'ok').length, mal: malas.length, omitida: pruebas.filter((p) => p.estado === 'omitida').length, sin: pruebas.filter((p) => p.estado === 'sin').length } };
}

function informe(rep, lista, antes) {
  const e = evaluar(rep, lista), pc = rep.pc || {}, L = [];
  const global = e.malas.length || e.medidas === 'mal' ? 'mal' : e.medidas === 'aviso' || e.criticasSin.length ? 'aviso' : 'ok';
  L.push(`## Prueba en PC real · app ${rep.app?.version || '?'} ${ICONO[global]}`);
  L.push(`${rep.fecha || ''} · ${pc.cpu || 'CPU ?'} · ${num(pc.ram_gb, ' GB')} · ${pc.gpu || 'GPU ?'} · ${pc.windows || 'Windows ?'}`);
  L.push(`Modo: ${rep.modo === 'instalada' ? 'app instalada (datos reales, solo lectura)' : 'copia temporal con datos vacíos'} · permiso de: ${rep.permiso?.ok_de || '—'}`);
  for (const f of e.filas) {
    L.push('', `### Mediciones · ${f.fase} (${lista.fases[f.fase]?.segundos || '?'} s)`);
    if (f.aviso) L.push(`> ${f.aviso}`);
    if (f.juego) L.push('> Había un juego abierto durante la medición: los números no son de fiar.');
    L.push('| Qué | Valor | |', '|---|---|---|', ...f.cs.map((x) => x.texto));
  }
  if (antes) {
    const a = evaluar(antes, lista).filas.find((x) => x.fase === 'quieto'), b = e.filas.find((x) => x.fase === 'quieto');
    const ra = antes.fases?.quieto?.medicion?.ram_privada_mb_prom, rb = rep.fases?.quieto?.medicion?.ram_privada_mb_prom;
    if (a && b && ra != null && rb != null) L.push('', `Contra la medición anterior (${antes.app?.version || '?'}): RAM privada en reposo ${ra} → ${rb} MB (${rb - ra >= 0 ? '+' : ''}${rb - ra}).`);
  }
  L.push('', `### Pruebas guiadas: ${e.cuenta.ok} bien · ${e.cuenta.mal} mal · ${e.cuenta.omitida} omitidas · ${e.cuenta.sin} sin contestar`);
  L.push('| | Prueba | Nota |', '|---|---|---|');
  for (const p of e.pruebas) L.push(`| ${p.estado === 'ok' ? '✅' : p.estado === 'mal' ? '❌' : p.estado === 'omitida' ? '⏭️' : '➖'}${p.critica ? ' ★' : ''} | ${p.titulo} | ${p.nota.replace(/\|/g, '/').replace(/\n/g, ' ')} |`);
  L.push('', '★ = prueba crítica para 5.0.0.');
  if (e.malas.length) L.push('', '**Fallaron:** ' + e.malas.map((p) => `${p.titulo}${p.nota ? ` (${p.nota})` : ''}`).join('; '));
  if (e.criticasSin.length) L.push('', '**Críticas sin probar:** ' + e.criticasSin.map((p) => p.titulo).join('; '));
  return L.join('\n') + '\n';
}

module.exports = { veredicto, porSeg, evaluar, informe };
