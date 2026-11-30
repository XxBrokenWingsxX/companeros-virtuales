// Módulo "salud" del servicio nativo (solo Windows): estado de la compu, liberar memoria y
// vaciar papelera. Misma forma de datos que salud.ps1 / liberar-memoria.ps1 / vaciar-papelera.ps1.
// Temperatura de zona térmica: va en null (hace falta WMI "ThermalZoneInformation", que es
// complicado y no todas las compus lo traen); el JS pide ese dato aparte al PowerShell.
use crate::salud_logica::*;
use serde_json::Value;
use windows::core::PCWSTR;
use windows::Win32::Foundation::CloseHandle;
use windows::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
};
use windows::Win32::System::ProcessStatus::{K32EmptyWorkingSet, K32GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS};
use windows::Win32::System::Threading::{
    OpenProcess, PROCESS_QUERY_INFORMATION, PROCESS_QUERY_LIMITED_INFORMATION, PROCESS_SET_QUOTA,
};
use windows::Win32::UI::Shell::{
    SHEmptyRecycleBinW, SHQueryRecycleBinW, SHERB_NOCONFIRMATION, SHERB_NOPROGRESSUI, SHERB_NOSOUND, SHQUERYRBINFO,
};

pub fn atender(pide: &str, _args: &Value) -> Result<Value, String> {
    match pide {
        "salud.estado" => estado(),
        "salud.liberar_memoria" => liberar_memoria(),
        "salud.vaciar_papelera" => vaciar_papelera(),
        _ => Err(format!("orden desconocida: {pide}")),
    }
}

fn utf16(b: &[u16]) -> String {
    let fin = b.iter().position(|&c| c == 0).unwrap_or(b.len());
    String::from_utf16_lossy(&b[..fin])
}

/// (pid, nombre del exe) de todos los procesos.
fn procesos() -> Result<Vec<(u32, String)>, String> {
    unsafe {
        let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0).map_err(|e| e.message())?;
        let mut v = Vec::new();
        let mut e = PROCESSENTRY32W { dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        let mut ok = Process32FirstW(snap, &mut e).is_ok();
        while ok {
            v.push((e.th32ProcessID, utf16(&e.szExeFile)));
            ok = Process32NextW(snap, &mut e).is_ok();
        }
        let _ = CloseHandle(snap);
        Ok(v)
    }
}

fn memoria_de(pid: u32) -> Option<u64> {
    unsafe {
        let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut c = PROCESS_MEMORY_COUNTERS { cb: std::mem::size_of::<PROCESS_MEMORY_COUNTERS>() as u32, ..Default::default() };
        let r = K32GetProcessMemoryInfo(h, &mut c, c.cb).as_bool();
        let _ = CloseHandle(h);
        if r { Some(c.WorkingSetSize as u64) } else { None }
    }
}

fn papelera() -> Option<(i64, i64)> {
    unsafe {
        let mut i = SHQUERYRBINFO { cbSize: std::mem::size_of::<SHQUERYRBINFO>() as u32, ..Default::default() };
        SHQueryRecycleBinW(PCWSTR::null(), &mut i).ok()?;
        Some((i.i64Size, i.i64NumItems))
    }
}

fn estado() -> Result<Value, String> {
    let lista: Vec<(String, u64)> = procesos()?
        .into_iter()
        .filter(|(pid, _)| *pid != 0)
        .filter_map(|(pid, n)| memoria_de(pid).map(|b| (n, b)))
        .collect();
    let apps = top_apps(&lista, 6);
    Ok(armar_estado(None, &apps, papelera()))
}

fn liberar_memoria() -> Result<Value, String> {
    let mut n = 0u32;
    for (pid, _) in procesos()? {
        if pid == 0 { continue; }
        unsafe {
            if let Ok(h) = OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_SET_QUOTA, false, pid) {
                if K32EmptyWorkingSet(h).as_bool() { n += 1; }
                let _ = CloseHandle(h);
            }
        }
    }
    Ok(resultado_liberar(n))
}

fn vaciar_papelera() -> Result<Value, String> {
    unsafe {
        SHEmptyRecycleBinW(None, PCWSTR::null(), SHERB_NOCONFIRMATION | SHERB_NOPROGRESSUI | SHERB_NOSOUND)
            .map_err(|e| e.message())?;
    }
    Ok(resultado_vaciar())
}
