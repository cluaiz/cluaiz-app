//! Desktop window lifetime, not a daemon or a new Engine lifecycle owner.
#[cfg(desktop)]
mod desktop {
    use crate::{
        core::{engine::{native::requests::NativeRequests, spawner::boot_cluaiz_engine, launch::{connected_healthy, boot_http_engine, http_engine_port}}, state::EngineState},
        features::extensions::{self, SurfaceState, HOST_VIEW},
    };
    use serde::Serialize;
    use std::sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Mutex,
    };
    use tauri::{
        menu::{Menu, MenuItem, Submenu},
        tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
        Emitter, Manager,
    };

    const SHOW: &str = "cluaiz.desktop.show";
    const QUIT: &str = "cluaiz.desktop.quit";
    const START: &str = "cluaiz.desktop.engine.start";
    const STOP: &str = "cluaiz.desktop.engine.stop";
    const ACTIVITY: &str = "cluaiz.desktop.activity.";
    const TRAY: &str = "cluaiz.desktop.tray";

    #[derive(PartialEq)]
    struct TraySnapshot {
        running: bool,
        owned: bool,
        activities: Vec<(String, String)>,
    }

    fn tray_snapshot(app: &tauri::AppHandle) -> Result<TraySnapshot, String> {
        let engine = app.state::<EngineState>();
        let running = match engine.child_process.lock().map_err(|_| "Engine state unavailable")?.as_mut() {
            Some(child) => child.try_wait().map_err(|error| error.to_string())?.is_none(),
            None => false,
        };
        let registry = app.state::<SurfaceState>();
        let mut labels: Vec<_> = registry.0.lock().map_err(|_| "Extension state unavailable")?
            .iter().filter(|(_, surface)| surface.owner == HOST_VIEW && surface.floating)
            .map(|(label, _)| label.clone()).collect();
        labels.sort();
        let activities = labels.into_iter().filter_map(|label| {
            let title = app.get_window(&label)?.title().ok()?;
            Some((label, title))
        }).collect();
        Ok(TraySnapshot { running, owned: running, activities })
    }

    struct TrayControls {
        status: MenuItem<tauri::Wry>,
        start: MenuItem<tauri::Wry>,
        stop: MenuItem<tauri::Wry>,
        activities: Submenu<tauri::Wry>,
    }

    impl TrayControls {
        fn update(&self, old: &TraySnapshot, next: &TraySnapshot) -> tauri::Result<()> {
            if old.running != next.running || old.owned != next.owned {
                self.status.set_text(if next.running { "Engine running" } else { "Engine stopped" })?;
                self.start.set_enabled(!next.running && !next.owned)?;
                self.stop.set_enabled(next.owned)?;
            }
            if old.activities != next.activities {
                for item in self.activities.items()? { self.activities.remove(&item)?; }
                for (label, title) in &next.activities {
                    let item = MenuItem::with_id(self.activities.app_handle(), format!("{ACTIVITY}{label}"),
                        title.replace('&', "&&"), true, None::<&str>)?;
                    self.activities.append(&item)?;
                }
                self.activities.set_text(format!("Background apps ({})", next.activities.len()))?;
                self.activities.set_enabled(!next.activities.is_empty())?;
            }
            Ok(())
        }
    }

    fn watch_tray(app: tauri::AppHandle, controls: TrayControls) {
        tauri::async_runtime::spawn(async move {
            let mut previous = TraySnapshot { running: false, owned: false, activities: vec![] };
            loop {
                if app.state::<DesktopLifecycle>().quitting.load(Ordering::SeqCst) { break; }
                if let Ok(mut next) = tray_snapshot(&app) {
                    if let Some((host, port)) = connected_endpoint(&app) {
                        next.running = connected_healthy(&host, port).await;
                    } else if !next.owned {
                        next.running = connected_healthy("127.0.0.1", http_engine_port()).await;
                    }
                    if controls.update(&previous, &next).is_ok() { previous = next; }
                }
                tokio::time::sleep(std::time::Duration::from_secs(2)).await;
            }
        });
    }

    fn connected_endpoint(app: &tauri::AppHandle) -> Option<(String, u16)> {
        app.state::<DesktopLifecycle>().connection.lock().ok()?.clone()
    }

    async fn start_engine(app: tauri::AppHandle) -> Result<(), String> {
        if let Some((host, port)) = connected_endpoint(&app) {
            if connected_healthy(&host, port).await { return Ok(()); }
            if !matches!(host.as_str(), "localhost" | "127.0.0.1") || port != http_engine_port() {
                return Err("Start this Engine at its configured address, or select the App's local Engine.".into());
            }
            let state = app.state::<EngineState>();
            match boot_http_engine(&state).await? {
                crate::core::engine::launch::LaunchStatus::Ready { .. } => Ok(()),
                _ => Err("The local Engine is unavailable. Open Settings to connect it.".into()),
            }
        } else {
            if connected_healthy("127.0.0.1", http_engine_port()).await { return Ok(()); }
            boot_cluaiz_engine(app).await.map(|_| ())
        }
    }

    fn request_quit(app: &tauri::AppHandle) {
        let state = app.state::<DesktopLifecycle>();
        let id = state.quit_counter.fetch_add(1, Ordering::SeqCst) + 1;
        if state.pending_quit.compare_exchange(0, id, Ordering::SeqCst, Ordering::SeqCst).is_err() { return; }
        let _ = show_main(app);
        let _ = app.emit_to(HOST_VIEW, "cluaiz-tray-quit", id);
        let app = app.clone();
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(std::time::Duration::from_secs(3)).await;
            let state = app.state::<DesktopLifecycle>();
            if state.claim_quit(id, u64::MAX) {
                let answer = rfd::AsyncMessageDialog::new().set_title("Quit Cluaiz?")
                    .set_description("Quitting interrupts background tasks and closes open extension windows.")
                    .set_buttons(rfd::MessageButtons::YesNo).show().await;
                if answer == rfd::MessageDialogResult::Yes { quit(&app); }
                state.pending_quit.store(0, Ordering::SeqCst);
            }
        });
    }
    #[derive(Default)]
    pub struct DesktopLifecycle {
        enabled: AtomicBool,
        ready: AtomicBool,
        quitting: AtomicBool,
        error: Mutex<Option<String>>,
        connection: Mutex<Option<(String, u16)>>,
        quit_counter: AtomicU64,
        pending_quit: AtomicU64,
    }
    impl DesktopLifecycle {
        fn claim_quit(&self, id: u64, replacement: u64) -> bool {
            id != 0 && id != u64::MAX && self.pending_quit
                .compare_exchange(id, replacement, Ordering::SeqCst, Ordering::SeqCst).is_ok()
        }

        fn should_hide(&self, label: &str) -> bool {
            label == HOST_VIEW
                && self.enabled.load(Ordering::SeqCst)
                && self.ready.load(Ordering::SeqCst)
                && !self.quitting.load(Ordering::SeqCst)
        }
        fn configure(&self, enabled: bool) -> Result<(), String> {
            if self.quitting.load(Ordering::SeqCst) {
                return Err("Cluaiz is quitting".into());
            }
            if enabled && !self.ready.load(Ordering::SeqCst) {
                return Err("Background mode requires an available system tray".into());
            }
            self.enabled.store(enabled, Ordering::SeqCst);
            Ok(())
        }
    }
    #[derive(Serialize)]
    #[serde(rename_all = "camelCase")]
    pub struct DesktopStatus {
        background_enabled: bool,
        tray_ready: bool,
        main_visible: bool,
        quitting: bool,
        error: Option<String>,
    }
    fn admit(label: &str) -> Result<(), String> {
        if label != HOST_VIEW {
            return Err("Only the main App can control desktop lifetime".into());
        }
        Ok(())
    }
    fn status(app: &tauri::AppHandle) -> Result<DesktopStatus, String> {
        let state = app.state::<DesktopLifecycle>();
        let main = app
            // A main window with extension child webviews is not a WebviewWindow.
            .get_window(HOST_VIEW)
            .ok_or("Main window is unavailable")?;
        let error = state
            .error
            .lock()
            .map_err(|_| "Desktop lifetime state unavailable")?
            .clone();
        Ok(DesktopStatus {
            background_enabled: state.enabled.load(Ordering::SeqCst),
            tray_ready: state.ready.load(Ordering::SeqCst),
            main_visible: main.is_visible().map_err(|error| error.to_string())?,
            quitting: state.quitting.load(Ordering::SeqCst),
            error,
        })
    }
    pub fn show_main(app: &tauri::AppHandle) -> Result<(), String> {
        let main = app
            .get_window(HOST_VIEW)
            .ok_or("Main window is unavailable")?;
        main.show()
            .and_then(|_| main.unminimize())
            .and_then(|_| main.set_focus())
            .map_err(|error| error.to_string())
    }
    pub fn quit(app: &tauri::AppHandle) {
        if app
            .state::<DesktopLifecycle>()
            .quitting
            .swap(true, Ordering::SeqCst)
        {
            return;
        }
        extensions::close_owner(app, HOST_VIEW);
        app.state::<NativeRequests>().cancel_owner(HOST_VIEW);
        // RunEvent::Exit retains the existing owned Engine child cleanup.
        app.exit(0);
    }
    pub fn configure(builder: tauri::Builder<tauri::Wry>) -> tauri::Builder<tauri::Wry> {
        builder.plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Err(error) = show_main(app) { eprintln!("Could not restore Cluaiz: {error}"); }
        })).manage(DesktopLifecycle::default())
    }
    pub fn setup(app: &tauri::AppHandle) {
        let installed = (|| -> Result<(), Box<dyn std::error::Error>> {
            let show = MenuItem::with_id(app, SHOW, "Show Cluaiz", true, None::<&str>)?;
            let controls = TrayControls {
                status: MenuItem::new(app, "Engine stopped", false, None::<&str>)?,
                start: MenuItem::with_id(app, START, "Start Engine", true, None::<&str>)?,
                stop: MenuItem::with_id(app, STOP, "Stop Engine", false, None::<&str>)?,
                activities: Submenu::new(app, "Background apps (0)", false)?,
            };
            let quit_item = MenuItem::with_id(app, QUIT, "Quit Cluaiz", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &controls.status, &controls.start, &controls.stop, &controls.activities, &quit_item])?;
            let icon = app
                .default_window_icon()
                .cloned()
                .ok_or("Default tray icon is unavailable")?;
            TrayIconBuilder::with_id(TRAY)
                .icon(icon)
                .tooltip("Cluaiz")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    SHOW => {
                        if let Err(error) = show_main(app) {
                            eprintln!("Could not restore Cluaiz: {error}");
                        }
                    }
                    START => {
                        let app = app.clone();
                        tauri::async_runtime::spawn(async move {
                            if let Err(error) = start_engine(app.clone()).await {
                                let _ = show_main(&app);
                                let _ = app.emit_to(HOST_VIEW, "cluaiz-tray-error", error);
                            }
                        });
                    }
                    QUIT => request_quit(app),
                    STOP => {
                        if show_main(app).is_ok() {
                            let _ = app.emit_to(HOST_VIEW, "cluaiz-tray-confirm", event.id().as_ref());
                        }
                    }
                    id => {
                        if let Some(label) = id.strip_prefix(ACTIVITY) {
                            if let Some(window) = app.get_window(label) {
                                let _ = window.show().and_then(|_| window.unminimize()).and_then(|_| window.set_focus());
                            }
                        }
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    if matches!(
                        event,
                        TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        }
                    ) {
                        if let Err(error) = show_main(tray.app_handle()) {
                            eprintln!("Could not restore Cluaiz: {error}");
                        }
                    }
                })
                .build(app)?;
            watch_tray(app.clone(), controls);
            Ok(())
        })();
        let state = app.state::<DesktopLifecycle>();
        match installed {
            Ok(()) => state.ready.store(true, Ordering::SeqCst),
            Err(error) => {
                eprintln!("System tray unavailable; close-to-tray disabled: {error}");
                if let Ok(mut stored) = state.error.lock() {
                    *stored = Some(error.to_string());
                }
            }
        }
    }
    pub fn window_event(window: &tauri::Window, event: &tauri::WindowEvent) {
        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
            if window
                .state::<DesktopLifecycle>()
                .should_hide(window.label())
            {
                api.prevent_close();
                if let Err(error) = window.hide() {
                    eprintln!("Could not hide Cluaiz; main window retained: {error}");
                }
            }
        }
    }
    #[tauri::command]
    pub fn desktop_lifecycle_status(
        app: tauri::AppHandle,
        webview: tauri::Webview,
    ) -> Result<DesktopStatus, String> {
        admit(webview.label())?;
        status(&app)
    }
    #[tauri::command]
    pub fn desktop_set_background(
        app: tauri::AppHandle,
        webview: tauri::Webview,
        enabled: bool,
    ) -> Result<DesktopStatus, String> {
        admit(webview.label())?;
        app.state::<DesktopLifecycle>().configure(enabled)?;
        status(&app)
    }
    #[tauri::command]
    pub fn desktop_show_main(app: tauri::AppHandle, webview: tauri::Webview) -> Result<(), String> {
        admit(webview.label())?;
        show_main(&app)
    }
    #[tauri::command]
    pub fn desktop_quit(app: tauri::AppHandle, webview: tauri::Webview) -> Result<(), String> {
        admit(webview.label())?;
        quit(&app);
        Ok(())
    }

    #[tauri::command]
    pub async fn desktop_stop_engine(app: tauri::AppHandle, webview: tauri::Webview) -> Result<(), String> {
        admit(webview.label())?;
        let state = app.state::<EngineState>();
        let _boot = state.boot_lock.lock().await;
        app.state::<NativeRequests>().cancel_owner(HOST_VIEW);
        state.try_stop_owned()
    }

    #[tauri::command]
    pub fn desktop_tray_connection(app: tauri::AppHandle, webview: tauri::Webview, endpoint: Option<(String, u16)>) -> Result<(), String> {
        admit(webview.label())?;
        if endpoint.as_ref().is_some_and(|(host, port)| *port == 0 || host.is_empty() ||
            host.len() > 253 || !host.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-'))) {
            return Err("Invalid Engine address".into());
        }
        *app.state::<DesktopLifecycle>().connection.lock().map_err(|_| "Connection state unavailable")? = endpoint;
        Ok(())
    }

    #[tauri::command]
    pub fn desktop_tray_ack_quit(app: tauri::AppHandle, webview: tauri::Webview, id: u64) -> Result<bool, String> {
        admit(webview.label())?;
        Ok(app.state::<DesktopLifecycle>().claim_quit(id, 0))
    }

    #[tauri::command]
    pub fn desktop_set_theme(app: tauri::AppHandle, webview: tauri::Webview, dark: bool) -> Result<(), String> {
        admit(webview.label())?;
        if let Some(main) = app.get_window(HOST_VIEW) {
            let _ = main.set_theme(Some(if dark { tauri::Theme::Dark } else { tauri::Theme::Light }));
        }
        Ok(())
    }

    #[cfg(test)]
    mod tests {
        use super::*;
        #[test]
        fn only_one_confirmation_path_can_claim_the_request() {
            let state = DesktopLifecycle::default();
            state.pending_quit.store(1, Ordering::SeqCst);
            assert!(!state.claim_quit(2, 0));
            assert!(state.claim_quit(1, 0));
            assert!(!state.claim_quit(1, u64::MAX));
            state.pending_quit.store(2, Ordering::SeqCst);
            assert!(state.claim_quit(2, u64::MAX));
            assert!(!state.claim_quit(2, 0));
            assert!(!state.claim_quit(u64::MAX, 0));
        }
        #[test]
        fn close_policy_requires_ready_tray_enable_and_main() {
            let state = DesktopLifecycle::default();
            assert!(!state.should_hide(HOST_VIEW));
            assert!(state.configure(true).is_err());
            state.ready.store(true, Ordering::SeqCst);
            state.configure(true).unwrap();
            assert!(state.should_hide(HOST_VIEW));
            assert!(!state.should_hide("extension-owned"));
            state.configure(false).unwrap();
            assert!(!state.should_hide(HOST_VIEW));
            state.configure(true).unwrap();
            state.quitting.store(true, Ordering::SeqCst);
            assert!(!state.should_hide(HOST_VIEW));
            assert!(state.configure(true).is_err());
        }
        #[test]
        fn guest_cannot_admit_itself_as_main() {
            assert!(admit(HOST_VIEW).is_ok());
            assert!(admit("extension-owned").is_err());
            assert!(admit("").is_err());
        }
    }
}
#[cfg(desktop)]
pub use desktop::*;
#[cfg(not(desktop))]
mod unavailable {
    pub fn configure(builder: tauri::Builder<tauri::Wry>) -> tauri::Builder<tauri::Wry> {
        builder
    }
    pub fn setup(_: &tauri::AppHandle) {}
    pub fn window_event(_: &tauri::Window, _: &tauri::WindowEvent) {}
    #[tauri::command]
    pub fn desktop_tray_connection() -> Result<(), String> { Err("Desktop tray unavailable".into()) }
    #[tauri::command]
    pub fn desktop_tray_ack_quit() -> Result<bool, String> { Ok(false) }
    #[tauri::command]
    pub fn desktop_lifecycle_status() -> Result<(), String> {
        Err("Desktop lifetime is unavailable on this platform".into())
    }
    #[tauri::command]
    pub fn desktop_set_background() -> Result<(), String> {
        Err("Desktop lifetime is unavailable on this platform".into())
    }
    #[tauri::command]
    pub fn desktop_show_main() -> Result<(), String> {
        Err("Desktop lifetime is unavailable on this platform".into())
    }
    #[tauri::command]
    pub fn desktop_stop_engine() -> Result<(), String> {
        Err("Desktop Engine control is unavailable on this platform".into())
    }
    #[tauri::command]
    pub fn desktop_quit() -> Result<(), String> {
        Err("Desktop lifetime is unavailable on this platform".into())
    }
    #[tauri::command]
    pub fn desktop_set_theme() -> Result<(), String> {
        Ok(())
    }
}
#[cfg(not(desktop))]
pub use unavailable::*;
