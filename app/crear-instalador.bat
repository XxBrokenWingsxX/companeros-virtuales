@echo off
rem Arma el instalador CompanerosVirtuales-Setup-x.y.z.exe en la carpeta dist\
rem Para firmarlo: antes de correr esto, pon la ruta de tu certificado .pfx y su contraseña:
rem   set CSC_LINK=C:\ruta\a\mi-certificado.pfx
rem   set CSC_KEY_PASSWORD=la-contraseña
rem (si no pones nada, sale sin firmar y Windows muestra el aviso azul de SmartScreen)
cd /d "%~dp0"
if not exist node_modules (
  echo Instalando dependencias por primera vez...
  call npm install
)
call npm run instalador
echo.
echo Listo: el instalador quedo en la carpeta dist
explorer dist
pause
