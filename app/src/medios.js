// Puente con las sesiones de medios de Windows (Spotify, YouTube en el navegador...). Lo lee vigia.ps1.
const { vigia } = require('./powershell');
function iniciarMedios(onCambio) { return vigia('medios', ({ tipo, ...d }) => onCambio(d)); }
module.exports = { iniciarMedios };
