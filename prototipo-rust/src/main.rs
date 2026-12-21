//! Prototipo F0: ¿se puede reemplazar Electron por Rust puro?
//!
//! Prueba tres cosas, nada más:
//!  1. ventana transparente sin borde, siempre arriba (DirectComposition en DX12);
//!  2. click-through: los clics pasan al escritorio salvo sobre un compa;
//!  3. compas GLB (Capi) animados, arrastrables, y medidas de RAM/FPS en un archivo.
//!
//! Sin lógica de la casita, sin menús, sin red. Ver LEEME.md.

mod medidas;
mod sistema;

use bevy::prelude::*;
use bevy::render::RenderPlugin;
use bevy::render::settings::{Backends, RenderCreation, WgpuSettings};
use bevy::window::{CompositeAlphaMode, CursorOptions, PrimaryWindow, WindowLevel, WindowPosition};
use std::time::Duration;

/// Opciones de la línea de comandos (se ven con `--ayuda`).
#[derive(Resource, Clone)]
struct Opciones {
    compas: usize,
    segundos: u64,
    backend: Backends,
    click_through: bool,
    ancho: u32,
    alto: u32,
}

fn leer_opciones() -> Opciones {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.iter().any(|a| a == "--ayuda" || a == "-h") {
        println!(
            "cv-prototipo [--compas N] [--segundos S] [--backend dx12|vulkan|auto]\n\
             \x20            [--presentacion visual|hwnd] [--sin-click-through] [--ventana ANCHOxALTO]\n\
             Salir: Ctrl+Shift+Q (funciona aunque la ventana no tenga foco)."
        );
        std::process::exit(0);
    }
    let valor = |nombre: &str| args.iter().position(|a| a == nombre).and_then(|i| args.get(i + 1)).cloned();
    let (pw, ph) = sistema::tamano_pantalla();
    let (ancho, alto) = valor("--ventana")
        .and_then(|v| v.split_once('x').map(|(a, b)| (a.parse().ok(), b.parse().ok())))
        .and_then(|(a, b)| Some((a?, b?)))
        .unwrap_or((pw, ph));
    // DX12 por defecto en Windows; "visual" = DirectComposition (el arreglo del bug #10929 de Bevy).
    let presentacion = valor("--presentacion").unwrap_or_else(|| "visual".into());
    if presentacion == "visual" {
        // SAFETY: se llama al inicio de main, antes de crear hilos.
        unsafe { std::env::set_var("WGPU_DX12_PRESENTATION_SYSTEM", "Visual") };
    }
    Opciones {
        compas: valor("--compas").and_then(|v| v.parse().ok()).unwrap_or(3).clamp(1, 30),
        segundos: valor("--segundos").and_then(|v| v.parse().ok()).unwrap_or(0),
        backend: match valor("--backend").as_deref() {
            Some("vulkan") => Backends::VULKAN,
            Some("auto") => Backends::all(),
            _ if cfg!(windows) => Backends::DX12,
            _ => Backends::all(),
        },
        click_through: !args.iter().any(|a| a == "--sin-click-through"),
        ancho,
        alto,
    }
}

fn main() {
    sistema::preparar_proceso();
    let op = leer_opciones();
    let mut ventana = Window {
        title: "Compañeros virtuales · prototipo F0".into(),
        transparent: true,
        decorations: false,
        resizable: false,
        window_level: WindowLevel::AlwaysOnTop,
        composite_alpha_mode: CompositeAlphaMode::PreMultiplied,
        position: WindowPosition::At(IVec2::ZERO),
        skip_taskbar: true,
        focused: false,
        ..default()
    };
    ventana.resolution = (op.ancho, op.alto).into();
    // 1 pixel lógico = 1 físico: así el cursor global de Windows coincide con la escena.
    ventana.resolution.set_scale_factor_override(Some(1.0));

    App::new()
        .insert_resource(op.clone())
        .insert_resource(ClearColor(Color::NONE))
        .add_plugins(
            DefaultPlugins
                .set(WindowPlugin { primary_window: Some(ventana), ..default() })
                .set(RenderPlugin {
                    render_creation: RenderCreation::Automatic(Box::new(WgpuSettings {
                        backends: Some(op.backend),
                        ..default()
                    })),
                    ..default()
                }),
        )
        .insert_resource(medidas::Medidas::nueva())
        .add_systems(Startup, montar)
        .add_systems(
            Update,
            (
                animar,
                interactuar,
                medidas::registrar,
                salir,
            ),
        )
        .run();
}

#[derive(Component)]
struct Compa {
    fase: f32,
    /// Posición en pantalla (píxeles, origen arriba-izquierda).
    pos: Vec2,
    arrastrando: bool,
}

const ALTO_CAPI: f32 = 0.91;

fn montar(mut commands: Commands, assets: Res<AssetServer>, op: Res<Opciones>) {
    // Cámara ortográfica 1 unidad de mundo = 1 pixel, mirando de frente.
    commands.spawn((
        Camera3d::default(),
        Projection::from(OrthographicProjection {
            scaling_mode: bevy::camera::ScalingMode::WindowSize,
            ..OrthographicProjection::default_3d()
        }),
        Transform::from_xyz(0.0, 0.0, 1000.0).looking_at(Vec3::ZERO, Vec3::Y),
    ));
    commands.spawn((
        DirectionalLight { illuminance: 9000.0, ..default() },
        Transform::from_xyz(300.0, 600.0, 800.0).looking_at(Vec3::ZERO, Vec3::Y),
    ));
    commands.insert_resource(GlobalAmbientLight { color: Color::WHITE, brightness: 700.0, ..default() });

    let escena: Handle<bevy::world_serialization::WorldAsset> =
        assets.load(GltfAssetLabel::Scene(0).from_asset("capi-nuevo.glb"));
    let n = op.compas as f32;
    for i in 0..op.compas {
        let x = (i as f32 + 1.0) / (n + 1.0) * op.ancho as f32;
        commands.spawn((
            Compa { fase: i as f32 * 0.9, pos: Vec2::new(x, op.alto as f32 - 160.0), arrastrando: false },
            bevy::world_serialization::WorldAssetRoot(escena.clone()),
            Transform::default(),
        ));
    }
}

/// Tamaño de un compa en pantalla (píxeles) y su radio de clic.
const ESCALA: f32 = 170.0 / ALTO_CAPI;
const RADIO_CLIC: f32 = 95.0;

/// El 3D solo dibuja: aquí solo se pone cada compa donde dice su `pos` y se le da un rebote.
fn animar(time: Res<Time>, op: Res<Opciones>, mut q: Query<(&mut Compa, &mut Transform)>) {
    let t = time.elapsed_secs();
    for (c, mut tr) in &mut q {
        let salto = if c.arrastrando { 25.0 } else { ((t * 3.0 + c.fase).sin().max(0.0)) * 14.0 };
        let mundo = Vec3::new(
            c.pos.x - op.ancho as f32 / 2.0,
            -(c.pos.y - op.alto as f32 / 2.0) + salto,
            0.0,
        );
        tr.translation = mundo - Vec3::Y * (ALTO_CAPI * ESCALA / 2.0);
        tr.rotation = Quat::from_rotation_y((t * 1.2 + c.fase).sin() * 0.5);
        tr.scale = Vec3::splat(ESCALA);
    }
}

/// Click-through + arrastrar. Se sondea el cursor global del sistema en cada cuadro porque,
/// con la ventana en modo "clics pasan", Windows ya no le avisa del ratón.
fn interactuar(
    op: Res<Opciones>,
    mut compas: Query<&mut Compa>,
    mut ventanas: Query<&mut CursorOptions, With<PrimaryWindow>>,
) {
    let Some((cursor, izq)) = sistema::cursor_global() else { return };
    let mut sobre_alguno = false;
    let mut arrastrando = false;
    for c in compas.iter() {
        arrastrando |= c.arrastrando;
        sobre_alguno |= c.pos.distance(cursor) < RADIO_CLIC;
    }
    for mut c in &mut compas {
        if c.arrastrando {
            if izq { c.pos = cursor } else { c.arrastrando = false }
        }
    }
    if izq && !arrastrando {
        // Agarra solo el compa más cercano.
        if let Some(mut c) = compas
            .iter_mut()
            .filter(|c| c.pos.distance(cursor) < RADIO_CLIC)
            .min_by(|a, b| a.pos.distance(cursor).total_cmp(&b.pos.distance(cursor)))
        {
            c.arrastrando = true;
        }
    }
    if let Ok(mut opciones) = ventanas.single_mut() {
        let quiere = !op.click_through || sobre_alguno || arrastrando;
        if opciones.hit_test != quiere {
            opciones.hit_test = quiere;
        }
    }
}

fn salir(time: Res<Time>, op: Res<Opciones>, mut fin: MessageWriter<AppExit>) {
    let tiempo_cumplido = op.segundos > 0 && time.elapsed() > Duration::from_secs(op.segundos);
    if tiempo_cumplido || sistema::pidieron_salir() {
        fin.write(AppExit::Success);
    }
}
