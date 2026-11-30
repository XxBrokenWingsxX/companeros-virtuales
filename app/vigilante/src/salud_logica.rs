// Lógica pura de "salud" (sin Windows): agrupar procesos, redondear y armar el JSON igualito
// al que imprime salud.ps1. Se prueba en Linux.
use serde_json::{json, Map, Value};

const MB: f64 = 1024.0 * 1024.0;

/// Suma los procesos del mismo nombre (sin distinguir mayúsculas, como Group-Object de PowerShell),
/// quita ".exe" y devuelve los `max` que más memoria usan, en MB redondeados.
pub fn top_apps(procesos: &[(String, u64)], max: usize) -> Vec<(String, u64)> {
    let mut grupos: Vec<(String, String, u64)> = Vec::new(); // (clave minúscula, nombre, bytes)
    for (nombre, bytes) in procesos {
        let limpio = quitar_exe(nombre);
        if limpio.is_empty() { continue; }
        let clave = limpio.to_lowercase();
        match grupos.iter_mut().find(|g| g.0 == clave) {
            Some(g) => g.2 = g.2.saturating_add(*bytes),
            None => grupos.push((clave, limpio, *bytes)),
        }
    }
    let mut v: Vec<(String, u64)> = grupos.into_iter().map(|(_, n, b)| (n, (b as f64 / MB).round() as u64)).collect();
    v.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.to_lowercase().cmp(&b.0.to_lowercase())));
    v.truncate(max);
    v
}

pub fn quitar_exe(n: &str) -> String {
    let n = n.trim();
    if n.len() > 4 && n[n.len() - 4..].eq_ignore_ascii_case(".exe") { n[..n.len() - 4].to_string() } else { n.to_string() }
}

/// Forma de salud.ps1: { tempZona?, apps:[{nombre,mb}], papelera:{bytes,archivos}|null }
pub fn armar_estado(temp_zona: Option<f64>, apps: &[(String, u64)], papelera: Option<(i64, i64)>) -> Value {
    let mut m = Map::new();
    if let Some(t) = temp_zona { m.insert("tempZona".into(), json!((t * 10.0).round() / 10.0)); }
    m.insert("apps".into(), Value::Array(apps.iter().map(|(n, mb)| json!({ "nombre": n, "mb": mb })).collect()));
    m.insert("papelera".into(), match papelera { Some((b, a)) => json!({ "bytes": b.max(0), "archivos": a.max(0) }), None => Value::Null });
    Value::Object(m)
}

/// Kelvin (o décimas de Kelvin) de una zona térmica → °C; fuera de rango (<200 K) = no vale.
#[allow(dead_code)] // para cuando se lea la zona térmica
pub fn kelvin_a_celsius(k: f64) -> Option<f64> {
    if k > 200.0 && k < 500.0 { Some(((k - 273.15) * 10.0).round() / 10.0) } else { None }
}

pub fn resultado_liberar(procesos: u32) -> Value { json!({ "procesos": procesos }) }
pub fn resultado_vaciar() -> Value { json!({ "ok": true }) }

#[cfg(test)]
mod pruebas {
    use super::*;

    fn p(n: &str, mb: u64) -> (String, u64) { (n.to_string(), mb * 1024 * 1024) }

    #[test]
    fn suma_por_nombre_y_ordena() {
        let v = top_apps(&[p("chrome.exe", 300), p("Code.exe", 500), p("CHROME.exe", 400), p("a.exe", 1)], 6);
        assert_eq!(v[0], ("chrome".to_string(), 700));
        assert_eq!(v[1], ("Code".to_string(), 500));
    }

    #[test]
    fn solo_seis() {
        let ps: Vec<_> = (0..10).map(|i| p(&format!("app{i}.exe"), i + 1)).collect();
        let v = top_apps(&ps, 6);
        assert_eq!(v.len(), 6);
        assert_eq!(v[0].1, 10);
    }

    #[test]
    fn forma_igual_a_powershell() {
        let j = armar_estado(None, &[("x".into(), 5)], Some((1024, 3)));
        assert_eq!(j, json!({ "apps": [{ "nombre": "x", "mb": 5 }], "papelera": { "bytes": 1024, "archivos": 3 } }));
        assert!(j.get("tempZona").is_none());
        let j = armar_estado(Some(45.04), &[], None);
        assert_eq!(j["tempZona"], json!(45.0));
        assert!(j["papelera"].is_null());
    }

    #[test]
    fn kelvin() {
        assert_eq!(kelvin_a_celsius(318.15), Some(45.0));
        assert_eq!(kelvin_a_celsius(0.0), None);
    }

    #[test]
    fn resultados() {
        assert_eq!(resultado_liberar(7), json!({ "procesos": 7 }));
        assert_eq!(resultado_vaciar(), json!({ "ok": true }));
        assert_eq!(quitar_exe("a.EXE"), "a");
        assert_eq!(quitar_exe(".exe"), ".exe");
    }
}
