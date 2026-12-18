use ico::{IconDir, IconDirEntry, IconImage, ResourceType};
use std::{env, fs::File, io, path::PathBuf};

// The first letter of the game's wordmark, including its 15 degree slant.
fn logo(x: f32, y: f32) -> bool {
    let y = (y - 0.235) * 200.0;
    let x = (x - 0.5) * 200.0 + 76.0 + (y - 106.0) * 0.268;
    (0.0..=106.0).contains(&y)
        && x >= 61.0 - 62.0 * y / 106.0
        && x <= 95.0 + 56.0 * y / 106.0
        && (x >= 76.0 + (y - 33.0) * 37.0 / 73.0
            || x <= 76.0 - (y - 33.0) * 24.0 / 43.0
            || (y >= 76.0 && x <= 88.0 + (y - 76.0) * 0.5))
}

fn icon(size: u32) -> IconImage {
    let mut pixels = Vec::new();
    for row in 0..size {
        for col in 0..size {
            let mut rgba = [0u32; 4];
            for i in 0..16 {
                let x = (col as f32 + ((i % 4) as f32 + 0.5) / 4.) / size as f32;
                let y = (row as f32 + ((i / 4) as f32 + 0.5) / 4.) / size as f32;
                let dx = (x - 0.5).abs() - 0.30;
                let dy = (y - 0.5).abs() - 0.30;
                if dx.max(0.).hypot(dy.max(0.)) > 0.19 {
                    continue;
                }
                let rgb = if logo(x, y) {
                    [255, 255, 255]
                } else {
                    [
                        255 - (52. * y * y) as u32,
                        18 + (57. * (1. - y).powi(2)) as u32,
                        62,
                    ]
                };
                for c in 0..3 {
                    rgba[c] += rgb[c];
                }
                rgba[3] += 1;
            }
            let count = rgba[3].max(1);
            pixels.extend(rgba[..3].iter().map(|v| (v / count) as u8));
            pixels.push(((rgba[3] * 255 + 8) / 16) as u8);
        }
    }
    IconImage::from_rgba_data(size, size, pixels)
}

fn main() -> io::Result<()> {
    println!("cargo:rerun-if-changed=desktop/build.rs");
    println!("cargo:rerun-if-env-changed=ASTRA_GAME_HTML");
    let game = env::var("ASTRA_GAME_HTML").unwrap_or_else(|_| "../index.html".into());
    println!("cargo:rustc-env=ASTRA_GAME_HTML={game}");
    let path = PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("astra.ico");
    let mut icons = IconDir::new(ResourceType::Icon);
    for size in [16, 20, 24, 32, 48, 64, 128, 256] {
        icons.add_entry(IconDirEntry::encode(&icon(size))?);
    }
    icons.write(File::create(&path)?)?;
    tauri_winres::WindowsResource::new()
        .set("ProductName", "ASTRA")
        .set("FileDescription", "ASTRA — Endless Highway")
        .set("OriginalFilename", "ASTRA.exe")
        .set_icon_with_id(path.to_str().unwrap(), "1")
        .compile()
}
