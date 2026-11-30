// Actualizaciones automáticas y silenciosas desde GitHub Releases (repositorio público, sin tokens).
// 1. Busca al minuto de arrancar y luego cada 4 horas.
// 2. Si hay versión nueva la descarga en segundo plano (solo los pedazos que cambiaron, gracias al .blockmap).
// 3. La instala sin preguntar ni mostrar ventanas en un buen momento:
//    - cuando la compu lleva un rato sin usarse (nadie frente a ella), y no hay juego, pantalla completa,
//      pomodoro ni archivos pasando por la red, o
//    - al cerrar la app o apagar la compu (lo que pase primero), o
//    - en cuanto la persona le pica a "Buscar actualizaciones" (si no está jugando): se cierra y se reabre sola.
//    Después la app se vuelve a abrir sola y una mascota avisa "¡me actualicé!".
const { log } = require('./registro');

const MIN = 60000;

function crearActualizador({ updater, ocupado, inactivoSeg, alListo, alInstalar, cadaMin = 240, inactivoMin = 10, pausaManual = 4000 }) {
  let lista = null, buscando = false, instalando = false, avisarManual = null, quiereYa = false;
  updater.logger = { info: (m) => log('updater', m), warn: (m) => log('updater', m), error: (m) => log('updater', m), debug: () => {} };
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;     // si cierran la app o apagan la compu, se instala calladita
  updater.allowDowngrade = false;
  updater.on('update-available', (i) => log('updater: hay versión', i.version, '— descargando'));
  updater.on('update-not-available', () => { avisarManual?.('Ya tienes la versión más nueva 👍'); avisarManual = null; });
  updater.on('update-downloaded', (i) => {
    lista = i.version; log('updater: lista la', i.version);
    alListo?.(i.version);
    if (avisarManual) { const m = avisarManual; avisarManual = null; instalarYa(m); }
  });
  updater.on('error', (e) => { log('updater error', e?.message || e); avisarManual?.('No pude buscar actualizaciones ahorita (¿hay internet?).'); avisarManual = null; });

  async function buscar(manual = null) {
    if (manual) avisarManual = manual;
    if (lista) { avisarManual = null; if (manual) instalarYa(manual); return; }
    if (buscando) return;
    buscando = true;
    try { await updater.checkForUpdates(); } catch (e) { log('updater', e?.message || e); } finally { buscando = false; }
  }

  // la persona pidió actualizar: si no está jugando, se instala ya y la app se reabre sola
  function instalarYa(avisar) {
    if (ocupado()) { quiereYa = true; avisar(`La versión ${lista} ya está lista: se instala en cuanto termines lo que estás haciendo 🎮`); return; }
    avisar(`Instalando la versión ${lista}: la app se cierra y se vuelve a abrir sola en unos segundos ✨`);
    setTimeout(instalar, pausaManual);
  }

  // ¿es buen momento para instalar? (cada minuto)
  function tic() {
    if (!lista || instalando) return false;
    if (ocupado()) return false;
    if (!quiereYa && inactivoSeg() < inactivoMin * 60) return false;
    instalar();
    return true;
  }

  function instalar() {
    if (!lista || instalando) return;
    instalando = true;
    log('updater: instalando', lista, 'en silencio');
    alInstalar?.(lista);
    // isSilent = true (sin ventanas del instalador), isForceRunAfter = true (se vuelve a abrir sola)
    setTimeout(() => { try { updater.quitAndInstall(true, true); } catch (e) { log('updater', e); instalando = false; } }, 500);
  }

  const timers = [setTimeout(() => buscar(), MIN), setInterval(() => buscar(), cadaMin * MIN), setInterval(tic, MIN)];
  return {
    buscar, tic, instalar,
    get lista() { return lista; },
    parar: () => timers.forEach((t) => { clearTimeout(t); clearInterval(t); }),
  };
}

module.exports = { crearActualizador };
