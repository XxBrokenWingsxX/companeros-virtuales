// Módulo "gaming" del servicio nativo (solo Windows): procesos, plan de energía y GPU NVIDIA,
// sin lanzar tasklist / powercfg / nvidia-smi.
use crate::gaming_logica::*;
use serde_json::{json, Value};
use std::ffi::c_void;
use windows::core::{GUID, PCSTR, PCWSTR};
use windows::Win32::Foundation::{CloseHandle, FreeLibrary, LocalFree, ERROR_SUCCESS, HLOCAL, HMODULE, INVALID_HANDLE_VALUE};
use windows::Win32::System::Diagnostics::ToolHelp::{CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS};
use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};
use windows::Win32::System::Power::{PowerEnumerate, PowerGetActiveScheme, PowerSetActiveScheme, ACCESS_SCHEME};

pub fn atender(pide: &str, args: &Value) -> Result<Value, String> {
    match pide {
        "gaming.procesos" => procesos(),
        "gaming.energia" => energia(args),
        "gaming.gpu" => Ok(gpu()),
        _ => Err(format!("orden desconocida: {pide}")),
    }
}

fn procesos() -> Result<Value, String> {
    unsafe {
        let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0).map_err(|e| format!("snapshot: {e}"))?;
        if snap == INVALID_HANDLE_VALUE { return Err("snapshot inválido".into()); }
        let mut lista = Vec::new();
        let mut e = PROCESSENTRY32W { dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        let mut hay = Process32FirstW(snap, &mut e).is_ok();
        while hay {
            let fin = e.szExeFile.iter().position(|&c| c == 0).unwrap_or(e.szExeFile.len());
            let nombre = nombre_proceso(&String::from_utf16_lossy(&e.szExeFile[..fin]));
            lista.push(json!({ "nombre": nombre, "pid": e.th32ProcessID }));
            hay = Process32NextW(snap, &mut e).is_ok();
        }
        let _ = CloseHandle(snap);
        Ok(Value::Array(lista))
    }
}

fn guid_texto(g: &GUID) -> String { guid_a_texto(g.data1, g.data2, g.data3, g.data4) }

fn plan_activo() -> Result<String, String> {
    unsafe {
        let mut p: *mut GUID = std::ptr::null_mut();
        let r = PowerGetActiveScheme(None, &mut p);
        if r != ERROR_SUCCESS || p.is_null() { return Err(format!("no pude leer el plan activo ({})", r.0)); }
        let t = guid_texto(&*p);
        let _ = LocalFree(Some(HLOCAL(p as *mut c_void)));
        Ok(t)
    }
}

fn planes() -> Vec<String> {
    let mut v = Vec::new();
    for i in 0..64u32 {
        let mut g = GUID::zeroed();
        let mut tam = std::mem::size_of::<GUID>() as u32;
        let r = unsafe { PowerEnumerate(None, None, None, ACCESS_SCHEME, i, Some(&mut g as *mut GUID as *mut u8), &mut tam) };
        if r != ERROR_SUCCESS { break; }   // ERROR_NO_MORE_ITEMS u otro: se acabó la lista
        v.push(guid_texto(&g));
    }
    v
}

fn energia(args: &Value) -> Result<Value, String> {
    match args.get("accion").and_then(|a| a.as_str()).unwrap_or("") {
        "obtener" => {
            let activo = plan_activo()?;
            Ok(respuesta_energia(&activo, &planes()))
        }
        "fijar" => {
            let g = validar_guid(args.get("guid").and_then(|a| a.as_str()).ok_or("falta guid")?)?;
            let guid = GUID::from_u128(guid_a_u128(&g)?);
            let r = unsafe { PowerSetActiveScheme(None, Some(&guid)) };
            if r != ERROR_SUCCESS { return Err(format!("no pude fijar el plan ({})", r.0)); }
            Ok(json!({ "ok": true }))
        }
        _ => Err("acción de energía desconocida".into()),
    }
}

// ---------- GPU (NVML, cargada a mano: si no hay driver NVIDIA, null) ----------
#[repr(C)] struct Utilizacion { gpu: u32, memoria: u32 }
type Init = unsafe extern "C" fn() -> i32;
type Apagar = unsafe extern "C" fn() -> i32;
type Handle = unsafe extern "C" fn(u32, *mut *mut c_void) -> i32;
type Nombre = unsafe extern "C" fn(*mut c_void, *mut u8, u32) -> i32;
type Temp = unsafe extern "C" fn(*mut c_void, u32, *mut u32) -> i32;
type Uso = unsafe extern "C" fn(*mut c_void, *mut Utilizacion) -> i32;

fn ancha(s: &str) -> Vec<u16> { s.encode_utf16().chain(std::iter::once(0)).collect() }

unsafe fn simbolo<T: Copy>(m: HMODULE, nombre: &[u8]) -> Option<T> {
    // nombre debe terminar en 0
    let f = GetProcAddress(m, PCSTR(nombre.as_ptr()))?;
    Some(std::mem::transmute_copy::<_, T>(&f))
}

fn gpu() -> Value {
    leer_gpu().unwrap_or(Value::Null)
}

fn leer_gpu() -> Option<Value> {
    unsafe {
        let rutas = ["C:\\Windows\\System32\\nvml.dll", "C:\\Program Files\\NVIDIA Corporation\\NVSMI\\nvml.dll"];
        let mut modulo = None;
        for r in rutas {
            let w = ancha(r);
            if let Ok(m) = LoadLibraryW(PCWSTR(w.as_ptr())) { modulo = Some(m); break; }
        }
        let m = modulo?;
        let r = leer_con(m);
        let _ = FreeLibrary(m);
        r
    }
}

unsafe fn leer_con(m: HMODULE) -> Option<Value> {
    let init: Init = simbolo(m, b"nvmlInit_v2\0")?;
    let apagar: Apagar = simbolo(m, b"nvmlShutdown\0")?;
    let handle: Handle = simbolo(m, b"nvmlDeviceGetHandleByIndex_v2\0")?;
    let nombre: Nombre = simbolo(m, b"nvmlDeviceGetName\0")?;
    let temp: Temp = simbolo(m, b"nvmlDeviceGetTemperature\0")?;
    let uso: Uso = simbolo(m, b"nvmlDeviceGetUtilizationRates\0")?;
    if init() != 0 { return None; }
    let r = (|| {
        let mut h: *mut c_void = std::ptr::null_mut();
        if handle(0, &mut h) != 0 || h.is_null() { return None; }
        let mut buf = [0u8; 96];
        if nombre(h, buf.as_mut_ptr(), buf.len() as u32) != 0 { return None; }
        let mut t = 0u32;
        if temp(h, 0, &mut t) != 0 { return None; }   // 0 = sensor de la GPU
        let mut u = Utilizacion { gpu: 0, memoria: 0 };
        if uso(h, &mut u) != 0 { return None; }
        Some(forma_gpu(&texto_c(&buf), t, u.gpu))
    })();
    apagar();
    r
}
