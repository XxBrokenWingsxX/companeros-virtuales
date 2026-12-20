// cv nuevo accesorio <id> [--etiqueta "🎩 Chistera"] [--forma sombrero|bolita|aro] [--color 0x2b2b3a] [--elegible] [--sin-fotos]
// cv nuevo ajuste <grupo.clave> --etiqueta "Texto" [--pista "..."] [--defecto true|false]
// cv nuevo mueble <id> --nombre "Banquito" [--emoji 🪑] [--precio 20] [--cat deco] [--ancho 1.2] [--fondo 1.2] [--color 0xc98a5a]
// cv nuevo juego <id> --titulo "🎲 Atrapa" [--sub "..."]            (minijuego de puzles; plantilla jugable)
// Generan el código en TODOS los lugares donde hay que registrarlo, con plantillas que ya funcionan y que luego se afinan,
// y corren cv chequeo (y, para accesorios, las fotos en los 9 compas). Si un ancla no se encuentra, no tocan nada.
const L = require('../lib');
const { fs, path } = L;

const app = () => L.cfg.fuente;
const ruta = (f) => path.join(app(), f);
const leer = (f) => fs.readFileSync(ruta(f), 'utf8');
const hechos = new Map();   // archivo → contenido nuevo (se escribe todo junto al final, o nada)
const get = (f) => (hechos.has(f) ? hechos.get(f) : leer(f));
const set = (f, t) => hechos.set(f, t);
const ancla = (f, texto) => { const i = get(f).indexOf(texto); if (i < 0) L.falla(`No encontré el ancla en ${f}: ${texto.slice(0, 70)}\n(el código cambió; actualiza el generador)`); return i; };
const reemplazar = (f, viejo, nuevo, todos = false) => { const t = get(f); if (!t.includes(viejo)) L.falla(`No encontré en ${f}: ${viejo.slice(0, 70)}`); set(f, todos ? t.split(viejo).join(nuevo) : t.replace(viejo, nuevo)); };
// inserta antes del cierre de un objeto/lista que empieza en `inicio`
function antesDelCierre(f, inicio, cierre, texto) { const t = get(f), i = ancla(f, inicio), j = t.indexOf(cierre, i); if (j < 0) L.falla(`No hallé el cierre ${JSON.stringify(cierre)} después de ${inicio} en ${f}`); set(f, t.slice(0, j) + texto + t.slice(j)); }
const guardar = () => { for (const [f, t] of hechos) fs.writeFileSync(ruta(f), t); L.bien(hechos.size + ' archivo(s) modificados: ' + [...hechos.keys()].join(', ')); };
const idValido = (id) => { if (!/^[\p{L}][\p{L}\p{N}]*$/u.test(id || '')) L.falla('El id debe ser una palabra (letras y números), p. ej. chistera'); };

const accesorio = async (id, o) => {
  idValido(id);
  if (/^\s+id\(g,/m.test(get('renderer/accesorios.js')) || new RegExp(`^  ${id}\\(g,`, 'm').test(get('renderer/accesorios.js'))) L.falla('Ya existe el accesorio ' + id);
  const forma = o.forma || 'sombrero', color = o.color || (forma === 'aro' ? '0xffe27a' : forma === 'bolita' ? '0xe8577a' : '0x2b2b3a'), etiqueta = o.etiqueta || ('✨ ' + id);
  const cuerpo = {
    sombrero: `    const r = W * .38, alto = r * 1.4;
    const m = mat(${color}, { roughness: .9 }), cinta = mat(0xe8577a, { roughness: 1 });
    g.add(at(mesh(new THREE.CylinderGeometry(r * 1.45, r * 1.45, r * .12, 12), m), 0, 0, 0));          // ala
    g.add(at(mesh(new THREE.CylinderGeometry(r, r, alto, 12), m), 0, alto / 2, 0));                      // copa
    g.add(at(mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, r * .25, 12), cinta), 0, r * .15, 0));  // cinta
    g.position.set(cx, top - r * .15, cz);`,
    bolita: `    const r = W * .16;
    const m = mat(${color}, { roughness: 1 });
    g.add(mesh(new THREE.IcosahedronGeometry(r, 1), m));
    g.position.set(cx, top + r * .5, cz);`,
    aro: `    const r = W * .36;
    const m = mat(${color}, { roughness: .4, emissive: ${color}, emissiveIntensity: .35 });
    const aro = mesh(new THREE.TorusGeometry(r, r * .1, 6, 18), m); aro.rotation.x = Math.PI / 2; g.add(aro);
    g.position.set(cx, top + r * .35, cz);`,
  }[forma];
  if (!cuerpo) L.falla('--forma: sombrero, bolita o aro');
  const fab = `  // ${etiqueta}  (plantilla de cv nuevo accesorio: afina forma, tamaño y color)\n  ${id}(g, { W, cx, cz, top }) {\n${cuerpo}\n  },\n`;
  const t = get('renderer/accesorios.js'), ini = ancla('renderer/accesorios.js', 'const FABRICAS = {'), fin = t.indexOf('\n};', ini);
  set('renderer/accesorios.js', t.slice(0, fin + 1) + fab + t.slice(fin + 1));
  const esSombrero = forma === 'sombrero';
  reemplazar('renderer/accesorios.js', /export const DE_CABEZA = new Set\(\[[^\]]*/.exec(get('renderer/accesorios.js'))[0], /export const DE_CABEZA = new Set\(\[[^\]]*/.exec(get('renderer/accesorios.js'))[0] + `, '${id}'`);
  if (esSombrero) {
    reemplazar('renderer/accesorios.js', /export const QUITA_CASCO = new Set\(\[[^\]]*/.exec(get('renderer/accesorios.js'))[0], /export const QUITA_CASCO = new Set\(\[[^\]]*/.exec(get('renderer/accesorios.js'))[0] + `, '${id}'`);
    reemplazar('renderer/pet.js', /const SOMBREROS = \[[^\]]*/.exec(get('renderer/pet.js'))[0], /const SOMBREROS = \[[^\]]*/.exec(get('renderer/pet.js'))[0] + `, '${id}'`);
  }
  if (o.elegible) {
    reemplazar('panel/panel.js', /const ACCESORIOS = \[.*\];/.exec(get('panel/panel.js'))[0], /const ACCESORIOS = \[.*\];/.exec(get('panel/panel.js'))[0].replace(/\];$/, `, ['${id}', '${etiqueta}']];`));
    reemplazar('src/ajustes.js', /const ACCESORIOS = \[[^\]]*/.exec(get('src/ajustes.js'))[0], /const ACCESORIOS = \[[^\]]*/.exec(get('src/ajustes.js'))[0] + `, '${id}'`);
  }
  reemplazar('pruebas/pasos-accesorios.js', /(process\.env\.LISTA \|\| '[^']*)'/.exec(get('pruebas/pasos-accesorios.js'))[0], /(process\.env\.LISTA \|\| '[^']*)'/.exec(get('pruebas/pasos-accesorios.js'))[1] + `,${id}'`);
  guardar();
  await require('./chequeo')({});
  if (process.exitCode) return;
  if (!o['sin-fotos']) { await require('./capturas')({ lista: id, salida: o.salida }); }
};

const ajuste = async (rutaAj, o) => {
  const m = /^([a-z][\w]*)\.([a-z][\w]*)$/i.exec(rutaAj || ''); if (!m) L.falla('Uso: cv nuevo ajuste grupo.clave --etiqueta "Texto" (p. ej. clima.paraguas)');
  const [, grupo, clave] = m, defecto = o.defecto === undefined ? 'true' : String(o.defecto);
  if (!/^(true|false)$/.test(defecto)) L.falla('--defecto: true o false');
  if (!o.etiqueta) L.falla('Falta --etiqueta "Texto del interruptor"');
  const A = require(path.join(app(), 'src/ajustes.js')).ajustesIniciales();
  if (A[grupo] && clave in A[grupo]) L.falla(`${rutaAj} ya existe`);
  const t = get('src/ajustes.js');
  const reGrupo = new RegExp(`^(    ${grupo}: \\{)([^\\n]*?)( \\}),?$`, 'm');
  if (reGrupo.test(t)) set('src/ajustes.js', t.replace(reGrupo, (_x, a, b, c) => `${a}${b}, ${clave}: ${defecto}${c},`));
  else set('src/ajustes.js', t.replace(/^(    notas: \[\],)$/m, `    ${grupo}: { ${clave}: ${defecto} },\n$1`));
  if (!get('src/ajustes.js').includes(`${clave}: ${defecto}`)) L.falla('No pude insertar el valor por defecto en src/ajustes.js');
  const pista = o.pista ? ` <small class="pista">(${o.pista})</small>` : '';
  const linea = `<label class="interruptor"><input type="checkbox" data-ruta="${rutaAj}"><i></i> ${o.etiqueta}${pista}</label>`;
  const html = get('panel/panel.html'), re = new RegExp(`^([ \\t]*)<label class="interruptor"><input type="checkbox" data-ruta="${grupo}\\.[^"]+">.*</label>[ \\t]*$`, 'gm');
  let ultimo = null; for (const x of html.matchAll(re)) ultimo = x;
  let ubicado = true;
  if (ultimo) set('panel/panel.html', html.slice(0, ultimo.index + ultimo[0].length) + '\n' + ultimo[1] + linea + html.slice(ultimo.index + ultimo[0].length));
  else { ubicado = false; }
  // prueba: existe el control, el valor por defecto y que se guarda
  const nombre = `pruebas/pasos-ajuste-${grupo}-${clave}.js`.replace(/[^\w./-]/g, '');
  set(nombre, `// Generada por cv nuevo ajuste: ${rutaAj} existe, arranca en ${defecto}, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(\`app.inicio().then((d) => JSON.stringify(d.ajustes.${grupo}.${clave}))\`).then(JSON.parse);
  t.ok('${rutaAj} arranca en ${defecto}', (await A()) === ${defecto});
  t.ok('el panel tiene su interruptor', await t.P(\`!!document.querySelector('[data-ruta="${rutaAj}"]')\`));
  await t.ajuste('${rutaAj}', ${defecto === 'true' ? 'false' : 'true'});
  t.ok('se guarda al cambiarlo', (await A()) === ${defecto === 'true' ? 'false' : 'true'});
  await t.ajuste('${rutaAj}', ${defecto});
  t.resumen();
};
`);
  guardar();
  if (!ubicado) L.log(`  ⚠ No hay otros interruptores de "${grupo}" en panel.html: pon a mano esta línea donde corresponda:\n    ${linea}`);
  L.log(`\nFalta lo tuyo: leer el ajuste donde se use. En el escritorio: __mascotas.ajustes.${grupo}.${clave} · en main.js: ajustes.get().${grupo}.${clave}  (revisa cómo lo leen los vecinos).`);
  L.log('Y avisa en las notas de la versión que se puede apagar en Ajustes.');
  await require('./chequeo')({});
};

const mueble = async (id, o) => {
  idValido(id); if (!o.nombre) L.falla('Falta --nombre "Banquito"');
  const cat = L.leerJson(ruta('cuarto/catalogo.json'));
  if (cat.piezas[id]) L.falla('Ya existe la pieza ' + id);
  const cats = [...new Set(Object.values(cat.piezas).map((v) => v.cat))];
  const c = o.cat || 'deco'; if (!cats.includes(c)) L.falla(`--cat: ${cats.join(', ')}`);
  const ancho = Number(o.ancho || 1.2), fondo = Number(o.fondo || 1.2), precio = Number(o.precio || 20), emoji = o.emoji || '🪑', color = o.color || '0xc98a5a';
  const entrada = `    "${id}": {\n      "nombre": ${JSON.stringify(o.nombre)},\n      "emoji": ${JSON.stringify(emoji)},\n      "precio": ${precio},\n      "ancho": ${ancho},\n      "fondo": ${fondo},\n      "cat": "${c}"\n    }`;
  const t = get('cuarto/catalogo.json'), i = ancla('cuarto/catalogo.json', '"piezas": {');
  let prof = 0, j = t.indexOf('{', i); for (let k = j; k < t.length; k++) { if (t[k] === '{') prof++; else if (t[k] === '}') { prof--; if (!prof) { j = k; break; } } }
  const antes = t.slice(0, j).replace(/\s+$/, '');
  set('cuarto/catalogo.json', antes + ',\n' + entrada + '\n  ' + t.slice(j));
  JSON.parse(get('cuarto/catalogo.json'));
  const fab = `  // ${o.nombre}  (plantilla de cv nuevo mueble: afina forma y color)\n  ${id}(g) {\n    const m = mat(${color});\n    g.add(en(caja(${ancho}, .5, ${fondo}, m), 0, .25, 0));\n    g.add(en(caja(${(ancho * .9).toFixed(2)}, .12, ${(fondo * .9).toFixed(2)}, mat(0xfdf8f2, { roughness: 1 })), 0, .56, 0));\n  },\n`;
  const mt = get('cuarto/muebles.js'), ini = ancla('cuarto/muebles.js', 'const FABRICAS = {'), fin = mt.indexOf('\n};', ini);
  set('cuarto/muebles.js', mt.slice(0, fin + 1) + fab + mt.slice(fin + 1));
  guardar();
  await require('./chequeo')({});
  L.log('\nVéelo: cv lab iniciar → abre el cuartito y colócalo (o pide una foto de la tienda).');
};

const juego = async (id, o) => {
  idValido(id); if (!o.titulo) L.falla('Falta --titulo "🎲 Atrapa"');
  const P = 'renderer/puzles.js';
  if (new RegExp(`^    ${id}: \\{`, 'm').test(get(P))) L.falla('Ya existe el juego ' + id);
  const sub = o.sub || 'Toca el compa que se ilumina. (hasta +8 🍪)';
  const J = `
    // ===== ${o.titulo}: plantilla de cv nuevo juego (toca la casilla que se ilumina; cámbiale las reglas) =====
    ${id}: {
      titulo: ${JSON.stringify(o.titulo)}, ancho: 442, alto: 240,
      init() { Object.assign(g, { activa: 0, aciertos: 0, fallos: 0, meta: 8, reloj: 0 }); },
      sub: () => \`Aciertos: \${g.aciertos}/\${g.meta} · Fallos: \${g.fallos}\`,
      ayuda: ${JSON.stringify(sub.replace(/ \(hasta.*$/, ''))},
      actualizar(dt) {
        if (g.fase !== 'jugando') return;
        g.reloj += dt;
        if (g.reloj > 1.3) { g.reloj = 0; g.activa = (g.activa + 1 + Math.floor(Math.random() * 3)) % 4; }
      },
      dibujar(c) {
        for (let i = 0; i < 4; i++) {
          const x = i * 110, on = i === g.activa;
          rect(c, x, 30, 100, 130, 20, on ? '#FFE27A' : '#F1ECF7', on ? '#E0A800' : TINTA);
          emoji(c, on ? EMOJI[TODOS[i % TODOS.length]] : '❔', x + 50, 112, 52);
        }
      },
      zonas(Z) {
        for (let i = 0; i < 4; i++) Z(i * 110, 30, 100, 130, () => {
          if (g.fase !== 'jugando') return;
          if (i === g.activa) { g.aciertos++; g.activa = (g.activa + 1) % 4; g.reloj = 0; sonar('pop'); } else { g.fallos++; sonar('pop'); }
          if (g.aciertos >= g.meta) fin(g.fallos <= 1 ? 4 : g.fallos <= 4 ? 3 : 2, \`¡Lo lograste con \${g.fallos} fallos! 🎉\`, true);
        });
      },
    },
`;
  // dentro de JUEGOS: antes de su cierre ("  };" seguido de la sección de control)
  const marca = '  };\n\n  // ---------- control ----------';
  const pos = ancla(P, marca);
  set(P, get(P).slice(0, pos) + J.replace(/^\n/, '') + get(P).slice(pos));
  reemplazar(P, "estrellitas: () => empezar('estrellitas'),", `estrellitas: () => empezar('estrellitas'), ${id}: () => empezar('${id}'),`);
  reemplazar('renderer/app.js', "case 'estrellitas': puzles[cmd]();", `case 'estrellitas': case '${id}': puzles[cmd]();`);
  reemplazar('main.js', "case 'estrellitas': case 'escondidas'", `case 'estrellitas': case '${id}': case 'escondidas'`);
  reemplazar('panel/panel.js', "'vasitos', 'estrellitas']) $('#btn-'", `'vasitos', 'estrellitas', '${id}']) $('#btn-'`);
  const html = get('panel/panel.html'), k = html.indexOf('id="btn-estrellitas"'), cierre = html.indexOf('</div>', k) + '</div>'.length;
  if (k < 0) L.falla('No encontré la tarjeta de Estrellitas en panel.html');
  const emojiTit = (o.titulo.match(/^\S+/) || ['🎲'])[0], nombre = o.titulo.replace(/^\S+\s*/, '');
  set('panel/panel.html', html.slice(0, cierre) + `\n        <div class="caja juego">\n          <div class="emoji">${emojiTit}</div><h3>${nombre}</h3>\n          <p class="sub">${sub}</p>\n          <button id="btn-${id}" class="primario">Jugar</button>\n        </div>` + html.slice(cierre));
  set(`pruebas/pasos-juego-${id}.js`, `// Generada por cv nuevo juego: ${id} arranca, se puede jugar con las zonas y termina con premio.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(['capi', 'tibu', 'flan']);
  await t.O(\`__mascotas.puzles.${id}(); 0\`); await ctx.espera(600);
  t.ok('${id} arranca', await t.O(\`__mascotas.puzles.activo?.tipo === '${id}'\`));
  t.ok('tiene zonas clicables', (await t.O(\`__mascotas.puzles.activo.zs?.length || 0\`)) > 1);
  // juega solo: toca la casilla activa hasta ganar
  const gana = await t.hasta(async () => {
    await t.O(\`(() => { const g = __mascotas.puzles.activo; if (!g || g.fase !== 'jugando') return 0; const z = g.zs.filter((q) => q.cursor === 'pointer')[g.activa]; z && z.clic(); return 0; })()\`);
    return t.O(\`__mascotas.puzles.activo?.fase === 'fin'\`);
  }, 20000, 80);
  t.ok('se puede ganar', gana);
  await ctx.espera(1500);
  t.ok('paga galletas o da las gracias', await t.O(\`__mascotas.puzles.activo?.premio != null\`));
  await t.O(\`__mascotas.puzles.terminar(); 0\`);
  t.resumen();
};
`);
  guardar();
  await require('./chequeo')({});
  L.log(`\nProbar: cv pruebas --solo juego-${id}   ·   verlo: cv lab iniciar && cv lab js "__mascotas.puzles.${id}()" && cv lab foto ${id}`);
};

// cv nuevo zona <id> --nombre "Tienda" [--emoji 🛒] --col 3 --fila 0 [--papel crema] [--piso madera] [--vista compu]
// Zona = cuarto fijo, gratis y ya decorado (regla de David 20/12). Deja: el cuarto en el catálogo, la zona en zonas.json
// con un objeto de ejemplo que abre una vista, la lógica pura en src/zona-<id>.js y su prueba. Después: acomoda los objetos.
const zona = async (id, o) => {
  idValido(id);
  const cat = JSON.parse(get('cuarto/catalogo.json')), zs = JSON.parse(get('zonas.json'));
  if (cat.cuartos[id] || zs.zonas[id]) L.falla('Ya existe el cuarto o la zona ' + id);
  const col = Number(o.col), fila = Number(o.fila);
  if (!Number.isInteger(col) || !Number.isInteger(fila)) L.falla('Falta --col y --fila (lugar en el plano de la casa)');
  const ocupado = Object.entries(cat.cuartos).find(([, c]) => c.plano?.col === col && c.plano?.fila === fila);
  if (ocupado) L.falla(`El lugar ${col},${fila} del plano ya es de ${ocupado[0]}`);
  const vista = o.vista || Object.keys(zs.vistas)[0];
  if (!zs.vistas[vista]) L.falla('No existe la vista ' + vista + '. Hay: ' + Object.keys(zs.vistas).join(', '));
  cat.cuartos[id] = { plano: { col, fila }, nombre: o.nombre || id, emoji: o.emoji || '🚪', precio: 0, papel: o.papel || 'crema', piso: o.piso || 'madera', fijo: true, zona: id };
  // se inserta como texto después del último cuarto, para no reformatear el catálogo (otros hilos lo editan a la vez)
  const ultimo = Object.keys(cat.cuartos).slice(-2)[0], tc = get('cuarto/catalogo.json'), ic = tc.indexOf(`    "${ultimo}": {`), jc = tc.indexOf('\n    }', ic) + 6;
  if (ic < 0) L.falla('No encontré el último cuarto en el catálogo');
  set('cuarto/catalogo.json', tc.slice(0, jc) + ',\n    ' + JSON.stringify(id) + ': ' + JSON.stringify(cat.cuartos[id], null, 2).replace(/\n/g, '\n    ') + tc.slice(jc));
  zs.zonas[id] = { cuarto: id, nombre: o.nombre || id, objetos: [{ id: 'principal', mueble: 'mesita', x: 0, z: -1, rot: 0, abre: vista }] };
  set('zonas.json', JSON.stringify(zs, null, 2) + '\n');
  const src = `src/zona-${id}.js`, prueba = `pruebas/zona-${id}-test.js`;
  if (fs.existsSync(ruta(src))) L.falla('Ya existe ' + src);
  set(src, `// Zona ${o.nombre || id} (cv nuevo zona). Lógica PURA: sin Electron ni pantalla (Norma 3). Los datos vienen de zonas.json y de main por IPC.
// Cuarto fijo "${id}" del catálogo; sus objetos están en zonas.json → zonas.${id}.objetos.
function estado(datos = {}) {
  return { lista: [], ...datos };   // TODO: lo que la zona muestra o lo que hacen los compas aquí
}
module.exports = { estado };
`);
  set(prueba, `const Z = require('../src/zonas'), zona = require('../src/zona-${id}');
const datos = require('../zonas.json'), cat = require('../cuarto/catalogo.json');
let mal = 0; const ok = (n, c, x = '') => { if (!c) mal++; console.log(c ? '✔' : '✘', n, x); };
ok('${id}: cumple el contrato de zonas', !Z.validar(datos, cat).length, Z.validar(datos, cat).join(' | '));
ok('${id}: es un cuarto fijo y gratis', cat.cuartos['${id}']?.fijo === true && cat.cuartos['${id}'].precio === 0);
ok('${id}: trae objetos ya puestos', (Z.paraCasita(datos)['${id}'] || []).length > 0);
ok('${id}: la lógica arranca', !!zona.estado());
process.exitCode = mal ? 1 : 0;
`);
  guardar();
  await require('./chequeo')({});
  L.log(`\nSigue: acomoda los objetos en zonas.json → zonas.${id} (mueble del catálogo, x/z/rot o lado de pared, abre = vista), y prueba: cv pruebas --solo zona-${id}`);
};

module.exports = async (o) => {
  const [que, id, ...resto] = o._;
  const f = { accesorio, ajuste, mueble, juego, zona }[que];
  if (!f) L.falla('Uso: cv nuevo accesorio|ajuste|mueble|juego|zona <id> [opciones]  (ver el encabezado de herramientas/comandos/nuevo.js)');
  await f(id, o);
};
