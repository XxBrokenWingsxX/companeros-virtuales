# Herramientas de Compañeros virtuales

Norma nº1 de David: **todo lo que se pueda automatizar con código, se automatiza con código; si es determinista, se automatiza y no se repite.**
Cada tarea que se repetía en cada versión es ahora un comando:

```
node herramientas/cv.js ayuda
```

Sin dependencias (solo Node 22, `git`, `gh`, y en el contenedor `xvfb-run`). El código fuente **no** está en este repo
(aquí solo viven `publicar/X.Y.Z/`): se lee de `CV_FUENTE` (por defecto `/mnt/project-files/companeros-virtuales`).

| Comando | Qué hace |
|---|---|
| `cv subir X.Y.Z --titulo "…"` | Sube la versión en `package.json` y `package-lock.json` y deja el borrador de notas (`notas-X.Y.Z.md`, hay que quitarle el TODO). |
| `cv pruebas [--solo texto] [--lista]` | Corre todas las pruebas (`*-test.js` con node, `pasos-*.js` con Electron + `prueba.js`) en una copia limpia. Repite **solo** las que fallaron y avisa cuáles son intermitentes conocidas (`pruebas.config.json`). |
| `cv armar` | Copia el código a una carpeta **nueva y vacía** (logs afuera), `npm ci`, parche sin wine, firma con la llave casera (`CV_FIRMA`) y arma el `.exe`. Al final corre `verificar-paquete`. |
| `cv verificar-paquete` | Prueba el **paquete final**: `app.asar` extraíble y con `package.json` válido, archivos clave, importmap, `app-update.yml`, `latest.yml` (sha512/size), huella de la firma = F69803A1…, y que la app **abre desde el `app.asar`** con HOME limpio. Deja `dist/verificado.json`. |
| `cv capturas [--lista a,b]` | Fotos de todos los accesorios en los 9 compas (`pasos-accesorios.js`). |
| `cv preparar` | Crea `publicar/X.Y.Z/` (pedazos de 20 MiB, `sha256.txt`, `.blockmap`, `latest.yml`, `notas.md`). **Se niega** si el instalador no pasó `verificar-paquete`, no está firmado, o las notas tienen TODO. Vuelve a unir los pedazos y compara la huella como lo hará GitHub. |
| `cv pr` | Rama, commit, push, PR con la atribución obligatoria, asigna a David y pide su review. |
| `cv merge N --ok-de-david --version X.Y.Z` | Merge **solo** con la bandera (David aprueba cada merge) y luego espera y verifica el Release. |
| `cv verificar-release X.Y.Z` | El Release trae `.exe`, `.blockmap` y `latest.yml`; el digest del `.exe` = `sha256.txt` probado. |
| `cv mensaje-esposa --version X.Y.Z [--motivo rota]` | Mensaje listo para pasarle a su esposa si hay que instalar a mano. |
| `cv medir-windows` | Explica cómo medir RAM/GPU/VRAM con `windows/medir.ps1` (pedir permiso a David antes). |
| `cv publicar --version X.Y.Z` | Cadena completa hasta el PR: pruebas → armar → verificar → preparar → pr. Sin merge. |

Por qué existen (lecciones): la 3.10.1 salió **sin abrir** porque se armó en una carpeta donde crecía un log y las pruebas
usaron el código fuente en vez del paquete. Ahora siempre se arma en carpeta limpia y se prueba el `app.asar` real.
