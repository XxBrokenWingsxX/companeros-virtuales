// Lógica pura del módulo gaming (sin llamadas a Windows) para poder probarla en Linux.
use serde_json::{json, Value};

pub const ALTO_RENDIMIENTO: &str = "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c";

/// Valida un GUID con formato 8-4-4-4-12 (solo hex). Lo regresa en minúsculas.
pub fn validar_guid(s: &str) -> Result<String, String> {
    let t = s.trim().trim_start_matches('{').trim_end_matches('}');
    let partes: Vec<&str> = t.split('-').collect();
    let largos = [8usize, 4, 4, 4, 12];
    let bien = partes.len() == 5
        && partes.iter().zip(largos.iter()).all(|(p, l)| p.len() == *l && p.chars().all(|c| c.is_ascii_hexdigit()));
    if !bien { return Err("guid inválido".into()); }
    Ok(t.to_ascii_lowercase())
}

/// Convierte un GUID válido a su número de 128 bits (para armar el GUID de Windows).
pub fn guid_a_u128(s: &str) -> Result<u128, String> {
    let g = validar_guid(s)?;
    u128::from_str_radix(&g.replace('-', ""), 16).map_err(|_| "guid inválido".to_string())
}

/// Texto "xxxxxxxx-xxxx-..." desde las partes de un GUID de Windows.
pub fn guid_a_texto(d1: u32, d2: u16, d3: u16, d4: [u8; 8]) -> String {
    format!("{:08x}-{:04x}-{:04x}-{:02x}{:02x}-{:02x}{:02x}{:02x}{:02x}{:02x}{:02x}",
        d1, d2, d3, d4[0], d4[1], d4[2], d4[3], d4[4], d4[5], d4[6], d4[7])
}

pub fn es_alto_rendimiento(guid: &str) -> bool { guid.eq_ignore_ascii_case(ALTO_RENDIMIENTO) }

/// Respuesta de gaming.energia/obtener.
pub fn respuesta_energia(activo: &str, todos: &[String]) -> Value {
    json!({ "activo": activo.to_ascii_lowercase(), "hay_alto_rendimiento": todos.iter().any(|g| es_alto_rendimiento(g)) })
}

/// Nombre del proceso sin ".exe" (igual que procesos() de gaming.js).
pub fn nombre_proceso(crudo: &str) -> String {
    let n = crudo.trim_end_matches('\0');
    if n.len() >= 4 && n[n.len() - 4..].eq_ignore_ascii_case(".exe") { n[..n.len() - 4].to_string() } else { n.to_string() }
}

/// Convierte un buffer C (bytes terminados en 0) a texto.
pub fn texto_c(b: &[u8]) -> String {
    let fin = b.iter().position(|&x| x == 0).unwrap_or(b.len());
    String::from_utf8_lossy(&b[..fin]).trim().to_string()
}

/// Forma de gaming.gpu: {nombre, temp, uso}.
pub fn forma_gpu(nombre: &str, temp: u32, uso: u32) -> Value { json!({ "nombre": nombre, "temp": temp, "uso": uso }) }

#[cfg(test)]
mod pruebas {
    use super::*;
    #[test] fn guid_bueno_y_malo() {
        assert_eq!(validar_guid("8C5E7FDA-E8BF-4A96-9A85-A6E23A8C635C").unwrap(), ALTO_RENDIMIENTO);
        assert_eq!(validar_guid("{8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c}").unwrap(), ALTO_RENDIMIENTO);
        assert!(validar_guid("8c5e7fda-e8bf-4a96-9a85").is_err());
        assert!(validar_guid("8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c & calc").is_err());
        assert!(validar_guid("zzzzzzzz-e8bf-4a96-9a85-a6e23a8c635c").is_err());
        assert!(validar_guid("").is_err());
    }
    #[test] fn guid_numero_y_texto() {
        let n = guid_a_u128(ALTO_RENDIMIENTO).unwrap();
        assert_eq!(n, 0x8c5e7fda_e8bf_4a96_9a85_a6e23a8c635c);
        assert_eq!(guid_a_texto(0x8c5e7fda, 0xe8bf, 0x4a96, [0x9a,0x85,0xa6,0xe2,0x3a,0x8c,0x63,0x5c]), ALTO_RENDIMIENTO);
    }
    #[test] fn energia() {
        let v = respuesta_energia("381B4222-F694-41F0-9685-FF5BB260DF2E", &["381b4222-f694-41f0-9685-ff5bb260df2e".into(), ALTO_RENDIMIENTO.to_uppercase()]);
        assert_eq!(v["hay_alto_rendimiento"], true);
        assert_eq!(v["activo"], "381b4222-f694-41f0-9685-ff5bb260df2e");
        assert_eq!(respuesta_energia("a", &["b".into()])["hay_alto_rendimiento"], false);
    }
    #[test] fn nombres() {
        assert_eq!(nombre_proceso("Chrome.EXE"), "Chrome");
        assert_eq!(nombre_proceso("System"), "System");
        assert_eq!(nombre_proceso("a.exe\0\0"), "a");
        assert_eq!(nombre_proceso(".exe"), "");
    }
    #[test] fn texto_y_gpu() {
        assert_eq!(texto_c(b"NVIDIA GeForce GTX 1050 Ti\0\0\0"), "NVIDIA GeForce GTX 1050 Ti");
        assert_eq!(forma_gpu("x", 50, 7)["uso"], 7);
    }
}
