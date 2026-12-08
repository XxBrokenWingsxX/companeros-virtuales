// Novedades de cada versión (app/novedades.json): qué entradas tocan, la más nueva primero. Lo usan Windows y Android.
const num = (v) => String(v).split('.').reduce((a, x) => a * 1000 + (Number(x) || 0), 0);
const entradas = (datos, hasta, desde = '0') => Object.keys(datos).filter((v) => num(v) <= num(hasta) && num(v) > num(desde)).sort((a, b) => num(b) - num(a)).map((version) => ({ version, ...datos[version] }));
// sin marca guardada (venía de una versión sin esta ventanita) solo se cuenta la actual
const sinVer = (datos, actual, vista) => (vista ? entradas(datos, actual, vista) : entradas(datos, actual).slice(0, 1));
module.exports = { entradas, sinVer };
