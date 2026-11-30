// cv publicar --version X.Y.Z [--saltar-pruebas] [--hilo cmsg_...]
// Todo lo determinista, en orden, hasta dejar el PR listo (SIN merge): pruebas → armar+verificar → preparar → pr.
// El merge es aparte y solo con el ok de David: cv merge <PR> --ok-de-david --version X.Y.Z
const L = require('../lib');
module.exports = async (o) => {
  const v = o.version || L.falla('Uso: cv publicar --version X.Y.Z (la versión ya subida con cv subir)');
  if (L.versionFuente() !== v) L.falla(`El código fuente dice ${L.versionFuente()}; corre antes: cv subir ${v}`);
  if (!o['saltar-pruebas']) { await require('./pruebas')({}); if (process.exitCode) L.falla('Hay pruebas nuevas en rojo: arréglalas o corre con --saltar-pruebas si David lo aprueba.'); }
  await require('./armar')({ version: v });
  if (process.exitCode) L.falla('El paquete no pasó la verificación: NO se publica.');
  await require('./preparar')({ version: v });
  await require('./pr')({ version: v, hilo: o.hilo });
};
