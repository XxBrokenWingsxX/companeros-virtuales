# Mide la app Compañeros virtuales en Windows: RAM, CPU, GPU 3D y VRAM durante N segundos. SOLO LEE: no cierra ni toca nada.
# OJO: David a veces juega (LoL). Pídele permiso antes de correr esto en su PC.
# Uso:  powershell -ExecutionPolicy Bypass -File medir.ps1 [-Segundos 60] [-Etiqueta "3.10.2 normal"] [-Salida medicion.json]
param([int]$Segundos = 60, [string]$Etiqueta = '', [string]$Salida = '')
$ErrorActionPreference = 'SilentlyContinue'
$nombre = 'Compañeros virtuales'
function Procs { Get-Process | Where-Object { $_.ProcessName -eq $nombre -or $_.MainModule.FileName -like '*Compañeros virtuales*' -or $_.ProcessName -like 'Compa*virtuales*' } }
$p0 = @(Procs)
if ($p0.Count -eq 0) { Write-Output '{"error":"La app no está abierta (no hay procesos Compañeros virtuales)"}'; exit 2 }
$ids = $p0 | ForEach-Object { $_.Id }
$cpu0 = ($p0 | Measure-Object CPU -Sum).Sum; $t0 = Get-Date
$muestras = @(); $gpu = @(); $vram = @()
$n = [math]::Max(1, [int]($Segundos / 5))
for ($i = 0; $i -lt $n; $i++) {
  Start-Sleep -Seconds 5
  $p = @(Procs); if ($p.Count -eq 0) { $muestras += @{ cerrada = $true }; break }
  $muestras += @{ ram_trabajo_mb = [math]::Round((($p | Measure-Object WorkingSet64 -Sum).Sum) / 1MB); ram_privada_mb = [math]::Round((($p | Measure-Object PrivateMemorySize64 -Sum).Sum) / 1MB); procesos = $p.Count }
  $idsAhora = $p | ForEach-Object { $_.Id }
  $g = 0; $v = 0
  foreach ($id in $idsAhora) {
    $c = (Get-Counter "\GPU Engine(pid_${id}_*engtype_3D)\Utilization Percentage" -ErrorAction SilentlyContinue).CounterSamples | Measure-Object CookedValue -Sum
    if ($c.Sum) { $g += $c.Sum }
    $m = (Get-Counter "\GPU Process Memory(pid_${id}_*)\Dedicated Usage" -ErrorAction SilentlyContinue).CounterSamples | Measure-Object CookedValue -Sum
    if ($m.Sum) { $v += $m.Sum }
  }
  $gpu += $g; $vram += [math]::Round($v / 1MB)
}
$p1 = @(Procs); $seg = ((Get-Date) - $t0).TotalSeconds
$cpuPct = if ($p1.Count) { [math]::Round((((($p1 | Measure-Object CPU -Sum).Sum) - $cpu0) / $seg / [Environment]::ProcessorCount) * 100, 2) } else { $null }
$vivas = @($muestras | Where-Object { -not $_.cerrada })
$prom = { param($a) if ($a.Count) { [math]::Round(($a | Measure-Object -Average).Average, 1) } else { $null } }
$res = [ordered]@{
  etiqueta = $Etiqueta; version = (Get-Item ($p0[0].Path)).VersionInfo.ProductVersion; segundos = [int]$seg
  cerro_sola_durante_medicion = ($muestras | Where-Object { $_.cerrada }).Count -gt 0
  ram_trabajo_mb_prom = (& $prom ($vivas | ForEach-Object { $_.ram_trabajo_mb })); ram_privada_mb_prom = (& $prom ($vivas | ForEach-Object { $_.ram_privada_mb }))
  procesos = if ($vivas.Count) { $vivas[-1].procesos } else { 0 }
  cpu_pct_total = $cpuPct; gpu_3d_pct_prom = (& $prom $gpu); gpu_3d_pct_max = if ($gpu.Count) { [math]::Round(($gpu | Measure-Object -Maximum).Maximum, 1) } else { $null }
  vram_mb_prom = (& $prom $vram)
  gpu = (Get-CimInstance Win32_VideoController | Select-Object -First 1 -ExpandProperty Name)
  juego_abierto = [bool](Get-Process | Where-Object { $_.ProcessName -match 'LeagueClient|League of Legends' })
}
$json = $res | ConvertTo-Json -Depth 4
if ($Salida) { $json | Set-Content -Encoding UTF8 $Salida }
Write-Output $json
