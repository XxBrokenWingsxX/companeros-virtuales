// Pedidos de la app al servicio nativo. Cada línea que llega por la entrada estándar es
//   {"id":7,"pide":"salud.estado","args":{...}}
// y se contesta con una sola línea (el mismo id):
//   {"id":7,"ok":true,"datos":{...}}   o   {"id":7,"ok":false,"error":"..."}
// Las líneas sin "id" o sin "pide" se ignoran. Un pedido nunca tumba al servicio.
use serde_json::{json, Value};

use std::sync::atomic::{AtomicU64, Ordering};

pub const PROTOCOLO: u32 = 1;

/// Cada cuántos ms se miran las posiciones de las ventanas (0 = pausado). La app lo cambia con "posiciones.ritmo".
pub static RITMO_POSICIONES_MS: AtomicU64 = AtomicU64::new(300);

fn ritmo_valido(ms: u64) -> u64 { if ms == 0 { 0 } else { ms.clamp(100, 5000) } }

pub fn atender(pide: &str, args: &Value) -> Result<Value, String> {
    match pide {
        "ping" => Ok(json!({ "pong": true, "version": env!("CARGO_PKG_VERSION"), "protocolo": PROTOCOLO })),
        "posiciones.ritmo" => {
            let ms = args.get("ms").and_then(Value::as_u64).ok_or("falta ms")?;
            RITMO_POSICIONES_MS.store(ritmo_valido(ms), Ordering::Relaxed);
            Ok(json!({ "ms": RITMO_POSICIONES_MS.load(Ordering::Relaxed) }))
        }
        #[cfg(windows)]
        p if p.starts_with("salud.") => crate::salud_win::atender(p, args),
        #[cfg(windows)]
        p if p.starts_with("gaming.") => crate::gaming_win::atender(p, args),
        #[cfg(windows)]
        p if p.starts_with("firma.") => crate::firma_win::atender(p, args),
        #[cfg(windows)]
        p if p.starts_with("escritorio.") => crate::escritorio_win::atender(p, args),
        _ => { let _ = args; Err(format!("orden desconocida: {pide}")) }
    }
}

/// Convierte una línea de entrada en la línea de respuesta (o None si no era un pedido).
pub fn procesar_linea(linea: &str) -> Option<String> {
    let v: Value = serde_json::from_str(linea.trim().trim_start_matches('\u{feff}')).ok()?;
    let id = v.get("id")?.clone();
    let pide = v.get("pide")?.as_str()?.to_string();
    let args = v.get("args").cloned().unwrap_or(Value::Null);
    let r = std::panic::catch_unwind(|| atender(&pide, &args)).unwrap_or_else(|_| Err("el pedido falló por dentro".into()));
    Some(match r {
        Ok(d) => json!({ "id": id, "ok": true, "datos": d }),
        Err(e) => json!({ "id": id, "ok": false, "error": e }),
    }.to_string())
}

#[cfg(test)]
mod pruebas {
    use super::*;

    fn resp(l: &str) -> Value { serde_json::from_str(&procesar_linea(l).unwrap()).unwrap() }

    #[test]
    fn ping_contesta_con_el_mismo_id() {
        let r = resp(r#"{"id":7,"pide":"ping"}"#);
        assert_eq!(r["id"], 7); assert_eq!(r["ok"], true); assert_eq!(r["datos"]["pong"], true);
        assert_eq!(r["datos"]["protocolo"], PROTOCOLO);
    }

    #[test]
    fn ritmo_de_posiciones_se_acota_y_0_pausa() {
        assert_eq!(resp(r#"{"id":1,"pide":"posiciones.ritmo","args":{"ms":0}}"#)["datos"]["ms"], 0);
        assert_eq!(resp(r#"{"id":1,"pide":"posiciones.ritmo","args":{"ms":5}}"#)["datos"]["ms"], 100);
        assert_eq!(resp(r#"{"id":1,"pide":"posiciones.ritmo","args":{"ms":999999}}"#)["datos"]["ms"], 5000);
        assert_eq!(resp(r#"{"id":1,"pide":"posiciones.ritmo"}"#)["ok"], false);
        RITMO_POSICIONES_MS.store(300, Ordering::Relaxed);
    }

    #[test]
    fn id_de_texto_tambien_vuelve_igual() {
        assert_eq!(resp(r#"{"id":"abc","pide":"ping"}"#)["id"], "abc");
    }

    #[test]
    fn orden_desconocida_es_error_no_caida() {
        let r = resp(r#"{"id":1,"pide":"no.existe"}"#);
        assert_eq!(r["ok"], false); assert!(r["error"].as_str().unwrap().contains("desconocida"));
    }

    #[test]
    fn lo_que_no_es_pedido_se_ignora() {
        for l in ["", "basura", "[]", r#"{"id":1}"#, r#"{"pide":"ping"}"#, r#"{"id":1,"pide":5}"#] {
            assert!(procesar_linea(l).is_none(), "{l}");
        }
    }

    #[test]
    fn acepta_bom_y_espacios() {
        assert_eq!(resp("\u{feff}  {\"id\":2,\"pide\":\"ping\"}  \r\n")["ok"], true);
    }
}
