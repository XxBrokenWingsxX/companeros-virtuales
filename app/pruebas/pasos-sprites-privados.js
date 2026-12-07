// David y Lizbeth son PRIVADOS: ningún sprite suyo ni su generador pueden estar en git. Y la hoja con "parpadeo" se lee bien.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  const { execSync } = require('child_process');
  const rastreados = execSync('git ls-files', { cwd: require('path').join(__dirname, '..', '..'), encoding: 'utf8' }).split('\n');
  t.ok('ningún sprite de David/Lizbeth está en git', !rastreados.some((f) => /(david|lizbeth)-.*\.(png|json)$/i.test(f) || /hojas_sprites|modelos-privados/i.test(f)));
  const { normalizar } = require('../src/modelos');
  const m = normalizar({ nombre: 'x', tipo: 'sprite', hoja: { cw: 100, ch: 200, n: 11, anim: { quieto: [0], respira: [1], parpadeo: [10] } } });
  t.ok('la hoja conserva la animación parpadeo', JSON.stringify(m.hoja.anim.parpadeo) === '[10]');
  t.resumen();
};
