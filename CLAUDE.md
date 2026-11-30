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
- El código fuente vive en `/mnt/project-files/companeros-virtuales`; este repo solo guarda `publicar/X.Y.Z/` y las herramientas.
