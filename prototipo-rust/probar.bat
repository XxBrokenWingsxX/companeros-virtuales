@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================================
echo  Prototipo F0 - Companeros virtuales en Rust puro
echo  Cada prueba dura ~40 s. Salir antes: Ctrl+Shift+Q
echo  Resultados: cv-prototipo-medidas.txt (en esta carpeta)
echo ============================================================
echo.
echo Cierra el juego/LoL antes de medir. Pulsa una tecla para empezar.
pause >nul

call :prueba "1 compa, DirectComposition (lo esperado)" --compas 1 --segundos 40
call :prueba "9 compas, DirectComposition (la medida que importa)" --compas 9 --segundos 40
call :prueba "9 compas, Vulkan (plan B si DX12 falla)" --compas 9 --backend vulkan --segundos 40
call :prueba "CONTROL: 9 compas, DX12 sin DirectComposition (se espera fondo NEGRO = el bug)" --compas 9 --presentacion hwnd --segundos 15

echo.
echo Listo. Manda el archivo cv-prototipo-medidas.txt y tus respuestas de abajo.
type cv-prototipo-medidas.txt
pause
exit /b

:prueba
echo.
echo ---- %~1
echo --- PRUEBA: %~1 >> cv-prototipo-medidas.txt
cv-prototipo.exe %2 %3 %4 %5 %6 %7
set /p r="Viste tu escritorio detras de los compas, sin fondo negro? (s/n): "
echo     fondo_transparente=%r% >> cv-prototipo-medidas.txt
set /p r2="Pudiste hacer clic en tus ventanas/iconos entre los compas? (s/n): "
echo     clic_atraviesa=%r2% >> cv-prototipo-medidas.txt
set /p r3="Pudiste arrastrar un compa con el raton? (s/n): "
echo     arrastrar=%r3% >> cv-prototipo-medidas.txt
exit /b
