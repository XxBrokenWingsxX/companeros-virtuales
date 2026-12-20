# Instrucciones para Claude en este proyecto

**Norma nº1 de David:** todo lo que se pueda automatizar con código, se automatiza con código. Si es determinista, se
automatiza y no se repite. No rehagas a mano pasos que ya tienen comando.

**Norma nº3 de David (20/12):** seguimos en Electron, pero todo lo nuevo, y todo lo que se toque o refactorice, se deja modular y fácil de pasar a nativo: datos en JSON, lógica pura en `app/src/` sin Electron ni pantalla, mensajes IPC declarados en una lista, el 3D solo dibuja, formatos abiertos y una capa de ventana fina. Ejemplos: `src/temas.js`, `src/buzon.js`, `src/cola-salida.js`.

Las tareas repetitivas de cada versión viven en `herramientas/` (ver `herramientas/LEEME.md`):

```
node herramientas/cv.js ayuda
```

Flujo de una versión: `subir` → `pruebas` → `armar` (verifica el paquete final) → `preparar` → `pr` → **espera el "publícalo" de David** →
`merge … --ok-de-david` → `verificar-release` → `mensaje-esposa` si hay que instalar a mano.

Reglas que no se saltan:
- Nunca publicar sin el ok de David; nunca armar en una carpeta que no esté limpia; nunca publicar un instalador que no pasó `verificar-paquete`.
- Pedir permiso a David antes de usar su PC (a veces juega LoL), también para medir.
- El código fuente vive en `app/` de este repo (desde la tanda A). `cv importar-fuente` trae lo que otros hilos aún escriban en `/mnt/project-files/companeros-virtuales`.
- Antes de la suite larga: `cv chequeo` (3 s). Para mirar o probar algo en la app corriendo: `cv lab`. Al empezar un hilo: `cv estado`. Pruebas nuevas: usa `app/pruebas/lib.js`.

Herramientas para desarrollar (usa esto en vez de escribir a mano lo repetitivo):
- Nuevo accesorio / ajuste apagable / mueble / minijuego de puzles: `cv nuevo accesorio|ajuste|mueble|juego …` (registra en todos los lugares, genera la prueba y corre `cv chequeo`).
- Pensar en estructura: `cv mapa` (dependencias, ciclos, IPC, quién lee cada ajuste). Úsalo antes de refactorizar o cuando un archivo pase de ~1000 líneas.
- Ubicar código sin leer archivos enteros: `cv grafo def|callers|callees|importers|outline X` (graphify local, sin LLM). Ver el repo entero comprimido: `cv repomix [--tokens]`. El plugin ponytail (modo lite) lo activa `.claude/settings.json`; `/ponytail off` lo apaga.
- Un log de la PC de David o de su esposa: `cv diagnostico app.log`.

Hooks (`.claude/settings.json`, se cargan al iniciar la sesión): corren `cv estado` al empezar, `cv chequeo` tras editar `app/`, bloquean el merge sin `--ok-de-david`,
armar fuera de carpeta limpia, push a main y copiar a mano a `publicar/`, y acortan la salida larga de pruebas/armar/electron-builder a un resumen
(la salida completa queda en `/tmp/cv-hooks/logs/`; `CV_RAW=1` delante del comando la muestra completa). Si un hook bloquea algo, usa el comando que te indica. Prueba: `cv hooks`.
