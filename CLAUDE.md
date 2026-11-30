# Instrucciones para Claude en este proyecto

**Norma nº1 de David:** todo lo que se pueda automatizar con código, se automatiza con código. Si es determinista, se
automatiza y no se repite. No rehagas a mano pasos que ya tienen comando.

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
