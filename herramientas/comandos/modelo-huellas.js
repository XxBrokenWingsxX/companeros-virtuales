// cv modelo-huellas — baja los archivos del modelo de la búsqueda inteligente y escribe sha256 + bytes en app/src/modelo-busqueda.json.
// Hay que correrlo UNA vez (y al cambiar de modelo) desde una máquina con acceso a huggingface.co; luego se revisa el diff y se commitea.
// Sin huella la app no descarga nada. Los archivos NO se commitean (la app los baja aparte).
const L = require('../lib');
const { fs, path } = L;
const crypto = require('crypto'), https = require('https'), os = require('os');
const bajar = (url, n = 0) => new Promise((ok, mal) => {
  https.get(url, { headers: { 'User-Agent': 'companeros-virtuales' } }, (r) => {
    if ([301, 302, 303, 307, 308].includes(r.statusCode) && r.headers.location && n < 5) { r.resume(); return bajar(new URL(r.headers.location, url).href, n + 1).then(ok, mal); }
    if (r.statusCode !== 200) { r.resume(); return mal(new Error('HTTP ' + r.statusCode + ' en ' + url)); }
    const h = crypto.createHash('sha256'); let bytes = 0;
    r.on('data', (d) => { h.update(d); bytes += d.length; }); r.on('end', () => ok({ sha256: h.digest('hex'), bytes })); r.on('error', mal);
  }).on('error', mal);
});
module.exports = async () => {
  const ruta = path.join(L.cfg.fuente, 'src', 'modelo-busqueda.json'), cfg = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  for (const a of cfg.archivos) { L.log('Bajando ' + a.archivo + '…'); Object.assign(a, await bajar(a.url)); L.log(`  ${a.bytes} bytes  ${a.sha256}`); }
  fs.writeFileSync(ruta, JSON.stringify(cfg, null, 2) + '\n'); L.bien('Huellas escritas en ' + ruta + ' (revisa el diff y commitea).');
};
