# "Liberar memoria": le pide a Windows que recorte la memoria que las apps tienen apartada y no
# están usando (EmptyWorkingSet). No cierra nada ni se pierde trabajo; las apps la vuelven a
# pedir si la necesitan. Sin permisos de administrador solo alcanza a las apps de esta usuaria.
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -Namespace Comp -Name Mem -MemberDefinition @'
[DllImport("psapi.dll")] public static extern bool EmptyWorkingSet(System.IntPtr hProcess);
'@
$n = 0
foreach ($p in Get-Process) { try { if ([Comp.Mem]::EmptyWorkingSet($p.Handle)) { $n++ } } catch {} }
Write-Output (@{ procesos = $n } | ConvertTo-Json -Compress)
