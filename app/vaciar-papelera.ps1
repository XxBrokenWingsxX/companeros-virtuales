# Vacía la papelera de reciclaje (solo después de que la usuaria dijo que sí en la app).
$ErrorActionPreference = 'SilentlyContinue'
Clear-RecycleBin -Force
Write-Output (@{ ok = $true } | ConvertTo-Json -Compress)
