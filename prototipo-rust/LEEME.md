# Prototipo F0: Compañeros virtuales en Rust puro (Bevy 0.20)

**Solo sirve para decidir si vale la pena migrar. No es la app.** Sin casita, sin menús, sin red.
Informe: https://claude.ai/artifact/8vyPxnaqPa7D6KtMdE624p

## Qué prueba
1. Ventana transparente sin borde, siempre arriba, del tamaño de la pantalla (DX12 + DirectComposition,
   con `WGPU_DX12_PRESENTATION_SYSTEM=Visual`; es el arreglo del bug #10929 de Bevy).
2. Click-through: los clics pasan al escritorio salvo sobre un compa (se sondea el cursor global con
   `GetCursorPos`, igual que hace el vigilante, porque con la ventana en modo "pasa" Windows ya no avisa del ratón).
3. Capi (`capi-nuevo.glb`, el mismo de la app) repetido N veces, con rebote y giro hechos en Rust. Arrastrable.
4. Cada 5 s escribe RAM (trabajo y privada), FPS, peor cuadro y GPU en `cv-prototipo-medidas.txt`.

## Cómo probar (Windows)
Descomprime y haz doble clic en `probar.bat`. Pide permiso antes de usar la PC de David (juega LoL).
Salir en cualquier momento: **Ctrl+Shift+Q**.

Opciones de `cv-prototipo.exe`: `--compas N`, `--segundos S`, `--backend dx12|vulkan|auto`,
`--presentacion visual|hwnd`, `--sin-click-through`, `--ventana ANCHOxALTO`, `--ayuda`.

## Criterio go / no-go (de la propuesta)
- 9 compas: RAM privada <= 250 MB (hoy la app en Electron usa ~750 MB).
- Fondo transparente y click-through sin parpadeo ni clics trabados.
- Funciona en la GTX 1050 Ti de la esposa.

## Límites conocidos de este prototipo
- Solo hay un modelo (Capi) repetido: los otros 8 compas son geometría procedural en JS y no se midieron.
- El clic se decide con un círculo alrededor de cada compa, no por píxel.
- Probado en la nube solo con Vulkan por software (carga el GLB, anima, mide); la transparencia real y el
  click-through **no** se pudieron probar sin Windows.
