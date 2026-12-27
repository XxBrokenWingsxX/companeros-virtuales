# Kit de pruebas en PC real (cv probar-pc). Mide RAM/CPU/GPU/VRAM y CUADROS del 3D en dos momentos (compas quietos y compas en movimiento)
# y guía una lista de pruebas a mano. Deja reporte-pc.json (se pega en el hilo; 'cv probar-pc informe reporte-pc.json' lo vuelve reporte).
# PIDE PERMISO antes de correr: David a veces juega LoL. No corre si hay un juego abierto. No manda teclas ni toca %APPDATA%.
# Modo 'copia' (por defecto): copia el .exe instalado a %TEMP%, lo abre con datos vacíos temporales y un puerto de depuración local (127.0.0.1) para contar cuadros; lo borra al terminar.
# Modo 'instalada': mide la app que ya está abierta (solo lectura; sin cuadros porque no tiene el puerto).
# Uso:  powershell -ExecutionPolicy Bypass -File probar-pc.ps1 [-Modo copia|instalada] [-OkDe "David"] [-SinPreguntas] [-Salida reporte-pc.json] [-Puerto 9339]
param([ValidateSet('copia', 'instalada')][string]$Modo = 'copia', [string]$OkDe = '', [switch]$SinPreguntas, [string]$Salida = 'reporte-pc.json', [int]$Puerto = 9339, [string]$Lista = '')
$ErrorActionPreference = 'Continue'
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Lista) { foreach ($c in @((Join-Path $aqui 'lista.json'), (Join-Path $aqui '..\..\app\pruebas\kit-pc\lista.json'))) { if (Test-Path $c) { $Lista = $c; break } } }
if (-not $Lista -or -not (Test-Path $Lista)) { Write-Output '{"error":"no encuentro lista.json junto al script"}'; exit 2 }
$cfg = Get-Content $Lista -Raw -Encoding UTF8 | ConvertFrom-Json
$medir = Join-Path $aqui 'medir.ps1'
if (-not (Test-Path $medir)) { Write-Output '{"error":"falta medir.ps1 junto al script"}'; exit 2 }

function Hay-Juego { [bool](Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match 'LeagueClient|League of Legends|VALORANT|FortniteClient' }) }
function Procs-App { @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -like 'Compa*virtuales*' }) }

# 1) PERMISO
Write-Host "`nKit de pruebas de Compañeros virtuales" -ForegroundColor Cyan
Write-Host "Va a tardar unos 10 minutos, abre una copia de la app y mide la compu (solo lee)."
if (-not $OkDe) {
  $r = Read-Host '¿Tienes permiso de David y NO se está jugando? (s/n)'
  if ($r -notmatch '^(s|si|sí|y)$') { Write-Output '{"error":"sin permiso: no se corrió nada"}'; exit 4 }
  $OkDe = 'confirmado en la PC'
}
if (Hay-Juego) { Write-Output '{"error":"hay un juego abierto: espera a que termine para no estorbar ni medir mal"}'; exit 5 }

# 2) CUADROS: lee los contadores del 3D por el puerto de depuración (solo 127.0.0.1)
function Leer-Cuadros {
  try {
    $pags = @(Invoke-RestMethod "http://127.0.0.1:$Puerto/json" -TimeoutSec 5 | Where-Object { $_.type -eq 'page' -and $_.webSocketDebuggerUrl })
    $expr = 'JSON.stringify((()=>{const e=window.__mascotas&&window.__mascotas.__escena;return e?{d:e.dibujados||0,s:e.saltados||0}:null})())'
    foreach ($p in $pags) {
      $ws = New-Object System.Net.WebSockets.ClientWebSocket
      $ct = [Threading.CancellationToken]::None
      try {
        $ws.ConnectAsync([Uri]$p.webSocketDebuggerUrl, $ct).Wait(5000) | Out-Null
        $msg = @{ id = 1; method = 'Runtime.evaluate'; params = @{ expression = $expr; returnByValue = $true } } | ConvertTo-Json -Depth 5 -Compress
        $b = [Text.Encoding]::UTF8.GetBytes($msg)
        $ws.SendAsync([ArraySegment[byte]]$b, [Net.WebSockets.WebSocketMessageType]::Text, $true, $ct).Wait(5000) | Out-Null
        $buf = New-Object byte[] 65536
        $res = $ws.ReceiveAsync([ArraySegment[byte]]$buf, $ct).GetAwaiter().GetResult()
        $j = [Text.Encoding]::UTF8.GetString($buf, 0, $res.Count) | ConvertFrom-Json
        $v = $j.result.result.value
        if ($v -and $v -ne 'null') { return ($v | ConvertFrom-Json) }
      } catch { } finally { $ws.Dispose() }
    }
  } catch { }
  return $null
}

function Medir-Fase($nombre, $segundos) {
  $c0 = if ($Modo -eq 'copia') { Leer-Cuadros } else { $null }
  $t0 = Get-Date
  $json = & powershell -ExecutionPolicy Bypass -File $medir -Segundos $segundos -Etiqueta "probar-pc $nombre"
  $seg = ((Get-Date) - $t0).TotalSeconds
  $c1 = if ($c0) { Leer-Cuadros } else { $null }
  $cuadros = if ($c0 -and $c1) { [ordered]@{ segundos = [math]::Round($seg, 1); dibujados = [int]($c1.d - $c0.d); saltados = [int]($c1.s - $c0.s) } } else { $null }
  $m = try { $json -join "`n" | ConvertFrom-Json } catch { $null }
  [ordered]@{ medicion = $m; cuadros = $cuadros }
}

$base = $null; $fases = [ordered]@{}; $respuestas = @(); $verApp = ''
try {
  # 3) ABRIR LA APP
  if ($Modo -eq 'copia') {
    if (Procs-App) { Write-Output '{"error":"hay una app Compañeros abierta: ciérrala (clic derecho en la bandeja > salir) y repite, o usa -Modo instalada"}'; exit 3 }
    $instalada = Join-Path $env:LOCALAPPDATA 'Programs\companeros-virtuales'
    if (-not (Test-Path $instalada)) { $instalada = (Get-ChildItem (Join-Path $env:LOCALAPPDATA 'Programs') -Directory | Where-Object { $_.Name -like 'compa*' } | Select-Object -First 1).FullName }
    if (-not $instalada) { Write-Output '{"error":"no encuentro la app instalada"}'; exit 2 }
    $base = Join-Path $env:TEMP ('cv-probar-pc-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
    New-Item -ItemType Directory -Path $base | Out-Null
    Copy-Item $instalada (Join-Path $base 'exe') -Recurse
    $env:COMPANEROS_DATOS = Join-Path $base 'datos'
    $exe = (Get-ChildItem (Join-Path $base 'exe') -Filter *.exe | Where-Object { $_.Name -notlike 'Uninstall*' } | Select-Object -First 1).FullName
    $verApp = (Get-Item $exe).VersionInfo.ProductVersion
    Start-Process $exe -ArgumentList "--remote-debugging-port=$Puerto" | Out-Null
    Write-Host 'Abrí una copia de la app; espera 30 s a que se calme...'
    Start-Sleep -Seconds 30
  } else {
    $p = Procs-App; if (-not $p) { Write-Output '{"error":"abre la app primero (modo instalada)"}'; exit 2 }
    $verApp = (Get-Item $p[0].Path).VersionInfo.ProductVersion
  }

  # 4) MEDIR: quietos, luego en movimiento
  $q = $cfg.fases.quieto; Write-Host "`n[1/2] $($q.instruccion) Midiendo $($q.segundos) s..." -ForegroundColor Yellow
  $fases['quieto'] = Medir-Fase 'quieto' $q.segundos
  $a = $cfg.fases.activo; Write-Host "`n[2/2] $($a.instruccion)" -ForegroundColor Yellow
  if (-not $SinPreguntas) { Read-Host 'Pulsa Enter y empieza a arrastrar al compa' | Out-Null }
  Write-Host "Midiendo $($a.segundos) s..."
  $fases['activo'] = Medir-Fase 'activo' $a.segundos

  # 5) PRUEBAS GUIADAS
  if (-not $SinPreguntas) {
    $i = 0
    foreach ($t in $cfg.pruebas) {
      $i++
      Write-Host "`n($i/$($cfg.pruebas.Count)) $($t.titulo)$(if ($t.critica) { '  ★' })" -ForegroundColor Cyan
      if ($t.solo -eq 'instalada' -and $Modo -eq 'copia') { Write-Host '   (solo se puede en la app instalada: se omite)'; $respuestas += [ordered]@{ id = $t.id; estado = 'omitida'; nota = 'solo en la instalada' }; continue }
      foreach ($paso in $t.pasos) { Write-Host "   - $paso" }
      Write-Host "   Debe pasar: $($t.esperado)"
      $r = Read-Host '   ¿Salió bien? s = sí, n = no, o = omitir'
      $estado = switch -Regex ($r) { '^(s|si|sí)$' { 'ok' } '^n' { 'mal' } default { 'omitida' } }
      $nota = if ($estado -eq 'mal') { Read-Host '   ¿Qué pasó? (una línea)' } else { '' }
      $respuestas += [ordered]@{ id = $t.id; estado = $estado; nota = $nota }
    }
  }
} finally {
  if ($base) {
    Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($base) } | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    Remove-Item $base -Recurse -Force -ErrorAction SilentlyContinue
  }
}

# 6) REPORTE
$os = Get-CimInstance Win32_OperatingSystem; $cs = Get-CimInstance Win32_ComputerSystem
$rep = [ordered]@{
  kit = $cfg.version; fecha = (Get-Date).ToString('yyyy-MM-dd HH:mm'); modo = $Modo; permiso = [ordered]@{ ok_de = $OkDe }
  pc = [ordered]@{ cpu = (Get-CimInstance Win32_Processor | Select-Object -First 1 -ExpandProperty Name); ram_gb = [math]::Round($cs.TotalPhysicalMemory / 1GB); gpu = (Get-CimInstance Win32_VideoController | Select-Object -First 1 -ExpandProperty Name); windows = $os.Caption + ' ' + $os.BuildNumber }
  app = [ordered]@{ version = $verApp }
  fases = $fases; respuestas = $respuestas
}
$json = $rep | ConvertTo-Json -Depth 8
$json | Set-Content -Encoding UTF8 $Salida
Write-Host "`nListo. Guardé $Salida. Pega su contenido en el hilo (o pásame el archivo)." -ForegroundColor Green
Write-Output $json
