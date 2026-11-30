// Lógica pura de "las ventanas como plataformas" (sin llamadas a Windows) para probarla en Linux.
// Los compas pueden pararse en el borde de arriba de una ventana, pero solo en el pedazo que se ve:
// si otra ventana la tapa, ese pedazo no cuenta.
use serde_json::json;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rect { pub x: i32, pub y: i32, pub w: i32, pub h: i32 }

#[derive(Clone, Copy, Debug)]
pub struct Ventana { pub rect: Rect, pub plataforma: bool }

pub const MIN_ANCHO: i32 = 220;
pub const MAX_PLATAFORMAS: usize = 6;

/// `ventanas` va de arriba hacia abajo (como las da Windows). Regresa, por cada ventana que sirve de
/// plataforma, el pedazo más ancho de su borde de arriba que no tapa ninguna ventana de encima.
pub fn bordes_visibles(ventanas: &[Ventana], min_ancho: i32) -> Vec<Rect> {
    let mut out = Vec::new();
    for (i, v) in ventanas.iter().enumerate() {
        if !v.plataforma { continue; }
        let r = v.rect;
        let mut trozos = vec![(r.x, r.x + r.w)];
        for arriba in &ventanas[..i] {
            let a = arriba.rect;
            if a.y <= r.y && a.y + a.h > r.y {
                trozos = trozos.into_iter().flat_map(|(x0, x1)| restar(x0, x1, a.x, a.x + a.w)).collect();
            }
        }
        if let Some((x0, x1)) = trozos.into_iter().max_by_key(|(a, b)| b - a) {
            if x1 - x0 >= min_ancho { out.push(Rect { x: x0, y: r.y, w: x1 - x0, h: r.h }); }
        }
        if out.len() >= MAX_PLATAFORMAS { break; }
    }
    out
}

fn restar(x0: i32, x1: i32, t0: i32, t1: i32) -> Vec<(i32, i32)> {
    if t1 <= x0 || t0 >= x1 { return vec![(x0, x1)]; }
    let mut v = Vec::new();
    if t0 > x0 { v.push((x0, t0)); }
    if t1 < x1 { v.push((t1, x1)); }
    v
}

/// ¿Sirve de plataforma? Ni muy chica, ni maximizada, ni pegada al borde de arriba de la pantalla.
pub fn sirve_de_plataforma(r: Rect, maximizada: bool) -> bool {
    !maximizada && r.w >= 320 && r.h >= 120 && r.y >= 80
}

pub fn linea_posiciones(bordes: &[Rect]) -> String {
    let lista: Vec<_> = bordes.iter().map(|r| json!({ "x": r.x, "y": r.y, "w": r.w, "h": r.h })).collect();
    json!({ "tipo": "posiciones", "lista": lista }).to_string()
}

#[cfg(test)]
mod pruebas {
    use super::*;

    fn v(x: i32, y: i32, w: i32, h: i32, plataforma: bool) -> Ventana { Ventana { rect: Rect { x, y, w, h }, plataforma } }

    #[test]
    fn una_ventana_suelta_da_todo_su_borde() {
        let r = bordes_visibles(&[v(100, 200, 800, 500, true)], MIN_ANCHO);
        assert_eq!(r, vec![Rect { x: 100, y: 200, w: 800, h: 500 }]);
    }

    #[test]
    fn la_de_encima_tapa_su_pedazo() {
        // la de arriba (z) cubre la mitad izquierda del borde de la de abajo
        let r = bordes_visibles(&[v(0, 100, 500, 600, true), v(0, 200, 1000, 400, true)], MIN_ANCHO);
        assert_eq!(r.len(), 2);
        assert_eq!(r[1], Rect { x: 500, y: 200, w: 500, h: 400 });
    }

    #[test]
    fn una_ventana_que_empieza_mas_abajo_no_tapa_el_borde() {
        let r = bordes_visibles(&[v(0, 300, 1000, 300, true), v(0, 200, 1000, 400, true)], MIN_ANCHO);
        assert_eq!(r[1].w, 1000);
    }

    #[test]
    fn el_pedazo_chico_no_cuenta() {
        let r = bordes_visibles(&[v(0, 100, 900, 600, true), v(0, 200, 1000, 400, true)], MIN_ANCHO);
        assert_eq!(r.len(), 1);   // solo quedan 100 px destapados
    }

    #[test]
    fn las_que_no_son_plataforma_solo_tapan() {
        let r = bordes_visibles(&[v(0, 0, 1920, 1080, false), v(100, 300, 800, 400, true)], MIN_ANCHO);
        assert!(r.is_empty());
    }

    #[test]
    fn criterios_de_plataforma() {
        assert!(sirve_de_plataforma(Rect { x: 0, y: 150, w: 800, h: 500 }, false));
        assert!(!sirve_de_plataforma(Rect { x: 0, y: 150, w: 800, h: 500 }, true));
        assert!(!sirve_de_plataforma(Rect { x: 0, y: 10, w: 800, h: 500 }, false));
        assert!(!sirve_de_plataforma(Rect { x: 0, y: 150, w: 200, h: 500 }, false));
    }

    #[test]
    fn la_linea_tiene_la_forma_que_lee_la_app() {
        let l: serde_json::Value = serde_json::from_str(&linea_posiciones(&[Rect { x: 1, y: 2, w: 3, h: 4 }])).unwrap();
        assert_eq!(l["tipo"], "posiciones");
        assert_eq!(l["lista"][0]["w"], 3);
    }
}
