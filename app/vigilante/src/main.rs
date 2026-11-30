// Vigilante de Compañeros virtuales (reemplaza a vigia.ps1).
// Imprime una línea JSON por evento, con las mismas formas que el script de PowerShell:
//   {"tipo":"sistema","estado":5,"pantallaCompleta":false,"fg":{"pid":1,"nombre":"x","ruta":"C:\\x.exe"}}
//   {"tipo":"medios","app":"","status":"None","title":"","artist":"","album":"","genres":""}
//   {"tipo":"ventanas","titulos":["(3) WhatsApp"]}
//   {"tipo":"medios","error":"..."}
// Solo lee, no cambia nada. Si una parte falla, las otras siguen. Si el programa que lo lanzó
// desaparece (se cierra la entrada estándar), se apaga solo.
#![cfg_attr(not(test), allow(clippy::needless_return))]

#[cfg(windows)]
mod sistema_win;
#[cfg(windows)]
mod salud_win;
#[cfg(windows)]
mod gaming_win;
#[cfg(windows)]
mod firma_win;
#[cfg(windows)]
mod escritorio_win;

mod ordenes;
mod firma_logica;
mod gaming_logica;
mod salud_logica;

mod json_util;
mod ventanas_logica;

#[cfg(windows)]
fn main() {
    sistema_win::correr();
}

#[cfg(not(windows))]
fn main() {
    // Solo sirve en Windows; fuera de Windows se emite la señal de modo de prueba.
    if std::env::args().any(|a| a == "--prueba-json") {
        println!("{}", json_util::linea_sistema(5, 4242, "ejemplo", "C:\\ejemplo.exe"));
        return;
    }
    eprintln!("vigilante: solo funciona en Windows");
    std::process::exit(1);
}
