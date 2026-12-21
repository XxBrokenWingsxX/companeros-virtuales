//! Medidas para decidir go/no-go: una línea cada 5 s en `cv-prototipo-medidas.txt`
//! (junto al .exe, o en la carpeta actual). Pasa si: RAM privada <= 250 MB con 9 compas.

use bevy::prelude::*;
use bevy::render::renderer::RenderAdapterInfo;
use std::io::Write;

#[derive(Resource)]
pub struct Medidas {
    ultimo: f32,
    cuadros: u32,
    peor_ms: f32,
    archivo: Option<std::fs::File>,
    cabecera: bool,
}

impl Medidas {
    pub fn nueva() -> Self {
        let archivo = std::fs::OpenOptions::new().create(true).append(true).open("cv-prototipo-medidas.txt").ok();
        Self { ultimo: 0.0, cuadros: 0, peor_ms: 0.0, archivo, cabecera: false }
    }
}

pub fn registrar(
    time: Res<Time>,
    mut m: ResMut<Medidas>,
    adaptador: Option<Res<RenderAdapterInfo>>,
    op: Res<crate::Opciones>,
) {
    m.cuadros += 1;
    m.peor_ms = m.peor_ms.max(time.delta_secs() * 1000.0);
    let t = time.elapsed_secs();
    if t - m.ultimo < 5.0 {
        return;
    }
    let fps = m.cuadros as f32 / (t - m.ultimo);
    let (trabajo, privada) = crate::sistema::memoria().unwrap_or((0, 0));
    let mb = |b: u64| b as f64 / 1_048_576.0;
    let gpu = adaptador.map(|a| format!("{} [{:?}]", a.name, a.backend)).unwrap_or_else(|| "?".into());
    let linea = format!(
        "t={:>5.0}s compas={} fps={:>5.1} peor_cuadro={:>5.1}ms RAM_trabajo={:>6.1}MB RAM_privada={:>6.1}MB ventana={}x{} click_through={} gpu={}",
        t, op.compas, fps, m.peor_ms, mb(trabajo), mb(privada), op.ancho, op.alto, op.click_through, gpu
    );
    println!("{linea}");
    let cabecera = !m.cabecera;
    if let Some(f) = m.archivo.as_mut() {
        if cabecera {
            let _ = writeln!(f, "--- nueva corrida ---");
        }
        let _ = writeln!(f, "{linea}");
    }
    m.cabecera = true;
    m.ultimo = t;
    m.cuadros = 0;
    m.peor_ms = 0.0;
}
