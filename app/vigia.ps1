# Un solo PowerShell para todo lo que la app vigila en Windows (antes eran dos procesos y gastaban el doble):
#  - tipo "sistema": pantalla completa y app al frente (para esconderse y para el Modo gaming).
#    SHQueryUserNotificationState: 1 sin sesión, 2 ocupado (pantalla completa), 3 juego Direct3D,
#    4 presentación, 5 normal, 6 hora tranquila, 7 app moderna en pantalla completa.
#  - tipo "medios": lo que suena (Spotify, YouTube en el navegador...) por las sesiones de medios.
#  - tipo "ventanas": títulos de las ventanas de WhatsApp, Discord, Telegram y Messenger (cada 5 s),
#    para saber si hay mensajes nuevos, por ejemplo "(3) WhatsApp". Solo el título: nunca el contenido.
# Imprime una línea JSON cada vez que algo cambia. Solo lee, no cambia nada.
# Si una de las dos partes no se puede cargar, la otra sigue funcionando.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
function Linea($obj) { [Console]::Out.WriteLine(($obj | ConvertTo-Json -Compress -Depth 4)); [Console]::Out.Flush() }

# ---- parte "sistema" ----
$haySistema = $true
try {
  Add-Type -Namespace Comp -Name Shell -MemberDefinition @'
[DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int state);
[DllImport("user32.dll")] public static extern System.IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr hWnd, out uint pid);
'@
} catch { $haySistema = $false; Linea @{ tipo = 'sistema'; error = "no pude cargar shell32: $($_.Exception.Message)" } }

# ---- parte "medios" ----
$hayMedios = $true
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
  })[0]
  function Await($op, [Type]$type) {
    $task = $asTaskGeneric.MakeGenericMethod($type).Invoke($null, @($op))
    $task.Wait(-1) | Out-Null
    $task.Result
  }
  [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime] | Out-Null
  [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime] | Out-Null
  $Mgr = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]
  $Props = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]
  $manager = Await ($Mgr::RequestAsync()) $Mgr
} catch { $hayMedios = $false; Linea @{ tipo = 'medios'; error = "sin sesiones de medios: $($_.Exception.Message)" } }

# ---- parte "ventanas" ----
$hayVentanas = $true
try {
  Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Text; using System.Runtime.InteropServices; using System.Text.RegularExpressions;
public static class CompVentanas {
  delegate bool EnumProc(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  static readonly Regex Apps = new Regex("WhatsApp|Discord|Telegram|Messenger", RegexOptions.IgnoreCase);
  public static string[] Titulos() {
    var l = new List<string>();
    EnumWindows((h, p) => {
      if (!IsWindowVisible(h)) return true;
      int n = GetWindowTextLength(h); if (n <= 0 || n > 300) return true;
      var sb = new StringBuilder(n + 1); GetWindowText(h, sb, sb.Capacity);
      var t = sb.ToString(); if (Apps.IsMatch(t)) l.Add(t);
      return true;
    }, IntPtr.Zero);
    return l.ToArray();
  }
}
'@
} catch { $hayVentanas = $false; Linea @{ tipo = 'ventanas'; error = "no pude leer ventanas: $($_.Exception.Message)" } }

if (-not $haySistema -and -not $hayMedios -and -not $hayVentanas) { exit 1 }
$ultimasVentanas = ''

$ultimoSistema = ''; $ultimoPid = [uint32]0; $nombre = ''; $ruta = ''
$ultimoMedio = ''; $vuelta = 0
while ($true) {
  # sistema: cada 1 s (barato: dos llamadas a Windows; el nombre del proceso solo si cambió la app)
  if ($haySistema) {
    try {
      $estado = 0
      [void][Comp.Shell]::SHQueryUserNotificationState([ref]$estado)
      $fgPid = [uint32]0
      [void][Comp.Shell]::GetWindowThreadProcessId([Comp.Shell]::GetForegroundWindow(), [ref]$fgPid)
      if ($fgPid -ne $ultimoPid) {
        $ultimoPid = $fgPid; $nombre = ''; $ruta = ''
        if ($fgPid -gt 0) { $p = Get-Process -Id $fgPid -ErrorAction SilentlyContinue; if ($p) { $nombre = $p.ProcessName; $ruta = [string]$p.Path } }
      }
      $clave = "$estado|$fgPid"
      if ($clave -ne $ultimoSistema) {
        $ultimoSistema = $clave
        $ocupado = ($estado -eq 2 -or $estado -eq 3 -or $estado -eq 4 -or $estado -eq 7)
        Linea @{ tipo = 'sistema'; estado = $estado; pantallaCompleta = $ocupado; fg = @{ pid = $fgPid; nombre = $nombre; ruta = $ruta } }
      }
    } catch { }
  }
  # medios: cada 2 s (pedir los datos de la canción es lo más caro)
  if ($hayMedios -and ($vuelta % 2 -eq 0)) {
    try {
      $pick = $null
      foreach ($s in $manager.GetSessions()) {
        if ($s.GetPlaybackInfo().PlaybackStatus.ToString() -eq 'Playing') { $pick = $s; break }
      }
      if (-not $pick) { $pick = $manager.GetCurrentSession() }
      if ($pick) {
        $m = Await ($pick.TryGetMediaPropertiesAsync()) $Props
        $obj = [ordered]@{
          tipo   = 'medios'
          app    = [string]$pick.SourceAppUserModelId
          status = $pick.GetPlaybackInfo().PlaybackStatus.ToString()
          title  = [string]$m.Title
          artist = [string]$m.Artist
          album  = [string]$m.AlbumTitle
          genres = (@($m.Genres) -join ', ')
        }
      } else {
        $obj = [ordered]@{ tipo = 'medios'; app = ''; status = 'None'; title = ''; artist = ''; album = ''; genres = '' }
      }
      $json = $obj | ConvertTo-Json -Compress
      if ($json -ne $ultimoMedio) { [Console]::Out.WriteLine($json); [Console]::Out.Flush(); $ultimoMedio = $json }
    } catch { Linea @{ tipo = 'medios'; error = $_.Exception.Message } }
  }
  # ventanas de mensajes: cada 5 s
  if ($hayVentanas -and ($vuelta % 5 -eq 0)) {
    try {
      $t = @([CompVentanas]::Titulos() | Sort-Object)
      $clave = $t -join "`n"
      if ($clave -ne $ultimasVentanas) { $ultimasVentanas = $clave; Linea @{ tipo = 'ventanas'; titulos = $t } }
    } catch { }
  }
  $vuelta++
  Start-Sleep -Milliseconds 1000
}
