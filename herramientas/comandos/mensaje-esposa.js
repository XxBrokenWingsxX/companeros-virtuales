// cv mensaje-esposa --version X.Y.Z [--motivo rota|normal]
// Escribe el mensaje para que David se lo pase a su esposa cuando hay que instalar a mano
// (una versión rota no se actualiza sola; también sirve para la primera instalación).
const L = require('../lib');
module.exports = async (o) => {
  const v = o.version || L.versionFuente();
  const url = `https://github.com/${L.cfg.ghRepo}/releases/download/v${v}/CompanerosVirtuales-Setup-${v}.exe`;
  const pagina = `https://github.com/${L.cfg.ghRepo}/releases/tag/v${v}`;
  const por = o.motivo === 'rota' ? 'La versión que tienes se quedó mal y no se puede actualizar sola, así que toca instalarla a mano una vez.' : 'Hay una versión nueva y esta vez conviene instalarla a mano.';
  L.log(`Mensaje para tu esposa (cópialo tal cual):

────────────────────────────────────────
Hola 💛 ${por} Son 3 pasos, sin nada técnico:

1) Baja el instalador de aquí: ${url}
   (si no baja, entra a ${pagina} y toca el archivo "CompanerosVirtuales-Setup-${v}.exe")
2) Ábrelo (doble clic). Si Windows pregunta "¿quieres permitir…?" di que Sí. Si sale un aviso azul de "Windows protegió tu PC", toca "Más información" y luego "Ejecutar de todas formas" (es porque la firma es casera, es seguro).
3) Espera a que termine: los compas aparecen solitos. Se conservan tus ajustes, tu casita y tus galletas.

Si ves que no abre, avísame y lo reviso.
────────────────────────────────────────
(El enlace sirve cuando el Release v${v} ya está publicado: corre antes "cv verificar-release ${v}".)`);
};
