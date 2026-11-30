// Arma las líneas JSON con las mismas claves y orden que el script de PowerShell.
use serde_json::{json, Map, Value};

pub fn pantalla_completa(estado: i32) -> bool {
    matches!(estado, 2 | 3 | 4 | 7)
}

pub fn linea_sistema(estado: i32, pid: u32, nombre: &str, ruta: &str) -> String {
    let mut m = Map::new();
    m.insert("tipo".into(), json!("sistema"));
    m.insert("estado".into(), json!(estado));
    m.insert("pantallaCompleta".into(), json!(pantalla_completa(estado)));
    m.insert("fg".into(), json!({ "pid": pid, "nombre": nombre, "ruta": ruta }));
    Value::Object(m).to_string()
}

pub fn linea_medios(app: &str, status: &str, title: &str, artist: &str, album: &str, genres: &str) -> String {
    json!({ "tipo": "medios", "app": app, "status": status, "title": title, "artist": artist, "album": album, "genres": genres }).to_string()
}

pub fn linea_ventanas(titulos: &[String]) -> String {
    json!({ "tipo": "ventanas", "titulos": titulos }).to_string()
}

pub fn linea_error(tipo: &str, error: &str) -> String {
    json!({ "tipo": tipo, "error": error }).to_string()
}

/// ¿El título es de una app de mensajes que nos interesa? (sin distinguir mayúsculas)
pub fn es_app_de_mensajes(titulo: &str) -> bool {
    let t = titulo.to_lowercase();
    ["whatsapp", "discord", "telegram", "messenger"].iter().any(|a| t.contains(a))
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn pantalla_completa_como_en_el_script() {
        for e in [2, 3, 4, 7] { assert!(pantalla_completa(e), "{e}"); }
        for e in [1, 5, 6, 0] { assert!(!pantalla_completa(e), "{e}"); }
    }

    #[test]
    fn linea_de_sistema_tiene_las_claves_que_lee_la_app() {
        let v: Value = serde_json::from_str(&linea_sistema(3, 99, "juego", "C:\\Juegos\\juego.exe")).unwrap();
        assert_eq!(v["tipo"], "sistema");
        assert_eq!(v["estado"], 3);
        assert_eq!(v["pantallaCompleta"], true);
        assert_eq!(v["fg"]["pid"], 99);
        assert_eq!(v["fg"]["nombre"], "juego");
        assert_eq!(v["fg"]["ruta"], "C:\\Juegos\\juego.exe");
    }

    #[test]
    fn linea_de_medios_y_acentos() {
        let v: Value = serde_json::from_str(&linea_medios("Spotify.exe", "Playing", "Canción ñandú", "Artista \"X\"", "", "pop, rock")).unwrap();
        assert_eq!(v["status"], "Playing");
        assert_eq!(v["title"], "Canción ñandú");
        assert_eq!(v["artist"], "Artista \"X\"");
        assert_eq!(v["genres"], "pop, rock");
    }

    #[test]
    fn ventanas_y_errores() {
        let v: Value = serde_json::from_str(&linea_ventanas(&["(3) WhatsApp".to_string()])).unwrap();
        assert_eq!(v["titulos"][0], "(3) WhatsApp");
        let e: Value = serde_json::from_str(&linea_error("medios", "sin sesiones")).unwrap();
        assert_eq!(e["error"], "sin sesiones");
    }

    #[test]
    fn apps_de_mensajes() {
        assert!(es_app_de_mensajes("(2) WhatsApp"));
        assert!(es_app_de_mensajes("discord - amigos"));
        assert!(!es_app_de_mensajes("Documento - Word"));
    }
}
