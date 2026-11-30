// Parte sin Windows de la revisión de firma: traducir lo que contesta WinVerifyTrust a los mismos
// nombres que usa PowerShell (Get-AuthenticodeSignature), para que src/firma.js no cambie.

/// HRESULT de WinVerifyTrust → estado (mismos nombres que PowerShell).
pub fn estado_desde_hresult(h: i32) -> &'static str {
    match h as u32 {
        0 => "Valid",
        0x800B0100 => "NotSigned",                       // TRUST_E_NOSIGNATURE
        0x80096010 => "HashMismatch",                    // TRUST_E_BAD_DIGEST (el archivo cambió después de firmarlo)
        0x800B0109 | 0x800B010A | 0x800B0101 | 0x800B0111 => "NotTrusted", // raíz no confiable, cadena rota, vencido, prohibido
        0x800B0003 | 0x800B0004 => "NotSigned",          // el archivo no tiene firma que se pueda leer / sin proveedor
        _ => "UnknownError",
    }
}

pub fn hex_mayus(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02X}")).collect()
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn estados_como_en_powershell() {
        assert_eq!(estado_desde_hresult(0), "Valid");
        assert_eq!(estado_desde_hresult(0x800B0100u32 as i32), "NotSigned");
        assert_eq!(estado_desde_hresult(0x80096010u32 as i32), "HashMismatch");
        assert_eq!(estado_desde_hresult(0x800B0109u32 as i32), "NotTrusted");
        assert_eq!(estado_desde_hresult(0x80004005u32 as i32), "UnknownError");
    }

    #[test]
    fn huella_en_mayusculas_sin_separadores() {
        assert_eq!(hex_mayus(&[0xF6, 0x98, 0x03, 0x0A]), "F698030A");
        assert_eq!(hex_mayus(&[]), "");
    }
}
