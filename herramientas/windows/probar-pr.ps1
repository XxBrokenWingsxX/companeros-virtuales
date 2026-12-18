# Prueba la rama de un PR en Windows SIN instalador y SIN tocar los datos reales de David:
#  - copia el .exe instalado a %TEMP%\cv-probar, le cambia resources\app por la rama del PR,
#  - la corre con COMPANEROS_DATOS apuntando a una carpeta temporal (perfil vacío),
#  - mide con medir.ps1 (solo lectura) y al final cierra la copia y borra todo.
# NO manda teclas (nada de ImprPant), no escribe en %APPDATA%, no mergea. Pedir permiso a David antes (a veces juega LoL).
# Uso:  powershell -ExecutionPolicy Bypass -File probar-pr.ps1 -Rama claude/project-xxxx [-Segundos 60] [-Salida pr.json] [-Repo https://github.com/XxBrokenWingsxX/companeros-virtuales.git]
param([Parameter(Mandatory = $true)][string]$Rama, [int]$Segundos = 60, [string]$Salida = '', [string]$Repo = 'https://github.com/XxBrokenWingsxX/companeros-virtuales.git')
$ErrorActionPreference = 'Continue'   # con 'Stop' el stderr de git/npm (2>&1) tumba el script
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$base = Join-Path $env:TEMP ('cv-probar-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
$instalada = Join-Path $env:LOCALAPPDATA 'Programs\companeros-virtuales'
if (-not (Test-Path $instalada)) { $instalada = (Get-ChildItem (Join-Path $env:LOCALAPPDATA 'Programs') -Directory | Where-Object { $_.Name -like 'compa*' } | Select-Object -First 1).FullName }
if (-not $instalada) { Write-Output '{"error":"no encuentro la app instalada para copiar su .exe"}'; exit 2 }
if (Get-Process | Where-Object { $_.ProcessName -like 'Compa*virtuales*' }) { Write-Output '{"error":"hay una app Compañeros abierta: ciérrala o espera (no la toco)"}'; exit 3 }
$proc = $null
try {
  New-Item -ItemType Directory -Path $base | Out-Null
  Copy-Item $instalada (Join-Path $base 'exe') -Recurse
  git clone --depth 1 -b $Rama $Repo (Join-Path $base 'src') 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "git clone falló con la rama $Rama" }
  $app = Join-Path $base 'src\app'
  Push-Location $app; npm install --omit=dev --no-audit --no-fund 2>&1 | Out-Null; Pop-Location
  $res = Join-Path $base 'exe\resources'
  Remove-Item (Join-Path $res 'app.asar') -Force -ErrorAction SilentlyContinue
  Remove-Item (Join-Path $res 'app.asar.unpacked') -Recurse -Force -ErrorAction SilentlyContinue
  Copy-Item $app (Join-Path $res 'app') -Recurse
  $env:COMPANEROS_DATOS = Join-Path $base 'datos'
  $exe = (Get-ChildItem (Join-Path $base 'exe') -Filter *.exe | Where-Object { $_.Name -notlike 'Uninstall*' } | Select-Object -First 1).FullName
  $proc = Start-Process $exe -PassThru
  Start-Sleep -Seconds 25   # que arranque y se calme
  $ver = (Get-Content (Join-Path $app 'package.json') -Raw | ConvertFrom-Json).version
  $args2 = @('-ExecutionPolicy', 'Bypass', '-File', (Join-Path $aqui 'medir.ps1'), '-Segundos', $Segundos, '-Etiqueta', "PR $Rama v$ver")
  if ($Salida) { $args2 += @('-Salida', $Salida) }
  powershell @args2   # el JSON trae la versión del .exe copiado (no la de la rama); la etiqueta sí dice la de la rama
} finally {
  Get-Process | Where-Object { $_.Path -and $_.Path.StartsWith($base) } | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 2
  Remove-Item $base -Recurse -Force -ErrorAction SilentlyContinue
}
