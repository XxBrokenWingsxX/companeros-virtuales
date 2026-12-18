// Módulo "escritorio" del servicio nativo (solo Windows): dónde están los iconos del escritorio.
// Los compas los usan de escondite en las escondidas. Solo lee: le pregunta a la lista del escritorio
// (SysListView32 de Explorer) el rectángulo de cada icono. Si los iconos están ocultos, o Explorer no
// contesta, regresa una lista vacía y el juego sigue con otros escondites.
use serde_json::{json, Value};
use std::ffi::c_void;
use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM, POINT, RECT, WPARAM};
use windows::Win32::Graphics::Gdi::ClientToScreen;
use windows::Win32::System::Diagnostics::Debug::ReadProcessMemory;
use windows::Win32::System::Memory::{VirtualAllocEx, VirtualFreeEx, MEM_COMMIT, MEM_RELEASE, MEM_RESERVE, PAGE_READWRITE};
use windows::Win32::System::Threading::{OpenProcess, PROCESS_VM_OPERATION, PROCESS_VM_READ, PROCESS_VM_WRITE};
use windows::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
use windows::Win32::UI::WindowsAndMessaging::{
    FindWindowExW, FindWindowW, GetWindowThreadProcessId, IsWindowVisible, SendMessageTimeoutW, SMTO_ABORTIFHUNG, SMTO_NORMAL,
};

const LVM_GETITEMCOUNT: u32 = 0x1004;
const LVM_GETITEMRECT: u32 = 0x100E;
const MAX_ICONOS: i32 = 120;

pub fn atender(pide: &str, _args: &Value) -> Result<Value, String> {
    match pide {
        "escritorio.iconos" => Ok(json!({ "iconos": iconos().unwrap_or_default() })),
        "escritorio.captura" => Ok(json!({ "captura": tecla_de_captura() })),
        _ => Err(format!("orden desconocida: {pide}")),
    }
}

unsafe fn lista_del_escritorio() -> Option<HWND> {
    // Windows pone la lista de iconos dentro de "Progman" o, si hay fondo de pantalla animado/slideshow, dentro de un "WorkerW".
    let mut defview: Option<HWND> = None;
    if let Ok(progman) = FindWindowW(w!("Progman"), PCWSTR::null()) {
        if let Ok(d) = FindWindowExW(Some(progman), None, w!("SHELLDLL_DefView"), PCWSTR::null()) { defview = Some(d); }
    }
    if defview.is_none() {
        let mut previo: Option<HWND> = None;
        for _ in 0..40 {
            let Ok(ww) = FindWindowExW(None, previo, w!("WorkerW"), PCWSTR::null()) else { break };
            if let Ok(d) = FindWindowExW(Some(ww), None, w!("SHELLDLL_DefView"), PCWSTR::null()) { defview = Some(d); break; }
            previo = Some(ww);
        }
    }
    let lista = FindWindowExW(Some(defview?), None, w!("SysListView32"), PCWSTR::null()).ok()?;
    if !IsWindowVisible(lista).as_bool() { return None; }   // "Mostrar iconos del escritorio" apagado
    Some(lista)
}

unsafe fn mensaje(h: HWND, msg: u32, wp: usize, lp: isize) -> Option<isize> {
    let mut res: usize = 0;
    let r = SendMessageTimeoutW(h, msg, WPARAM(wp), LPARAM(lp), SMTO_ABORTIFHUNG | SMTO_NORMAL, 600, Some(&mut res));
    if r.0 == 0 { None } else { Some(res as isize) }
}

pub fn iconos() -> Result<Vec<Value>, String> {
    unsafe {
        let Some(lista) = lista_del_escritorio() else { return Ok(Vec::new()) };
        let total = mensaje(lista, LVM_GETITEMCOUNT, 0, 0).unwrap_or(0).clamp(0, MAX_ICONOS as isize) as i32;
        if total == 0 { return Ok(Vec::new()); }
        let mut pid = 0u32;
        GetWindowThreadProcessId(lista, Some(&mut pid));
        if pid == 0 { return Err("sin proceso del escritorio".into()); }
        let proc = OpenProcess(PROCESS_VM_OPERATION | PROCESS_VM_READ | PROCESS_VM_WRITE, false, pid).map_err(|e| format!("abrir explorer: {e}"))?;
        // un RECT en la memoria de Explorer, donde la lista escribe la respuesta
        let remoto = VirtualAllocEx(proc, None, 4096, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
        if remoto.is_null() { let _ = CloseHandle(proc); return Err("sin memoria en explorer".into()); }
        let mut out = Vec::new();
        for i in 0..total {
            // rect.left = 0 (LVIR_BOUNDS: icono + nombre); la memoria nueva viene en ceros
            if mensaje(lista, LVM_GETITEMRECT, i as usize, remoto as isize).unwrap_or(0) == 0 { continue; }
            let mut r = RECT::default();
            if ReadProcessMemory(proc, remoto as *const c_void, &mut r as *mut RECT as *mut c_void, std::mem::size_of::<RECT>(), None).is_err() { continue; }
            let mut a = POINT { x: r.left, y: r.top };
            let mut b = POINT { x: r.right, y: r.bottom };
            if !ClientToScreen(lista, &mut a).as_bool() || !ClientToScreen(lista, &mut b).as_bool() { continue; }
            let (ancho, alto) = (b.x - a.x, b.y - a.y);
            if ancho < 16 || alto < 16 || ancho > 600 || alto > 600 { continue; }
            out.push(json!({ "x": a.x, "y": a.y, "w": ancho, "h": alto }));
        }
        let _ = VirtualFreeEx(proc, remoto, 0, MEM_RELEASE);
        let _ = CloseHandle(proc);
        Ok(out)
    }
}

/// ¿Están apretadas ahora las teclas de captura de pantalla (ImprPant o Win+Mayús+S)?
/// Solo mira ESAS teclas (nunca qué se escribe). JS detecta el flanco para posar justo al apretarlas.
pub fn tecla_de_captura() -> bool {
    let abajo = |vk: i32| unsafe { (GetAsyncKeyState(vk) as u16) & 0x8000 != 0 };
    abajo(0x2C) || ((abajo(0x5B) || abajo(0x5C)) && abajo(0x10) && abajo(0x53))
}
