use crate::features::extensions::{Bounds, HOST_VIEW};
use std::{collections::HashMap, sync::Mutex};
use tauri::{
    webview::{NewWindowResponse, WebviewBuilder},
    Emitter, EventTarget, LogicalPosition, LogicalSize, Manager, Url, WebviewUrl,
};

#[derive(Default)]
pub struct BrowserState(pub Mutex<HashMap<String, String>>);

const URL_CHANGED_EVENT: &str = "cluaiz:browser-url-changed";
pub const OPEN_URL_EVENT: &str = "cluaiz:open-browser-url";
const MAX_TABS: usize = 12;

fn parse_web_url(raw: &str) -> Result<Url, String> {
    let trimmed = raw.trim();
    let parsed = Url::parse(trimmed).map_err(|e| format!("Invalid URL: {e}"))?;
    match parsed.scheme() {
        "http" | "https" => Ok(parsed),
        scheme => Err(format!("Unsupported browser URL scheme: {scheme}")),
    }
}

fn ensure_host(webview: &tauri::Webview) -> Result<(), String> {
    if webview.label() != HOST_VIEW {
        return Err("Only the main App can manage browser tabs".into());
    }
    Ok(())
}

#[tauri::command]
pub async fn browser_surface_open(
    app: tauri::AppHandle,
    webview: tauri::Webview,
    url: String,
    bounds: Bounds,
) -> Result<String, String> {
    ensure_host(&webview)?;
    bounds.validate()?;
    let target = parse_web_url(&url)?;
    let label = format!("browser-{}", uuid::Uuid::new_v4().simple());

    {
        let state = app.state::<BrowserState>();
        let mut guard = state
            .0
            .lock()
            .map_err(|_| "Browser state unavailable")?;
        if guard.len() >= MAX_TABS {
            return Err("Too many inbuilt browser tabs open".into());
        }
        guard.insert(label.clone(), webview.window().label().into());
    }

    let profile = app
        .path()
        .app_cache_dir()
        .map_err(|e| e.to_string())?
        .join("inbuilt-browser");
    let _ = std::fs::create_dir_all(&profile);

    let nav_app = app.clone();
    let nav_label = label.clone();
    let win_app = app.clone();

    let builder = WebviewBuilder::new(&label, WebviewUrl::External(target))
        .data_directory(profile)
        .on_navigation(move |dest| {
            let ok = matches!(dest.scheme(), "http" | "https");
            if ok {
                let _ = nav_app.emit_to(
                    EventTarget::webview(HOST_VIEW),
                    URL_CHANGED_EVENT,
                    serde_json::json!({ "label": nav_label, "url": dest.as_str() }),
                );
            }
            ok
        })
        .on_new_window(move |dest, _| {
            if matches!(dest.scheme(), "http" | "https") {
                let _ = win_app.emit_to(
                    EventTarget::webview(HOST_VIEW),
                    OPEN_URL_EVENT,
                    dest.as_str(),
                );
            }
            NewWindowResponse::Deny
        });

    let res = webview.window().add_child(
        builder,
        LogicalPosition::new(bounds.x, bounds.y),
        LogicalSize::new(bounds.width, bounds.height),
    );
    if let Err(err) = res {
        let _ = close_tab(&app, &label);
        return Err(err.to_string());
    }
    Ok(label)
}

#[tauri::command]
pub async fn browser_surface_navigate(
    app: tauri::AppHandle,
    webview: tauri::Webview,
    label: String,
    url: String,
) -> Result<(), String> {
    ensure_host(&webview)?;
    let parsed = parse_web_url(&url)?;
    let child = app.get_webview(&label).ok_or("Browser tab is closed")?;
    child.navigate(parsed).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn browser_surface_bounds(
    app: tauri::AppHandle,
    webview: tauri::Webview,
    label: String,
    bounds: Bounds,
    visible: bool,
) -> Result<(), String> {
    ensure_host(&webview)?;
    bounds.validate()?;
    let child = app.get_webview(&label).ok_or("Browser tab is closed")?;
    if visible {
        child
            .set_bounds(tauri::Rect {
                position: LogicalPosition::new(bounds.x, bounds.y).into(),
                size: LogicalSize::new(bounds.width, bounds.height).into(),
            })
            .map_err(|e| e.to_string())?;
        child.show().map_err(|e| e.to_string())
    } else {
        child.hide().map_err(|e| e.to_string())
    }
}

#[tauri::command]
pub async fn browser_surface_action(
    app: tauri::AppHandle,
    webview: tauri::Webview,
    label: String,
    action: String,
) -> Result<(), String> {
    ensure_host(&webview)?;
    let child = app.get_webview(&label).ok_or("Browser tab is closed")?;
    let script = match action.as_str() {
        "back" => "window.history.back()",
        "forward" => "window.history.forward()",
        "reload" => "window.location.reload()",
        _ => return Err("Unknown browser action".into()),
    };
    child.eval(script).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn browser_surface_close(
    app: tauri::AppHandle,
    webview: tauri::Webview,
    label: String,
) -> Result<(), String> {
    ensure_host(&webview)?;
    close_tab(&app, &label)
}

pub fn close_tab(app: &tauri::AppHandle, label: &str) -> Result<(), String> {
    if let Ok(mut guard) = app.state::<BrowserState>().0.lock() {
        guard.remove(label);
    }
    if let Some(child) = app.get_webview(label) {
        child.close().map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub fn close_owner(app: &tauri::AppHandle, parent: &str) {
    let state = app.state::<BrowserState>();
    let labels: Vec<String> = state
        .0
        .lock()
        .map(|g| {
            g.iter()
                .filter(|(_, p)| p.as_str() == parent)
                .map(|(l, _)| l.clone())
                .collect()
        })
        .unwrap_or_default();
    for label in labels {
        let _ = close_tab(app, &label);
    }
}
