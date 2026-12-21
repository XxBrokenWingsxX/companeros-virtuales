//! Capa fina de Windows. Todo lo que toca Win32 vive aquí; en otros sistemas son
//! versiones vacías para poder compilar y probar el resto (Norma 3).

use bevy::math::Vec2;

#[cfg(windows)]
mod w {
    use super::Vec2;
    use windows::Win32::Foundation::POINT;
    use windows::Win32::System::ProcessStatus::{GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS_EX};
    use windows::Win32::System::Threading::GetCurrentProcess;
    use windows::Win32::UI::HiDpi::{SetProcessDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2};
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_CONTROL, VK_LBUTTON, VK_SHIFT};
    use windows::Win32::UI::WindowsAndMessaging::{GetCursorPos, GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN};

    pub fn preparar_proceso() {
        // Pixeles físicos reales, antes de que exista cualquier ventana.
        unsafe { let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2); }
    }
    pub fn tamano_pantalla() -> (u32, u32) {
        unsafe { (GetSystemMetrics(SM_CXSCREEN) as u32, GetSystemMetrics(SM_CYSCREEN) as u32) }
    }
    fn pulsada(vk: i32) -> bool { unsafe { (GetAsyncKeyState(vk) as u16 & 0x8000) != 0 } }
    pub fn cursor_global() -> Option<(Vec2, bool)> {
        let mut p = POINT::default();
        unsafe { GetCursorPos(&mut p).ok()?; }
        Some((Vec2::new(p.x as f32, p.y as f32), pulsada(VK_LBUTTON.0 as i32)))
    }
    pub fn pidieron_salir() -> bool {
        pulsada(VK_CONTROL.0 as i32) && pulsada(VK_SHIFT.0 as i32) && pulsada(b'Q' as i32)
    }
    /// (memoria de trabajo, memoria privada) en bytes.
    pub fn memoria() -> Option<(u64, u64)> {
        let mut c = PROCESS_MEMORY_COUNTERS_EX::default();
        c.cb = size_of::<PROCESS_MEMORY_COUNTERS_EX>() as u32;
        unsafe {
            GetProcessMemoryInfo(GetCurrentProcess(), (&mut c as *mut PROCESS_MEMORY_COUNTERS_EX).cast(), c.cb).ok()?;
        }
        Some((c.WorkingSetSize as u64, c.PrivateUsage as u64))
    }
}

#[cfg(not(windows))]
mod w {
    use super::Vec2;
    pub fn preparar_proceso() {}
    pub fn tamano_pantalla() -> (u32, u32) { (1280, 720) }
    pub fn cursor_global() -> Option<(Vec2, bool)> { None }
    pub fn pidieron_salir() -> bool { false }
    /// En Linux se lee /proc (solo para probar en la nube).
    pub fn memoria() -> Option<(u64, u64)> {
        let s = std::fs::read_to_string("/proc/self/statm").ok()?;
        let mut it = s.split_whitespace().skip(1);
        let rss: u64 = it.next()?.parse().ok()?;
        Some((rss * 4096, rss * 4096))
    }
}

pub use w::*;
