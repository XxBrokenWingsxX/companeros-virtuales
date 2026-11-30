// cv preparar [--version X.Y.Z] [--notas f.md]
// Deja publicar/X.Y.Z/ en el repo, listo para el PR: instalador en pedazos de 20 MiB, sha256.txt,
// .blockmap, latest.yml y notas.md. Exige que "verificar-paquete" haya pasado sobre ESTE instalador.
const L = require('../lib');
const { fs, path } = L;
module.exports = async (o) => {
  const v = o.version || L.versionFuente();
  const dir = L.carpetaLimpia(v), dist = path.join(dir, 'dist'), exeN = `CompanerosVirtuales-Setup-${v}.exe`, exe = path.join(dist, exeN);
  if (!fs.existsSync(exe)) L.falla('No hay instalador de ' + v + '. Corre cv armar.');
  let marca; try { marca = L.leerJson(path.join(dist, 'verificado.json')); } catch { L.falla('Este instalador no pasó verificar-paquete (falta verificado.json). Corre: cv verificar-paquete'); }
  const h = L.sha256(exe);
  if (marca.sha256 !== h) L.falla('El .exe cambió después de verificarlo. Vuelve a correr cv verificar-paquete.');
  if (!marca.firmado) L.falla('El instalador no está firmado con la llave casera: no se publica.');
  const notasF = o.notas || path.join(L.cfg.trabajo, `notas-${v}.md`);
  if (!fs.existsSync(notasF)) L.falla('Faltan las notas: ' + notasF + ' (cv subir las crea)');
  const notas = fs.readFileSync(notasF, 'utf8');
  if (/TODO/.test(notas) || !notas.trim().startsWith('Versión ' + v)) L.falla('Las notas aún tienen TODO o no empiezan con "Versión ' + v + '": ' + notasF);
  const dest = path.join(L.cfg.repo, 'publicar', v);
  if (fs.existsSync(dest)) L.falla('Ya existe ' + dest + ' (versión ya publicada o preparada).');
  fs.mkdirSync(dest, { recursive: true });
  L.paso('Partiendo el instalador en pedazos de 20 MiB');
  const TAM = 20 * 1024 * 1024, fd = fs.openSync(exe, 'r'), buf = Buffer.alloc(TAM); let i = 0, n;
  while ((n = fs.readSync(fd, buf, 0, TAM, null)) > 0) { fs.writeFileSync(path.join(dest, 'setup.part' + String(i++).padStart(2, '0')), buf.subarray(0, n)); }
  fs.closeSync(fd); L.bien(i + ' pedazos');
  fs.writeFileSync(path.join(dest, 'sha256.txt'), `${h}  ${exeN}\n`);
  fs.copyFileSync(exe + '.blockmap', path.join(dest, exeN + '.blockmap'));
  fs.copyFileSync(path.join(dist, 'latest.yml'), path.join(dest, 'latest.yml'));
  fs.writeFileSync(path.join(dest, 'notas.md'), notas.endsWith('\n') ? notas : notas + '\n');
  L.paso('Comprobando como lo hará el flujo de GitHub (unir y comparar huella)');
  const partes = fs.readdirSync(dest).filter((f) => f.startsWith('setup.part')).sort();
  const un = path.join(L.cfg.trabajo, 'unido-' + v + '.exe'); fs.writeFileSync(un, '');
  for (const p of partes) fs.appendFileSync(un, fs.readFileSync(path.join(dest, p)));
  const h2 = L.sha256(un); fs.rmSync(un, { force: true });
  if (h2 !== h) { fs.rmSync(dest, { recursive: true, force: true }); L.falla('Al unir los pedazos la huella no coincide. Se borró ' + dest); }
  if (!fs.readFileSync(path.join(dest, 'latest.yml'), 'utf8').includes('version: ' + v)) L.falla('latest.yml no dice version: ' + v);
  L.bien('huella ' + h);
  L.log('\nListo: ' + dest + '\nSiguiente: node herramientas/cv.js pr --version ' + v);
};
