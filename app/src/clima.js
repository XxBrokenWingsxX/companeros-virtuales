// Clima con Open-Meteo: gratis, sin cuenta y sin llave. Solo se pide el nombre de la ciudad.
const { net } = require('electron');
const { log } = require('./registro');

async function buscarCiudad(nombre) {
  const r = await net.fetch(`https://geocoding-api.open-meteo.com/v1/search?count=5&language=es&name=${encodeURIComponent(nombre)}`);
  const d = await r.json();
  return (d.results || []).map((c) => ({ nombre: [c.name, c.admin1, c.country].filter(Boolean).join(', '), lat: c.latitude, lon: c.longitude }));
}

// códigos WMO → lo que entienden las mascotas
function tipoClima(code, temp) {
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'nieve';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'lluvia';
  if (temp <= 12) return 'frio';
  if ((code === 0 || code === 1) && temp >= 26) return 'calor';
  if (code === 0 || code === 1) return 'sol';
  return 'nublado';
}

async function climaActual(lat, lon) {
  const r = await net.fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,wind_speed_10m,weather_code,is_day`);
  const d = await r.json();
  const c = d.current;
  return { temp: Math.round(c.temperature_2m), sens: Math.round(c.apparent_temperature ?? c.temperature_2m), viento: Math.round(c.wind_speed_10m || 0), code: c.weather_code, dia: !!c.is_day, tipo: tipoClima(c.weather_code, c.temperature_2m) };
}

function vigilarClima(obtenerAjustes, cb) {
  let parado = false;
  const ciclo = async () => {
    if (parado) return;
    const a = obtenerAjustes();
    if (a.activo && a.lat != null) {
      try { cb(await climaActual(a.lat, a.lon)); } catch (e) { log('clima:', e.message); }
    }
    setTimeout(ciclo, 30 * 60 * 1000);
  };
  setTimeout(ciclo, 4000);
  return { parar: () => { parado = true; }, ahora: async () => { const a = obtenerAjustes(); if (a.lat != null) cb(await climaActual(a.lat, a.lon)); } };
}

module.exports = { buscarCiudad, vigilarClima, tipoClima };
