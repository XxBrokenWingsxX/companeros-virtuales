// cv probar-pc: lista, veredictos e informe (lógica pura, sin Windows).
const fs = require('fs'), path = require('path');
const lista = require('./kit-pc/lista.json');
const { veredicto, porSeg, evaluar, informe } = require('./kit-pc/informe');
let mal = 0; const ok = (n, c) => { console.log((c ? '✔ ' : '✘ ') + n); if (!c) mal++; };
const ids = lista.pruebas.map((p) => p.id);
ok('ids únicos y cada prueba trae título, pasos y esperado', new Set(ids).size === ids.length && lista.pruebas.every((p) => p.titulo && p.pasos?.length && p.esperado));
ok('hay pruebas críticas', lista.pruebas.some((p) => p.critica));
ok('veredicto: mayor es peor', veredicto(700, lista.umbrales.ram_privada_mb) === 'ok' && veredicto(950, lista.umbrales.ram_privada_mb) === 'aviso' && veredicto(1300, lista.umbrales.ram_privada_mb) === 'mal');
ok('veredicto: menor es peor (cuadros activos)', veredicto(30, lista.umbrales.dibujados_por_seg_activo) === 'ok' && veredicto(15, lista.umbrales.dibujados_por_seg_activo) === 'aviso' && veredicto(5, lista.umbrales.dibujados_por_seg_activo) === 'mal');
ok('veredicto: reposo que dibuja de más avisa', veredicto(2, lista.umbrales.dibujados_por_seg_quieto) === 'ok' && veredicto(25, lista.umbrales.dibujados_por_seg_quieto) === 'aviso');
ok('veredicto sin dato = sin', veredicto(null, lista.umbrales.cpu_pct_total) === 'sin' && veredicto('x', lista.umbrales.cpu_pct_total) === 'sin');
ok('porSeg', JSON.stringify(porSeg({ segundos: 20, dibujados: 400, saltados: 100 })) === '{"dibujados":20,"saltados":5}' && porSeg(null) === null);
const m = (ram, gpu) => ({ ram_privada_mb_prom: ram, gpu_3d_pct_prom: gpu, vram_mb_prom: 200, cpu_pct_total: 2, cerro_sola_durante_medicion: false, juego_abierto: false });
const rep = {
  fecha: '2026-12-28 10:00', modo: 'copia', permiso: { ok_de: 'David' }, pc: { cpu: 'i5-11400F', ram_gb: 16, gpu: 'GTX 1050 Ti', windows: 'Windows 11' }, app: { version: '4.37.0' },
  fases: { quieto: { medicion: m(700, 5), cuadros: { segundos: 30, dibujados: 30, saltados: 600 } }, activo: { medicion: m(760, 9), cuadros: { segundos: 20, dibujados: 560, saltados: 0 } } },
  respuestas: [{ id: 'abre', estado: 'ok', nota: '' }, { id: 'arrastrar', estado: 'mal', nota: 'se traba | tras F11' }, { id: 'visita', estado: 'omitida', nota: '' }],
};
const e = evaluar(rep, lista);
ok('evaluar: cuenta pruebas', e.cuenta.ok === 1 && e.cuenta.mal === 1 && e.cuenta.omitida === 1 && e.cuenta.sin === lista.pruebas.length - 3);
ok('evaluar: críticas sin probar', e.criticasSin.every((p) => p.critica) && e.criticasSin.length > 0);
const md = informe(rep, lista, null);
ok('informe: encabezado con versión y PC', md.includes('app 4.37.0') && md.includes('GTX 1050 Ti'));
ok('informe: falla con una prueba mala → ❌', md.split('\n')[0].includes('❌') && md.includes('**Fallaron:** ') && md.includes('se traba / tras F11'));
ok('informe: cuadros por segundo', md.includes('| Cuadros dibujados/s | 28 |') && md.includes('| Cuadros dibujados/s | 1 |'));
const bien = { ...rep, respuestas: lista.pruebas.map((p) => ({ id: p.id, estado: 'ok' })) };
ok('informe: todo bien → ✅', informe(bien, lista, null).split('\n')[0].includes('✅'));
ok('informe: --antes compara RAM', informe(rep, lista, { ...rep, app: { version: '4.36.0' }, fases: { quieto: { medicion: m(650, 5) } } }).includes('650 → 700 MB (+50)'));
ok('informe: sin cuadros no truena', informe({ ...rep, fases: { quieto: { medicion: m(700, 5), cuadros: null } } }, lista, null).includes('no se pudo contar'));
ok('informe: la app cerrada sola se avisa', informe({ ...rep, fases: { quieto: { medicion: { ...m(1, 1), cerro_sola_durante_medicion: true } } } }, lista, null).includes('Repetir') || informe({ ...rep, fases: { quieto: { medicion: { ...m(1, 1), cerro_sola_durante_medicion: true } } } }, lista, null).includes('repetir'));
const rutaPs1 = path.join(__dirname, '../../herramientas/windows/probar-pc.ps1'); // 'cv pruebas' corre en una copia de app/: sin herramientas/ se salta
if (fs.existsSync(rutaPs1)) {
  const ps1 = fs.readFileSync(rutaPs1);
  ok('probar-pc.ps1 lleva BOM (PowerShell 5.1 lee bien los acentos)', ps1[0] === 0xEF && ps1[1] === 0xBB && ps1[2] === 0xBF);
  ok('probar-pc.ps1 pide permiso y revisa juegos', /Read-Host '¿Tienes permiso/.test(ps1.toString()) && /Hay-Juego/.test(ps1.toString()));
}
ok('el 3D cuenta cuadros dibujados', /this\.dibujados/.test(fs.readFileSync(path.join(__dirname, '../renderer/escena3d.js'), 'utf8')));
process.exit(mal ? 1 : 0);
