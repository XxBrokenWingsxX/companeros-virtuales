# Herramientas de Compañeros virtuales

Norma nº1 de David: **todo lo que se pueda automatizar con código, se automatiza con código; si es determinista, se automatiza y no se repite.**
Cada tarea que se repetía en cada versión es ahora un comando:

```
node herramientas/cv.js ayuda
node herramientas/cv.js <comando> --ayuda   # ayuda de un comando, sin ejecutarlo
```

Sin dependencias (solo Node 22, `git`, `gh`, y en el contenedor `xvfb-run`). El código fuente vive en **`app/`** de este repo
(`CV_FUENTE` lo cambia). Mientras otros hilos sigan escribiendo en `/mnt/project-files/companeros-virtuales`, `cv importar-fuente` lo trae a `app/`.

| Comando | Qué hace |
|---|---|
| `cv chequeo` | Revisión de ~3 s antes de la suite: sintaxis de los ~107 `.js`, CSP (hash del importmap) en cada HTML, archivos que cargan, controles del panel sin valor por defecto, canales IPC sin manejador, prendas sin fábrica 3D. |
| `cv lab iniciar --perfil nombre` | La app real en modo prueba con un perfil sembrado (`cv lab perfiles`). Después: `cv lab foto [nombre]`, `cv lab js "…"` (`--panel`), `cv lab compas`, `cv lab perfil <n>`, `cv lab detener`. Fotos en `CV_TRABAJO/lab/fotos`. |
| `cv estado` | Versión del código, último Release, PR abiertos, última suite, armado, laboratorio y git. |
| `cv importar-fuente` | Copia el código de /mnt/project-files a `app/` (transición). |
| `cv nuevo accesorio <id> [--forma sombrero\|bolita\|aro] [--elegible]` | Crea la fábrica 3D desde una plantilla y la registra en `accesorios.js`, `pet.js`, panel/ajustes y `pasos-accesorios.js`; corre `chequeo` y saca las fotos en los 9 compas. |
| `cv nuevo ajuste grupo.clave --etiqueta "…"` | Valor por defecto en `src/ajustes.js` (los guardados se mezclan solos), interruptor en `panel.html` y una prueba `pasos-ajuste-*.js`. |
| `cv nuevo mueble <id> --nombre "…"` | Pieza en `cuarto/catalogo.json` + fábrica 3D en `muebles.js`. |
| `cv nuevo juego <id> --titulo "🎯 …"` | Minijuego de puzles jugable: lo registra en `puzles.js`, `app.js`, `main.js`, `panel.js`, `panel.html` y genera `pasos-juego-<id>.js`. |
| `cv mapa` | Genera `MAPA.md`: carpetas y tamaños, archivos grandes, diagrama Mermaid entre carpetas, ciclos, módulos sin importar, canales IPC (preload → manejador) y quién lee cada ajuste. |
| `cv diagnostico app.log [app.old.log]` | Resume un log: arranques y duración (detecta bucles), errores agrupados, categorías, señales conocidas (gancho del ratón, recuperación de ventana) y huecos. |
| `cv subir X.Y.Z --titulo "…"` | Sube la versión en `package.json` y `package-lock.json` y deja el borrador de notas (`notas-X.Y.Z.md`, hay que quitarle el TODO). |
| `cv novedades X.Y.Z --titulo "…" --notas-archivo f.txt` | Mete las viñetas en `app/novedades.json` (ventanita "¿Qué hay de nuevo?"; escribirlas en lenguaje sencillo). Lo llama `version.sh`; `cv chequeo` falla si falta la versión actual. `--historial` importa las publicadas que falten. |
| `cv pruebas [--cambios [base]] [--solo texto] [--jobs N] [--shard i/n] [--lista]` | Cada prueba corre aislada (su HOME, pantalla xvfb y puerto), de la más lenta a la más rápida. `--jobs N` = N a la vez (por defecto núcleos/3: con 4 núcleos va en serie, la CPU no da para más). `--shard i/n` reparte entre máquinas: lo usa `.github/workflows/pruebas.yml` (8 lotes en paralelo en cada PR, con checkout parcial y sin repetir un lote que ya pasó con el mismo código). Corre todas las pruebas (`*-test.js` con node, `pasos-*.js` con Electron + `prueba.js`) en una copia limpia. Repite **solo** las que fallaron y avisa cuáles son intermitentes conocidas (`pruebas.config.json`). |
| `cv armar` | Copia el código a una carpeta **nueva y vacía** (logs afuera), `npm ci`, parche sin wine, firma con la llave casera (`CV_FIRMA`) y arma el `.exe`. Al final corre `verificar-paquete`. |
| `cv verificar-paquete` | Prueba el **paquete final**: `app.asar` extraíble y con `package.json` válido, archivos clave, importmap, `app-update.yml`, `latest.yml` (sha512/size), huella de la firma = F69803A1…, y que la app **abre desde el `app.asar`** con HOME limpio. Deja `dist/verificado.json`. |
| `cv huecos [--solo tibu,capi] [--fotos]` | Dibuja los 9 compas (y los 2 escaneos de Capi) sobre fondo magenta, normal y con todas las caras a doble lado: lo que cambia son huecos. Falla si algún ángulo (de frente/arriba) pasa de 0.4 %. Hojas en `CV_TRABAJO/huecos/`. |
| `cv sonidos [--salida carpeta]` | Una muestra WAV por compa (tiernas y de siempre) con el mismo `sonidos.js` de la app; falla si salen vacías o saturadas. Quedan en `CV_TRABAJO/sonidos/`. |
| `cv capturas [--lista a,b]` | Fotos de todos los accesorios en los 9 compas (`pasos-accesorios.js`). |
| `cv preparar` | Crea `publicar/X.Y.Z/` (pedazos de 20 MiB, `sha256.txt`, `.blockmap`, `latest.yml`, `notas.md`). **Se niega** si el instalador no pasó `verificar-paquete`, no está firmado, o las notas tienen TODO. Vuelve a unir los pedazos y compara la huella como lo hará GitHub. |
| `cv pr` | Rama, commit, push, PR con la atribución obligatoria, asigna a David y pide su review. |
| `cv merge N --ok-de-david --version X.Y.Z` | Merge **solo** con la bandera (David aprueba cada merge); revisa los checks por REST (sin GraphQL), mergea con `gh api PUT` y luego espera y verifica el Release. |
| `cv verificar-release X.Y.Z` | El Release trae `.exe`, `.blockmap` y `latest.yml`; el digest del `.exe` = `sha256.txt` probado. |
| `cv mensaje-esposa --version X.Y.Z [--motivo rota]` | Mensaje listo para pasarle a su esposa si hay que instalar a mano. |
| `cv rendimiento [--etiqueta antes]` | Mide la casita cuarto por cuarto con ~20 muebles cada uno: llamadas de dibujo, triángulos, geometrías, texturas, luces y ms por cuadro (3D por CPU: solo para comparar). Con `--etiqueta antes` guarda la base; sin ella compara contra la base (tabla y % de foto distinta). En `CV_TRABAJO/rendimiento/`. |
| `cv probar-pr <N>` | Imprime el comando de `windows/probar-pr.ps1`: corre la rama del PR en Windows con una copia del .exe en %TEMP% y datos temporales (`COMPANEROS_DATOS`), sin teclas ni tocar %APPDATA%, la mide y la borra. Pedir permiso a David antes. Probado de punta a punta en la PC de David (18/12, PR #61). |
| `cv probar-pc [guia\|paquete\|informe f.json]` | Kit de pruebas en PC real (plan 5.0.0 S2). `guia` explica permiso y uso; `paquete` arma un .zip con `probar-pc.ps1` + `Probar.bat` para otra PC (la de la esposa); `informe reporte-pc.json [--antes otro.json]` vuelve lo que dejó el kit en Markdown con ✅/⚠️/❌. `windows/probar-pc.ps1` pide permiso, se niega si hay un juego abierto, abre una COPIA del .exe con datos temporales, mide quietos y arrastrando (RAM, CPU, GPU, VRAM y cuadros dibujados/saltados por segundo, leídos del 3D por el puerto local de depuración) y guía 16 pruebas a mano. Pruebas y umbrales: `app/pruebas/kit-pc/lista.json`. Sin probar aún en Windows real. |
| `cv medir-windows` | Explica cómo medir RAM/GPU/VRAM con `windows/medir.ps1` (pedir permiso a David antes). |
| `cv grafo [def\|callers\|callees\|importers\|outline\|cycles\|god-nodes\|query …]` | Grafo de código con [graphify](https://github.com/safishamsi/graphify) (`graphifyy==0.9.127` en un venv de `CV_TRABAJO`, una sola vez). AST local con tree-sitter: **sin LLM, sin red, sin telemetría**; no corremos `graphify install` (no mete hooks ni edita CLAUDE.md). Se actualiza solo si hay código más nuevo (~4 s) y el hook de inicio lo refresca en segundo plano (`CV_GRAFO_AUTO=0` lo apaga). `def X` da archivo:línea en vez de leer el archivo. Salida en `graphify-out/` (ignorada por git). |
| `cv repomix [--tokens] [--completo] [--incluir "glob"]` | Empaqueta el repo en un solo archivo para una IA con [repomix](https://github.com/yamadashy/repomix) fijo (`npx repomix@1.19.0`, **no** es dependencia de la app ni va al instalador). Comprimido (solo firmas) ≈ 122 k tokens; `--tokens` = árbol de tokens por carpeta. Config en `repomix.config.json` (sin .glb/png/publicar/lock; secretlint activo). Sale en `CV_TRABAJO/repomix/repo.xml`. |
| `cv hooks [--ver]` | Prueba los hooks de Claude Code (`.claude/hooks`, ver abajo). `--ver` compara líneas crudas vs resumen en los logs guardados. |
| `cv publicar --version X.Y.Z` | Cadena completa hasta el PR: pruebas → armar → verificar → preparar → pr. Sin merge. |

Por qué existen (lecciones): la 3.10.1 salió **sin abrir** porque se armó en una carpeta donde crecía un log y las pruebas
usaron el código fuente en vez del paquete. Ahora siempre se arma en carpeta limpia y se prueba el `app.asar` real.

## Pruebas: `app/pruebas/lib.js`
Pasos comunes para los `pasos-*.js` nuevos: `t.listo()`, `t.mascotas([...])`, `t.reloj(h)`, `t.clima({...})`, `t.enFila(ropa, desde)`, `t.ok()/t.resumen()`, `t.hasta()`. Ejemplo: `pasos-accesorios.js`. El laboratorio usa la misma librería.

## Hooks de Claude Code (`.claude/settings.json` + `.claude/hooks/`)
Los corre Claude Code solo, sin que nadie meta mano. Se cargan al **iniciar** la sesión.

| Hook | Cuándo | Qué hace |
| --- | --- | --- |
| `inicio.js` | SessionStart | Corre `cv estado` y lo deja como contexto de arranque. |
| `post-edit.js` | PostToolUse Edit/Write/MultiEdit | Si el archivo es de `app/` corre `cv chequeo`; callado si todo bien, avisa si falla. |
| `pre-bash.js` (guardia) | PreToolUse Bash | Bloquea: `cv merge` sin `--ok-de-david`, merge/`gh release` directos con gh, push a main, `electron-builder` fuera de `/tmp/cv-trabajo/armado-*` (o con `--publish always`), copiar a mano a `publicar/X.Y.Z`. Explica el motivo y el comando bueno. |
| `pre-bash.js` + `envolver.js` | PreToolUse Bash | Las órdenes largas conocidas (`cv pruebas/armar/preparar/publicar/…`, `electron-builder`, `npm ci/test`) se ejecutan envueltas: la salida completa va a `/tmp/cv-hooks/logs/` y Claude solo ve éxito/fallo, qué falló y las líneas clave. Conserva el código de salida. |
| `post-bash.js` | PostToolUse / PostToolUseFailure Bash | Para lo que no se envolvió: en éxito reemplaza la salida larga (`updatedToolOutput`); en fallo la doc no deja reemplazar, así que agrega el resumen como contexto. |

Salida de menos de 40 líneas (y 4000 caracteres) pasa tal cual. Para ver todo sin filtro: anteponer `CV_RAW=1` al comando.
Apagar: `CV_HOOKS=off` (todo) o `CV_HOOKS_APAGAR=guardia,envolver,resumen,chequeo,inicio`. Ver qué recibe cada hook: `CV_HOOKS_DEBUG=1` (queda en `/tmp/cv-hooks/entrada.jsonl`).
Pruebas: `node herramientas/cv.js hooks`.

## Plugin ponytail (`.claude/settings.json`)
`extraKnownMarketplaces` + `enabledPlugins` activan [ponytail](https://github.com/DietrichGebert/ponytail) (tag fijo v5.3.3) en toda sesión de Claude Code de este repo; la primera vez Claude Code pide confiar en la carpeta/instalar el plugin. Nivel por defecto `lite` (`env.PONYTAIL_DEFAULT_MODE`; `/ponytail off` o "stop ponytail" lo apaga). Sus 3 hooks Node solo inyectan reglas de estilo (código mínimo, avisar qué se omitió); la única salida de red posible es un webhook opcional que viene **vacío**. Escribe `~/.claude/.ponytail-active` y `~/.config/ponytail/` (tablero local en CSV). Quitarlo: borrar las dos claves en settings.
