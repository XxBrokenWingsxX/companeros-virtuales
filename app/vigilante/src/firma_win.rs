// Revisión de la firma de un .exe con las mismas API de Windows que usa PowerShell
// (WinVerifyTrust), sin abrir PowerShell. Pide: {"pide":"firma.leer","args":{"archivo":"C:\\...\\x.exe"}}
// y contesta {"estado":"UnknownError","huella":"F698..."}. La huella es la del certificado que firmó
// (SHA-1, mayúsculas) o "" si no hay firma. No instala ni cambia nada; solo lee.
use crate::firma_logica::{estado_desde_hresult, hex_mayus};
use serde_json::{json, Value};
use std::ffi::c_void;
use std::path::Path;
use windows::core::{GUID, PCWSTR};
use windows::Win32::Foundation::HWND;
use windows::Win32::Security::Cryptography::{CertGetCertificateContextProperty, CERT_HASH_PROP_ID};
use windows::Win32::Security::WinTrust::{
    WTHelperGetProvCertFromChain, WTHelperGetProvSignerFromChain, WTHelperProvDataFromStateData, WinVerifyTrust,
    WINTRUST_DATA, WINTRUST_DATA_0, WINTRUST_FILE_INFO, WTD_CHOICE_FILE, WTD_REVOKE_NONE, WTD_STATEACTION_CLOSE,
    WTD_STATEACTION_VERIFY, WTD_UI_NONE,
};

// WINTRUST_ACTION_GENERIC_VERIFY_V2
const ACCION: GUID = GUID::from_u128(0x00AAC56B_CD44_11d0_8CC2_00C04FC295EE);

pub fn atender(pide: &str, args: &Value) -> Result<Value, String> {
    match pide {
        "firma.leer" => {
            let archivo = args.get("archivo").and_then(|a| a.as_str()).ok_or("falta el archivo")?;
            leer(archivo)
        }
        _ => Err(format!("orden desconocida: {pide}")),
    }
}

fn leer(archivo: &str) -> Result<Value, String> {
    let ruta = Path::new(archivo);
    if !ruta.is_absolute() { return Err("la ruta debe ser completa".into()); }
    if !ruta.is_file() { return Err("el archivo no existe".into()); }
    let ancha: Vec<u16> = archivo.encode_utf16().chain(std::iter::once(0)).collect();

    let mut info = WINTRUST_FILE_INFO {
        cbStruct: std::mem::size_of::<WINTRUST_FILE_INFO>() as u32,
        pcwszFilePath: PCWSTR(ancha.as_ptr()),
        ..Default::default()
    };
    let mut datos = WINTRUST_DATA {
        cbStruct: std::mem::size_of::<WINTRUST_DATA>() as u32,
        dwUIChoice: WTD_UI_NONE,
        fdwRevocationChecks: WTD_REVOKE_NONE,   // sin internet: nuestro certificado es casero
        dwUnionChoice: WTD_CHOICE_FILE,
        Anonymous: WINTRUST_DATA_0 { pFile: &mut info },
        dwStateAction: WTD_STATEACTION_VERIFY,
        ..Default::default()
    };
    let accion = ACCION;
    let ventana = HWND(-1isize as *mut c_void);   // INVALID_HANDLE_VALUE = sin ventana
    unsafe {
        let h = WinVerifyTrust(ventana, &accion as *const GUID as *mut GUID, &mut datos as *mut WINTRUST_DATA as *mut c_void);
        let huella = huella_del_firmante(datos.hWVTStateData);
        datos.dwStateAction = WTD_STATEACTION_CLOSE;
        let _ = WinVerifyTrust(ventana, &accion as *const GUID as *mut GUID, &mut datos as *mut WINTRUST_DATA as *mut c_void);
        Ok(json!({ "estado": estado_desde_hresult(h), "huella": huella }))
    }
}

unsafe fn huella_del_firmante(estado: windows::Win32::Foundation::HANDLE) -> String {
    let prov = WTHelperProvDataFromStateData(estado);
    if prov.is_null() { return String::new(); }
    let firmante = WTHelperGetProvSignerFromChain(prov, 0, false, 0);
    if firmante.is_null() { return String::new(); }
    let c = WTHelperGetProvCertFromChain(firmante, 0);
    if c.is_null() || (*c).pCert.is_null() { return String::new(); }
    let mut largo = 0u32;
    let _ = CertGetCertificateContextProperty((*c).pCert, CERT_HASH_PROP_ID, None, &mut largo);
    if largo == 0 || largo > 64 { return String::new(); }
    let mut buf = vec![0u8; largo as usize];
    if CertGetCertificateContextProperty((*c).pCert, CERT_HASH_PROP_ID, Some(buf.as_mut_ptr() as *mut c_void), &mut largo).is_err() { return String::new(); }
    hex_mayus(&buf[..largo as usize])
}
