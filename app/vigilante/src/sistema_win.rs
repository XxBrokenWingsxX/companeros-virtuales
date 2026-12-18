// La parte que habla con Windows. Un solo ciclo de 1 s:
//   sistema: cada 1 s   (pantalla completa + app al frente)
//   medios:  cada 2 s   (sesiones de medios de Windows: Spotify, YouTube en el navegador...)
//   ventanas: cada 5 s  (títulos de WhatsApp, Discord, Telegram y Messenger; solo el título)
//   posiciones: cada 0.3 s (dónde están las ventanas abiertas, para que los compas se paren en su borde;
//               solo números, nunca títulos ni contenido)
use crate::json_util::*;
use std::io::{BufRead, Write};
use std::time::Duration;
use windows::core::BOOL;
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSession as Sesion, GlobalSystemMediaTransportControlsSessionManager as Gestor,
    GlobalSystemMediaTransportControlsSessionPlaybackStatus as Estado,
};
use crate::ventanas_logica::{bordes_visibles, linea_posiciones, sirve_de_plataforma, Rect, Ventana, MIN_ANCHO};
use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM, RECT};
use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS};
use windows::Win32::UI::HiDpi::{SetProcessDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2};
use windows::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
};
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};
use windows::Win32::UI::Shell::SHQueryUserNotificationState;
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, GetForegroundWindow, GetWindowLongW, GetWindowRect, GetWindowTextLengthW, GetWindowTextW,
    GetWindowThreadProcessId, IsIconic, IsWindowVisible, IsZoomed, GWL_EXSTYLE, WS_EX_TOOLWINDOW, WS_EX_TRANSPARENT,
};

fn emitir(l: &str) {
    let mut o = std::io::stdout().lock();
    let _ = o.write_all(l.as_bytes());
    let _ = o.write_all(b"\n");
    let _ = o.flush();
}

fn utf16(b: &[u16]) -> String {
    let fin = b.iter().position(|&c| c == 0).unwrap_or(b.len());
    String::from_utf16_lossy(&b[..fin])
}

// ---------- sistema ----------
fn estado_notificaciones() -> Result<i32, String> {
    unsafe { SHQueryUserNotificationState().map(|e| e.0).map_err(|e| e.message()) }
}

fn ruta_de(pid: u32) -> String {
    unsafe {
        let Ok(h) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) else { return String::new() };
        let mut buf = [0u16; 1024];
        let mut n = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(h, PROCESS_NAME_WIN32, windows::core::PWSTR(buf.as_mut_ptr()), &mut n).is_ok();
        let _ = CloseHandle(h);
        if ok { String::from_utf16_lossy(&buf[..n as usize]) } else { String::new() }
    }
}

// Cuando no se puede abrir el proceso (por ejemplo uno de administrador) todavía se le saca el nombre.
fn nombre_por_lista(pid: u32) -> String {
    unsafe {
        let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else { return String::new() };
        let mut e = PROCESSENTRY32W { dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        let mut nombre = String::new();
        if Process32FirstW(snap, &mut e).is_ok() {
            loop {
                if e.th32ProcessID == pid { nombre = utf16(&e.szExeFile); break; }
                if Process32NextW(snap, &mut e).is_err() { break; }
            }
        }
        let _ = CloseHandle(snap);
        nombre
    }
}

fn sin_exe(n: &str) -> String {
    match n.rsplit_once('.') { Some((a, e)) if e.eq_ignore_ascii_case("exe") => a.to_string(), _ => n.to_string() }
}

struct Sistema { ultimo: String, pid: u32, nombre: String, ruta: String }

impl Sistema {
    fn tic(&mut self) -> Result<Option<String>, String> {
        let estado = estado_notificaciones()?;
        let mut pid = 0u32;
        unsafe { GetWindowThreadProcessId(GetForegroundWindow(), Some(&mut pid)); }
        if pid != self.pid {
            self.pid = pid; self.nombre.clear(); self.ruta.clear();
            if pid > 0 {
                self.ruta = ruta_de(pid);
                self.nombre = match self.ruta.rsplit(['\\', '/']).next() {
                    Some(f) if !f.is_empty() => sin_exe(f),
                    _ => sin_exe(&nombre_por_lista(pid)),
                };
            }
        }
        let clave = format!("{estado}|{pid}");
        if clave == self.ultimo { return Ok(None); }
        self.ultimo = clave;
        Ok(Some(linea_sistema(estado, pid, &self.nombre, &self.ruta)))
    }
}

// ---------- medios ----------
struct Medios { gestor: Gestor, ultimo: String }

fn s(h: windows::core::HSTRING) -> String { h.to_string() }

impl Medios {
    fn nuevo() -> Result<Self, String> {
        let gestor = Gestor::RequestAsync().map_err(|e| e.message())?.join().map_err(|e| e.message())?;
        Ok(Medios { gestor, ultimo: String::new() })
    }

    fn tic(&mut self) -> Result<Option<String>, String> {
        let e = |x: windows::core::Error| x.message();
        let mut elegida: Option<Sesion> = None;
        for ses in self.gestor.GetSessions().map_err(e)? {
            if ses.GetPlaybackInfo().and_then(|i| i.PlaybackStatus()).map_err(e)? == Estado::Playing {
                elegida = Some(ses);
                break;
            }
        }
        if elegida.is_none() { elegida = self.gestor.GetCurrentSession().ok(); }
        let linea = match elegida {
            Some(ses) => {
                let m = ses.TryGetMediaPropertiesAsync().map_err(e)?.join().map_err(e)?;
                let estado = match ses.GetPlaybackInfo().and_then(|i| i.PlaybackStatus()).map_err(e)? {
                    Estado::Closed => "Closed", Estado::Opened => "Opened", Estado::Changing => "Changing",
                    Estado::Stopped => "Stopped", Estado::Playing => "Playing", Estado::Paused => "Paused", _ => "Opened",
                };
                let generos: Vec<String> = m.Genres().map(|g| g.into_iter().map(s).collect()).unwrap_or_default();
                linea_medios(
                    &s(ses.SourceAppUserModelId().unwrap_or_default()), estado,
                    &s(m.Title().unwrap_or_default()), &s(m.Artist().unwrap_or_default()),
                    &s(m.AlbumTitle().unwrap_or_default()), &generos.join(", "),
                )
            }
            None => linea_medios("", "None", "", "", "", ""),
        };
        if linea == self.ultimo { return Ok(None); }
        self.ultimo = linea.clone();
        Ok(Some(linea))
    }
}

// ---------- ventanas de mensajes ----------
unsafe extern "system" fn por_ventana(h: HWND, p: LPARAM) -> BOOL {
    let lista = &mut *(p.0 as *mut Vec<String>);
    if !IsWindowVisible(h).as_bool() { return true.into(); }
    let n = GetWindowTextLengthW(h);
    if n <= 0 || n > 300 { return true.into(); }
    let mut buf = vec![0u16; n as usize + 1];
    let leidos = GetWindowTextW(h, &mut buf);
    if leidos > 0 {
        let t = String::from_utf16_lossy(&buf[..leidos as usize]);
        if es_app_de_mensajes(&t) { lista.push(t); }
    }
    true.into()
}

fn titulos_de_mensajes() -> Vec<String> {
    let mut lista: Vec<String> = Vec::new();
    unsafe { let _ = EnumWindows(Some(por_ventana), LPARAM(&mut lista as *mut Vec<String> as isize)); }
    lista.sort_by_key(|t| t.to_lowercase());
    lista
}

// ---------- posiciones de las ventanas ----------
struct CtxPos { lista: Vec<Ventana>, propio: u32 }

unsafe extern "system" fn por_posicion(h: HWND, p: LPARAM) -> BOOL {
    let ctx = &mut *(p.0 as *mut CtxPos);
    if !IsWindowVisible(h).as_bool() || IsIconic(h).as_bool() { return true.into(); }
    let mut oculta: u32 = 0;
    let _ = DwmGetWindowAttribute(h, DWMWA_CLOAKED, &mut oculta as *mut u32 as *mut _, 4);
    if oculta != 0 { return true.into(); }   // ventanas "escondidas" de Windows (otros escritorios, apps suspendidas)
    let ex = GetWindowLongW(h, GWL_EXSTYLE) as u32;
    if ex & (WS_EX_TRANSPARENT.0 | WS_EX_TOOLWINDOW.0) != 0 { return true.into(); }   // las que dejan pasar el clic (como nuestra capa) y las de herramientas
    let mut pid = 0u32;
    GetWindowThreadProcessId(h, Some(&mut pid));
    if pid == ctx.propio { return true.into(); }   // nuestras propias ventanas
    if GetWindowTextLengthW(h) <= 0 { return true.into(); }   // ayudantes invisibles sin nombre
    let mut r = RECT::default();
    // el borde "de verdad" que se ve (GetWindowRect incluye marcos invisibles)
    if DwmGetWindowAttribute(h, DWMWA_EXTENDED_FRAME_BOUNDS, &mut r as *mut RECT as *mut _, std::mem::size_of::<RECT>() as u32).is_err()
        && GetWindowRect(h, &mut r).is_err() { return true.into(); }
    let rect = Rect { x: r.left, y: r.top, w: r.right - r.left, h: r.bottom - r.top };
    if rect.w <= 0 || rect.h <= 0 { return true.into(); }
    let maximizada = IsZoomed(h).as_bool();
    ctx.lista.push(Ventana { rect, plataforma: sirve_de_plataforma(rect, maximizada) });
    true.into()
}

fn pid_padre() -> u32 {
    let yo = std::process::id();
    unsafe {
        let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else { return 0 };
        let mut e = PROCESSENTRY32W { dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        let mut padre = 0;
        if Process32FirstW(snap, &mut e).is_ok() {
            loop {
                if e.th32ProcessID == yo { padre = e.th32ParentProcessID; break; }
                if Process32NextW(snap, &mut e).is_err() { break; }
            }
        }
        let _ = CloseHandle(snap);
        padre
    }
}

fn vigilar_posiciones() {
    let propio = pid_padre();
    let depurar = std::env::var_os("VIGILANTE_DEPURAR").is_some();   // para diagnosticar: lista todas las ventanas que ve
    let mut ultima = String::from("\u{0}");
    let mut ultima_dep = String::new();
    loop {
        let ritmo = crate::ordenes::RITMO_POSICIONES_MS.load(std::sync::atomic::Ordering::Relaxed);
        if ritmo == 0 {   // pausado: nadie usa las posiciones; al volver se reemite la lista
            ultima = String::from("\u{0}");
            std::thread::sleep(Duration::from_millis(500));
            continue;
        }
        let mut ctx = CtxPos { lista: Vec::new(), propio };
        unsafe { let _ = EnumWindows(Some(por_posicion), LPARAM(&mut ctx as *mut CtxPos as isize)); }
        if depurar {
            let todas: Vec<String> = ctx.lista.iter().map(|v| format!("{}x{}+{}+{}{}", v.rect.w, v.rect.h, v.rect.x, v.rect.y, if v.plataforma { " (sirve)" } else { "" })).collect();
            let dep = format!("{{\"tipo\":\"depuracion\",\"propio\":{},\"ventanas\":{:?}}}", propio, todas);
            if dep != ultima_dep { emitir(&dep); ultima_dep = dep; }
        }
        let linea = linea_posiciones(&bordes_visibles(&ctx.lista, MIN_ANCHO));
        if linea != ultima { emitir(&linea); ultima = linea; }
        std::thread::sleep(Duration::from_millis(ritmo));
    }
}

// Un error se avisa una vez y otra vez solo si cambia, para no llenar la bitácora.
fn avisar_error(tipo: &str, ultimo: &mut String, msg: String) {
    if *ultimo != msg { emitir(&linea_error(tipo, &msg)); *ultimo = msg; }
}

pub fn correr() {
    // Los pedidos de la app llegan por la entrada estándar (una línea cada uno, ver ordenes.rs).
    // Cada uno se atiende en su propio hilo para que uno lento no frene a los demás.
    // Si quien nos lanzó se cierra, la entrada se acaba y nos vamos con él.
    std::thread::spawn(|| {
        for l in std::io::stdin().lock().lines() {
            let Ok(l) = l else { break };
            std::thread::spawn(move || { if let Some(r) = crate::ordenes::procesar_linea(&l) { emitir(&r); } });
        }
        std::process::exit(0);
    });
    emitir(&format!("{{\"tipo\":\"hola\",\"version\":\"{}\",\"protocolo\":{}}}", env!("CARGO_PKG_VERSION"), crate::ordenes::PROTOCOLO));

    unsafe {
        let _ = RoInitialize(RO_INIT_MULTITHREADED);
        // coordenadas en píxeles reales (si no, con pantallas escaladas Windows nos da números "encogidos")
        let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    }
    std::thread::spawn(vigilar_posiciones);

    let mut sistema = Sistema { ultimo: String::new(), pid: 0, nombre: String::new(), ruta: String::new() };
    let mut hay_sistema = estado_notificaciones().is_ok();
    if !hay_sistema { emitir(&linea_error("sistema", "no pude leer el estado de pantalla completa")); }

    let mut medios = match Medios::nuevo() {
        Ok(m) => Some(m),
        Err(e) => { emitir(&linea_error("medios", &format!("sin sesiones de medios: {e}"))); None }
    };

    let mut ultimas_ventanas = String::from("\u{0}");
    let (mut err_s, mut err_m) = (String::new(), String::new());
    let mut vuelta: u64 = 0;
    loop {
        if hay_sistema {
            match sistema.tic() {
                Ok(Some(l)) => { emitir(&l); err_s.clear(); }
                Ok(None) => {}
                Err(e) => avisar_error("sistema", &mut err_s, e),
            }
        }
        if let Some(m) = medios.as_mut() {
            if vuelta % 2 == 0 {
                match m.tic() {
                    Ok(Some(l)) => { emitir(&l); err_m.clear(); }
                    Ok(None) => {}
                    Err(e) => avisar_error("medios", &mut err_m, e),
                }
            }
        }
        if vuelta % 5 == 0 {
            let t = titulos_de_mensajes();
            let clave = t.join("\n");
            if clave != ultimas_ventanas { ultimas_ventanas = clave; emitir(&linea_ventanas(&t)); }
        }
        if !hay_sistema && medios.is_none() { std::process::exit(1); }
        hay_sistema = hay_sistema || estado_notificaciones().is_ok();
        vuelta += 1;
        std::thread::sleep(Duration::from_millis(1000));
    }
}
