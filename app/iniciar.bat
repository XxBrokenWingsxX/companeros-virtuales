@echo off
cd /d "%~dp0"
echo Revisando dependencias...
call npm install --no-audit --no-fund
call npm start
