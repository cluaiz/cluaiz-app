pub mod core;
pub mod features;
include!("../commands.rs");

use core::engine::native::{
    engine_native_cancel, engine_native_head, engine_native_read, engine_native_start,
    requests::NativeRequests,
};
use core::engine::spawner::{boot_cluaiz_engine, get_session_token, update_engine_settings};
use core::engine::launch::{app_install_engine, app_launch_engine};
use core::state::EngineState;
use features::chat::commands::{ffi_delete_session, ffi_fetch_history, ffi_send_message};
use features::chat::storage::{
    storage_append_message, storage_delete_session, storage_load_session_messages,
    storage_load_session_metadata, storage_load_sessions_index, storage_resolve_asset_path,
    storage_save_asset, storage_save_session_messages, storage_save_session_metadata,
    storage_save_sessions_index,
};
use features::browser::{
    browser_surface_action, browser_surface_bounds, browser_surface_close,
    browser_surface_navigate, browser_surface_open, BrowserState, OPEN_URL_EVENT,
};
use features::capture::{
    capture_choose, capture_drop, capture_record, capture_screenshot, capture_stop, capture_support, capture_take, CaptureState,
};
use features::code_editor::{pick_folder, start_fs_watcher, stop_fs_watcher};
use features::color_picker::pick_screen_color;
use features::extensions::{
    extension_guest_message, extension_host_message, extension_surface_close,
    extension_surface_open, extension_surface_resize,
    extension_packages_list, extension_package_read, extension_package_commit,
    extension_engine_credential_read, extension_engine_credential_save, extension_engine_credential_remove,
    extension_engine_connection_id,
};
use features::page_frame::page_frame_address;
use tauri::{Emitter, EventTarget, Manager};
use features::desktop_lifecycle::{desktop_lifecycle_status, desktop_set_background, desktop_set_theme, desktop_show_main, desktop_quit, desktop_stop_engine, desktop_tray_connection, desktop_tray_ack_quit};

macro_rules! native_handler {
    (main [$($main:ident),*] guest [$($guest:ident),*]) => {
        tauri::generate_handler![$($main),*, $($guest),*]
    };
}

/// Without this, WebView2 shows its own browser prompts ("http://localhost:1420 wants to use your
/// microphones", "Notifications blocked") and remembers a "Block" for good. This is a desktop App,
/// not a website, so every permission its own pages ask for (microphone, notifications, camera,
/// clipboard, ...) is granted without a browser prompt (owner, 2026-11-28). Only the App's own
/// origins are granted; any other page is left to WebView2's default. Features still ask only when
/// the user uses them, and Windows privacy settings still apply.
#[cfg(windows)]
fn is_app_origin(uri: &str) -> bool {
    ["tauri://localhost", "http://tauri.localhost", "https://tauri.localhost", "http://localhost:1420"]
        .iter()
        .any(|origin| uri == *origin || uri.starts_with(&format!("{origin}/")))
}

#[cfg(windows)]
fn is_external_http_url(uri: &str) -> bool {
    (uri.starts_with("http://") || uri.starts_with("https://")) && !is_app_origin(uri)
}

#[cfg(windows)]
fn allow_microphone(app: &tauri::AppHandle) {
    use webview2_com::Microsoft::Web::WebView2::Win32::COREWEBVIEW2_PERMISSION_STATE_ALLOW;
    use webview2_com::{
        take_pwstr, NavigationStartingEventHandler, NewWindowRequestedEventHandler,
        PermissionRequestedEventHandler,
    };
    use windows_core::PWSTR;
    for (label, window) in app.webview_windows() {
        let is_main = label == "main";
        let nav_app = app.clone();
        let win_app = app.clone();
        let _ = window.with_webview(move |webview| unsafe {
            let Ok(core) = webview.controller().CoreWebView2() else { return };
            // The App has its own 50%-150% zoom (src/core/appZoom.ts); WebView2's browser zoom
            // (25%-500% with its own popup) is turned off so the two never fight.
            if let Ok(settings) = core.Settings() {
                let _ = settings.SetIsZoomControlEnabled(false);
            }
            let handler = PermissionRequestedEventHandler::create(Box::new(|_, args| {
                if let Some(args) = args {
                    let mut uri = PWSTR::null();
                    args.Uri(&mut uri)?;
                    if is_app_origin(&take_pwstr(uri)) {
                        args.SetState(COREWEBVIEW2_PERMISSION_STATE_ALLOW)?;
                    }
                }
                Ok(())
            }));
            let mut token = 0i64;
            let _ = core.add_PermissionRequested(&handler, &mut token);
            reset_saved_permissions(&core);

            if is_main {
                let nav_handler = NavigationStartingEventHandler::create(Box::new(move |_, args| {
                    if let Some(args) = args {
                        let mut uri = PWSTR::null();
                        args.Uri(&mut uri)?;
                        let target = take_pwstr(uri);
                        if is_external_http_url(&target) {
                            args.SetCancel(true)?;
                            let _ = nav_app.emit_to(
                                EventTarget::webview("main"),
                                OPEN_URL_EVENT,
                                target,
                            );
                        }
                    }
                    Ok(())
                }));
                let mut nav_token = 0i64;
                let _ = core.add_NavigationStarting(&nav_handler, &mut nav_token);

                let new_win_handler = NewWindowRequestedEventHandler::create(Box::new(move |_, args| {
                    if let Some(args) = args {
                        let mut uri = PWSTR::null();
                        args.Uri(&mut uri)?;
                        let target = take_pwstr(uri);
                        if is_external_http_url(&target) {
                            args.SetHandled(true)?;
                            let _ = win_app.emit_to(
                                EventTarget::webview("main"),
                                OPEN_URL_EVENT,
                                target,
                            );
                        }
                    }
                    Ok(())
                }));
                let mut win_token = 0i64;
                let _ = core.add_NewWindowRequested(&new_win_handler, &mut win_token);
            }
        });
    }
}

/// WebView2 saves a "block" answer in its profile, and then never asks again: the handler above is
/// not called, so a permission once blocked (before the handler existed, or by a click on "Block")
/// stays blocked for good. At every start this sets every permission kind to "allow" for the App's own
/// origins, so nothing the App needs (microphone, notifications, clipboard, camera...) stays blocked.
#[cfg(windows)]
unsafe fn reset_saved_permissions(core: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2) {
    use webview2_com::Microsoft::Web::WebView2::Win32::*;
    use webview2_com::SetPermissionStateCompletedHandler;
    use windows_core::{Interface, HSTRING};
    let Ok(core13) = core.cast::<ICoreWebView2_13>() else { return };
    let Ok(profile) = core13.Profile() else { return };
    let Ok(profile4) = profile.cast::<ICoreWebView2Profile4>() else { return };
    let kinds = [
        COREWEBVIEW2_PERMISSION_KIND_MICROPHONE,
        COREWEBVIEW2_PERMISSION_KIND_CAMERA,
        COREWEBVIEW2_PERMISSION_KIND_NOTIFICATIONS,
        COREWEBVIEW2_PERMISSION_KIND_CLIPBOARD_READ,
        COREWEBVIEW2_PERMISSION_KIND_GEOLOCATION,
        COREWEBVIEW2_PERMISSION_KIND_OTHER_SENSORS,
        COREWEBVIEW2_PERMISSION_KIND_MULTIPLE_AUTOMATIC_DOWNLOADS,
        COREWEBVIEW2_PERMISSION_KIND_FILE_READ_WRITE,
        COREWEBVIEW2_PERMISSION_KIND_AUTOPLAY,
        COREWEBVIEW2_PERMISSION_KIND_LOCAL_FONTS,
        COREWEBVIEW2_PERMISSION_KIND_WINDOW_MANAGEMENT,
    ];
    for origin in ["http://tauri.localhost", "https://tauri.localhost", "tauri://localhost", "http://localhost:1420"] {
        let origin = HSTRING::from(origin);
        for kind in kinds {
            let done = SetPermissionStateCompletedHandler::create(Box::new(|_| Ok(())));
            let _ = profile4.SetPermissionState(kind, &origin, COREWEBVIEW2_PERMISSION_STATE_ALLOW, &done);
        }
    }
}

#[allow(dependency_on_unit_never_type_fallback)]
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    features::page_frame::configure(features::desktop_lifecycle::configure(features::extensions::configure(tauri::Builder::default())))
        .manage(EngineState::default())
        .manage(NativeRequests::default())
        .manage(BrowserState::default())
        .manage(CaptureState::default())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(app_commands!(native_handler))
        .setup(|app| {
            features::desktop_lifecycle::setup(app.handle());
            #[cfg(windows)]
            allow_microphone(app.handle());
            Ok(())
        })
        .on_page_load(|webview, payload| {
            if payload.event() == tauri::webview::PageLoadEvent::Started {
                features::capture::page_changed(&webview.state::<CaptureState>(), webview.label());
            }
        })
        .on_window_event(|window, event| {
            features::desktop_lifecycle::window_event(window, event);
            if matches!(event, tauri::WindowEvent::Destroyed) {
                features::extensions::window_destroyed(window.app_handle(), window.label());
                features::browser::close_owner(window.app_handle(), window.label());
                window
                    .state::<NativeRequests>()
                    .cancel_owner(window.label());
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app_handle, event| match event {
            tauri::RunEvent::Exit => {
                app_handle.state::<EngineState>().stop_owned();
            }
            _ => {}
        });
}
