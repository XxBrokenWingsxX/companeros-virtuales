# Revisión de la compu para la pestaña "Mi compu" (solo lee, no cambia nada).
# Imprime UNA línea JSON: temperatura (zona térmica de Windows), apps que más memoria usan y
# cuánto hay en la papelera. Lo que Windows no comparta en esta compu sale como null.
$ErrorActionPreference = 'SilentlyContinue'
$r = @{}
# temperatura: los "Thermal Zone" de Windows vienen en Kelvin. No todas las compus los exponen.
$zonas = Get-CimInstance -ClassName Win32_PerfFormattedData_Counters_ThermalZoneInformation
if ($zonas) { $k = ($zonas | Measure-Object -Property Temperature -Maximum).Maximum; if ($k -gt 200) { $r.tempZona = [math]::Round($k - 273.15, 1) } }
# apps que más memoria usan (sumando todas sus ventanas/procesos)
$r.apps = @(Get-Process | Group-Object -Property ProcessName | ForEach-Object {
  [pscustomobject]@{ nombre = $_.Name; mb = [math]::Round((($_.Group | Measure-Object WorkingSet64 -Sum).Sum) / 1MB) }
} | Sort-Object mb -Descending | Select-Object -First 6)
# papelera: cuánto ocupa
try {
  $shell = New-Object -ComObject Shell.Application
  $items = $shell.Namespace(10).Items()
  $t = 0; $n = 0
  foreach ($i in $items) { $t += [int64]$i.Size; $n++ }
  $r.papelera = @{ bytes = $t; archivos = $n }
} catch { $r.papelera = $null }
Write-Output ($r | ConvertTo-Json -Compress -Depth 4)
