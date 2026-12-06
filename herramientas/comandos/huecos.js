// cv huecos [--solo tibu,capi] [--fotos] [--max 0.4]  → herramientas/huecos.js (necesita playwright)
module.exports = async (o) => {
  const { spawnSync } = require('child_process'), path = require('path');
  const a = []; if (o.solo) a.push('--solo', String(o.solo)); if (o.fotos) a.push('--fotos'); if (o.max) a.push('--max', String(o.max));
  const r = spawnSync(process.execPath, [path.join(__dirname, '../huecos.js'), ...a], { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
};
