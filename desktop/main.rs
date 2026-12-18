#![windows_subsystem = "windows"]

use std::{
    borrow::Cow,
    env,
    error::Error,
    fs,
    path::PathBuf,
    sync::atomic::{AtomicBool, Ordering},
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tao::{
    dpi::{LogicalSize, PhysicalSize},
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy},
    platform::windows::{IconExtWindows, WindowBuilderExtWindows},
    window::{Fullscreen, Icon, Theme, WindowBuilder},
};
use windows::{
    Media::Control::{
        GlobalSystemMediaTransportControlsSessionManager as Sessions,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
    },
    Win32::System::WinRT::{RO_INIT_MULTITHREADED, RoInitialize},
};
use windows_sys::Win32::UI::WindowsAndMessaging::{MB_ICONERROR, MB_OK, MessageBoxW};
use wry::{
    NewWindowResponse, WebContext, WebViewBuilder, WebViewBuilderExtWindows,
    http::{Response, header},
};

const GAME: &[u8] = include_bytes!(env!("ASTRA_GAME_HTML"));
const HOME: &str = "astra://localhost/";
// Wry maps our in-process protocol onto this origin on WebView2.
const ORIGIN: &str = "https://astra.localhost/";

#[derive(Debug, PartialEq)]
enum Command {
    ToggleFullscreen,
    Exit,
    Listen(bool),
    NowPlaying(String),
}

fn command(message: &str) -> Option<Command> {
    match message {
        "fullscreen" => Some(Command::ToggleFullscreen),
        "quit" => Some(Command::Exit),
        "media:on" => Some(Command::Listen(true)),
        "media:off" => Some(Command::Listen(false)),
        _ => None,
    }
}

// Windows only reads the playing song while the Lyrics setting is on.
static LISTEN: AtomicBool = AtomicBool::new(false);

fn json(text: &str) -> String {
    let mut out = String::from('"');
    for c in text.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            c if (c as u32) < 0x20 || c == '\u{2028}' || c == '\u{2029}' => {
                out.push_str(&format!("\\u{:04x}", c as u32))
            }
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

// Spotify if it is open, otherwise whatever player Windows calls current.
fn now_playing(manager: &Sessions) -> windows::core::Result<String> {
    let sessions = manager.GetSessions()?;
    let mut session = manager.GetCurrentSession().ok();
    for i in 0..sessions.Size()? {
        let s = sessions.GetAt(i)?;
        if s.SourceAppUserModelId()?.to_string().to_lowercase().contains("spotify") {
            session = Some(s);
            break;
        }
    }
    let Some(session) = session else {
        return Ok("null".into());
    };
    let song = session.TryGetMediaPropertiesAsync()?.join()?;
    let time = session.GetTimelineProperties()?;
    let playing = session.GetPlaybackInfo()?.PlaybackStatus()? == Status::Playing;
    let start = time.StartTime()?.Duration;
    let mut position = (time.Position()?.Duration - start) as f64 / 1e7;
    let updated = time.LastUpdatedTime()?.UniversalTime;
    if playing && updated > 0 {
        // Players only report the position when it jumps; add the time since then.
        let since_1601 = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos() as i64 / 100
            + 116_444_736_000_000_000;
        position += (since_1601 - updated).max(0) as f64 / 1e7;
    }
    Ok(format!(
        "{{\"title\":{},\"artist\":{},\"playing\":{},\"position\":{:.3},\"duration\":{:.3}}}",
        json(&song.Title()?.to_string()),
        json(&song.Artist()?.to_string()),
        playing,
        position.max(0.),
        (time.EndTime()?.Duration - start) as f64 / 1e7
    ))
}

fn watch_media(proxy: EventLoopProxy<Command>) {
    thread::spawn(move || {
        let _ = unsafe { RoInitialize(RO_INIT_MULTITHREADED) };
        let mut manager = None;
        loop {
            thread::sleep(Duration::from_millis(700));
            if !LISTEN.load(Ordering::Relaxed) {
                continue;
            }
            if manager.is_none() {
                manager = Sessions::RequestAsync().and_then(|op| op.join()).ok();
            }
            let song = manager
                .as_ref()
                .and_then(|m| now_playing(m).ok())
                .unwrap_or_else(|| "null".into());
            if proxy.send_event(Command::NowPlaying(song)).is_err() {
                return;
            }
        }
    });
}

fn asset(path: &str) -> Response<Cow<'static, [u8]>> {
    if path != "/" {
        return Response::builder()
            .status(404)
            .body(Cow::Borrowed(&[][..]))
            .unwrap();
    }
    Response::builder()
        .header(header::CONTENT_TYPE, "text/html; charset=utf-8")
        .header(header::CACHE_CONTROL, "no-store")
        .header(
            header::CONTENT_SECURITY_POLICY,
            "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src https://lrclib.net; base-uri 'none'; frame-ancestors 'none'",
        )
        .body(Cow::Borrowed(GAME))
        .unwrap()
}

fn run() -> Result<(), Box<dyn Error>> {
    let profile = PathBuf::from(env::var_os("LOCALAPPDATA").ok_or("Missing LOCALAPPDATA")?)
        .join("ASTRA")
        .join("WebView2");
    fs::create_dir_all(&profile)?;
    let mut context = WebContext::new(Some(profile));
    let event_loop = EventLoopBuilder::<Command>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    watch_media(event_loop.create_proxy());
    let window = WindowBuilder::new()
        .with_title("ASTRA")
        .with_theme(Some(Theme::Dark))
        .with_window_icon(Icon::from_resource(1, Some(PhysicalSize::new(32, 32))).ok())
        .with_taskbar_icon(Icon::from_resource(1, Some(PhysicalSize::new(64, 64))).ok())
        .with_inner_size(LogicalSize::new(1280., 720.))
        .with_min_inner_size(LogicalSize::new(800., 450.))
        .with_maximized(true)
        .with_background_color((17, 14, 27, 255))
        .build(&event_loop)?;

    let view = WebViewBuilder::new_with_web_context(&mut context)
        .with_background_color((17, 14, 27, 255))
        .with_https_scheme(true)
        .with_custom_protocol("astra".into(), |_, request| asset(request.uri().path()))
        .with_navigation_handler(|url| url == HOME || url == ORIGIN)
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        .with_default_context_menus(false)
        .with_devtools(false)
        .with_browser_accelerator_keys(false)
        .with_hotkeys_zoom(false)
        .with_initialization_script("window.astraDesktop = true;")
        .with_ipc_handler(move |request| {
            if let Some(action) = command(request.body()) {
                let _ = proxy.send_event(action);
            }
        })
        .with_url(HOME)
        .build(&window)?;
    view.focus()?;

    event_loop.run(move |event, _, flow| {
        *flow = ControlFlow::Wait;
        match event {
            Event::UserEvent(Command::ToggleFullscreen) => {
                let enabled = window.fullscreen().is_none();
                window.set_fullscreen(enabled.then_some(Fullscreen::Borderless(None)));
                let _ = view.evaluate_script(&format!(
                    "document.getElementById('fullscreen').checked = {enabled};"
                ));
                let _ = view.focus();
            }
            Event::UserEvent(Command::Listen(on)) => LISTEN.store(on, Ordering::Relaxed),
            Event::UserEvent(Command::NowPlaying(song)) => {
                let _ = view.evaluate_script(&format!(
                    "window.astraNowPlaying && window.astraNowPlaying({song});"
                ));
            }
            Event::UserEvent(Command::Exit)
            | Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => *flow = ControlFlow::Exit,
            _ => {}
        }
    });
}

fn main() {
    if let Err(error) = run() {
        let text: Vec<_> = format!(
            "ASTRA could not start.\n\n{error}\n\nCheck that Microsoft Edge WebView2 Runtime is installed."
        ).encode_utf16().chain(Some(0)).collect();
        // Both strings are terminated UTF-16 and remain alive until the dialog closes.
        unsafe {
            MessageBoxW(
                std::ptr::null_mut(),
                text.as_ptr(),
                windows_sys::w!("ASTRA"),
                MB_ICONERROR | MB_OK,
            );
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_embedded_game_is_served() {
        let response = asset("/");
        assert_eq!(response.status(), 200);
        assert!(response.body().starts_with(b"<!doctype html>"));
        for path in ["/favicon.ico", "/Cargo.toml", "/../index.html"] {
            assert_eq!(asset(path).status(), 404);
        }
    }

    #[test]
    fn desktop_commands() {
        assert_eq!(command("fullscreen"), Some(Command::ToggleFullscreen));
        assert_eq!(command("quit"), Some(Command::Exit));
        assert_eq!(command("media:on"), Some(Command::Listen(true)));
        assert_eq!(command("media:off"), Some(Command::Listen(false)));
        assert_eq!(command("unknown"), None);
    }

    // Manual check against the real player: cargo test --release -- --ignored --nocapture
    #[test]
    #[ignore]
    fn reads_the_playing_song() {
        let _ = unsafe { RoInitialize(RO_INIT_MULTITHREADED) };
        let manager = Sessions::RequestAsync().unwrap().join().unwrap();
        println!("{}", now_playing(&manager).unwrap());
    }

    #[test]
    fn song_names_are_safe_in_script() {
        assert_eq!(json("A \"B\" \\ C\n"), "\"A \\\"B\\\" \\\\ C\\u000a\"");
        assert_eq!(json("Café </script>"), "\"Café </script>\"");
    }
}
