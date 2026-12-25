//! The address of the frame around a page that a model wrote.
//!
//! A page may run its own script, and no rule inside a document stops `<link rel="prerender">`, `preconnect` or WebRTC
//! from sending out what the page holds. The response header `Connection-Allowlist` does (Chromium and WebView2 152),
//! and a document in `srcdoc` has no headers. So the outer frame comes from here: always the same document (`page.html`),
//! which gets the page from the App with one message and shows it in a second frame that inherits both rules.
//!
//! - One path, GET, only for the `main` WebView, and only the App may put it in a frame.
//! - `?hosts=a.com,b.org` names the hosts of "Load them". Each name is checked, the headers are built from the checked
//!   names, and anything else is refused. Nothing of the request stands in the document.
//! - `/control` and `/probe` answer one fixed word. The header lets the document reach only the first, and the browser must
//!   also report that it refused a WebRTC connection: only then does the document tell the App that it is closed. A request
//!   that merely failed proves nothing. An older WebView2 answers `closed: false`, and the App says so above the page.
//! - On Windows wry puts the Tauri scripts into every frame, so `window.__TAURI__` stands in the page too. It reaches nothing:
//!   both rules stop `ipc.localhost`, and WebView2 does not hand messages of a frame to the App (tried with `window|maximize`).
//! - WKWebView and WebKitGTK are not known to obey the header; they answer by the same measurement.
use tauri::http::{header, HeaderName, HeaderValue, Method, Request, Response, StatusCode};
use tauri::{Runtime, UriSchemeContext};

pub const SCHEME: &str = "cluaiz-page";
#[cfg(any(windows, target_os = "android"))]
const ADDRESS: &str = "http://cluaiz-page.localhost";
#[cfg(not(any(windows, target_os = "android")))]
const ADDRESS: &str = "cluaiz-page://localhost";
const DOCUMENT: &str = include_str!("page.html");
/// All that `/control` and `/probe` say; the same word stands in `page.html`
const WORD: &str = "cluaiz-page";
/// The App's own pages; the same list stands in `page.html`
const APP: &str = "http://tauri.localhost https://tauri.localhost tauri://localhost http://localhost:1420";
const MAX_HOSTS: usize = 12;

/// Where the App finds the frame. An App without this command has no such address.
#[tauri::command]
pub fn page_frame_address() -> &'static str {
    ADDRESS
}

/// The same check as `isHost` in `packages/ui/src/chat/visual/artifact.ts`; both are tested with `hosts.json`.
/// A public name with a dot: letters, digits and `-` only, so it can neither end its place in a header nor be an address in numbers.
fn is_host(name: &str) -> bool {
    let labels: Vec<&str> = name.split('.').collect();
    let label = |part: &&str| {
        (1..=63).contains(&part.len())
            && part.bytes().all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit() || byte == b'-')
            && !part.starts_with('-')
            && !part.ends_with('-')
    };
    let last = labels.last().copied().unwrap_or_default();
    name.len() <= 253
        && labels.len() >= 2
        && labels.iter().all(label)
        && last.len() >= 2
        && last.bytes().all(|byte| byte.is_ascii_lowercase())
        && !["local", "localhost", "internal", "lan", "home"].contains(&last)
}

/// `None`: the request asks for something else than this one document.
fn hosts(path: &str, query: Option<&str>) -> Option<Vec<String>> {
    if path != "/" {
        return None;
    }
    let Some(query) = query else { return Some(Vec::new()) };
    let names: Vec<String> = query.strip_prefix("hosts=")?.split(',').map(str::to_owned).collect();
    (names.len() <= MAX_HOSTS && names.iter().all(|name| is_host(name))).then_some(names)
}

/// The same rule as `rule()` in `packages/ui/src/chat/visual/artifact.ts`, and the sandbox once more.
/// `connect-src` holds the two addresses of the measurement; the header stops the second.
fn content_rule(hosts: &[String]) -> String {
    let from: String = hosts.iter().map(|host| format!(" https://{host}")).collect();
    format!(
        "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'{from}; style-src 'unsafe-inline'{from}; img-src data: blob:{from}; \
         font-src data:{from}; media-src data: blob:; connect-src {ADDRESS}/control {ADDRESS}/probe; frame-src 'none'; object-src 'none'; base-uri 'none'; \
         form-action 'none'; frame-ancestors {APP}; sandbox allow-scripts allow-forms"
    )
}

/// Every connection of the document and of the page in it, prerender and WebRTC too. `/control` is the App itself and answers one word.
fn connection_rule(hosts: &[String]) -> String {
    let from: String = hosts.iter().map(|host| format!(" \"https://{host}/*\"")).collect();
    format!("(\"{ADDRESS}/control\"{from})")
}

fn answer(webview: &str, method: &Method, path: &str, query: Option<&str>) -> Response<Vec<u8>> {
    let ours = webview == "main" && method == Method::GET;
    if ours && query.is_none() && matches!(path, "/control" | "/probe") {
        let mut response = Response::new(WORD.as_bytes().to_vec());
        for (name, value) in [
            (header::CONTENT_TYPE, "text/plain; charset=utf-8"),
            (header::CACHE_CONTROL, "no-store"),
            // The document has no origin, and there is nothing to read but the word
            (header::ACCESS_CONTROL_ALLOW_ORIGIN, "*"),
        ] {
            response.headers_mut().insert(name, HeaderValue::from_static(value));
        }
        return response;
    }
    let allowed = if ours { hosts(path, query) } else { None };
    let mut response = Response::new(if allowed.is_some() { DOCUMENT.as_bytes().to_vec() } else { Vec::new() });
    if allowed.is_none() {
        *response.status_mut() = StatusCode::FORBIDDEN;
    }
    let hosts = allowed.unwrap_or_default();
    let headers = response.headers_mut();
    for (name, value) in [
        (header::CONTENT_TYPE, "text/html; charset=utf-8"),
        (header::CACHE_CONTROL, "no-store"),
        (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
        (header::REFERRER_POLICY, "no-referrer"),
    ] {
        headers.insert(name, HeaderValue::from_static(value));
    }
    for (name, value) in [
        (header::CONTENT_SECURITY_POLICY, content_rule(&hosts)),
        (HeaderName::from_static("connection-allowlist"), connection_rule(&hosts)),
    ] {
        headers.insert(name, HeaderValue::from_str(&value).expect("checked names are header text"));
    }
    response
}

fn document<R: Runtime>(context: UriSchemeContext<'_, R>, request: Request<Vec<u8>>) -> Response<Vec<u8>> {
    answer(context.webview_label(), request.method(), request.uri().path(), request.uri().query())
}

pub fn configure<R: Runtime>(builder: tauri::Builder<R>) -> tauri::Builder<R> {
    builder.register_uri_scheme_protocol(SCHEME, document)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn get(query: Option<&str>) -> Response<Vec<u8>> {
        answer("main", &Method::GET, "/", query)
    }
    fn header(response: &Response<Vec<u8>>, name: &str) -> String {
        response.headers()[name].to_str().unwrap().to_owned()
    }

    #[test]
    fn serves_one_document_with_both_rules() {
        let response = get(None);
        assert_eq!((response.status(), response.body().as_slice()), (StatusCode::OK, DOCUMENT.as_bytes()));
        assert_eq!(header(&response, "connection-allowlist"), format!("(\"{ADDRESS}/control\")"));
        let rule = header(&response, "content-security-policy");
        assert!(rule.starts_with("default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; "), "{rule}");
        assert!(rule.contains("frame-src 'none'") && rule.ends_with("sandbox allow-scripts allow-forms"), "{rule}");
        assert!(!rule.contains("ipc") && !rule.contains("allow-same-origin"), "{rule}");
    }

    #[test]
    fn both_headers_name_exactly_the_hosts() {
        let response = get(Some("hosts=cdn.a.com,fonts.gstatic.com"));
        assert_eq!(header(&response, "connection-allowlist"), format!(r#"("{ADDRESS}/control" "https://cdn.a.com/*" "https://fonts.gstatic.com/*")"#));
        let rule = header(&response, "content-security-policy");
        assert!(rule.contains("img-src data: blob: https://cdn.a.com https://fonts.gstatic.com;"), "{rule}");
        assert!(rule.contains(&format!("connect-src {ADDRESS}/control {ADDRESS}/probe;")), "{rule}");
        assert_eq!(response.body().as_slice(), DOCUMENT.as_bytes());
    }

    #[test]
    fn refuses_everything_else_with_an_empty_answer() {
        let many = format!("hosts={}", vec!["a.com"; MAX_HOSTS + 1].join(","));
        for query in ["", "hosts=", "hosts=a.com,", "x=1", "hosts=a.com&x=1", "hosts=localhost", "hosts=127.0.0.1", "hosts=printer.local", "hosts=*.a.com", "hosts=A.com",
            "hosts=a.com%22", "hosts=a.com;script-src", "hosts=a.com:8000", "hosts=-a.com", "hosts=a..com", "hosts=a.com/", many.as_str()] {
            let response = get(Some(query));
            assert_eq!((response.status(), response.body().len()), (StatusCode::FORBIDDEN, 0), "{query}");
            assert_eq!(header(&response, "connection-allowlist"), format!("(\"{ADDRESS}/control\")"), "{query}");
        }
        for (webview, method, path) in [("main", Method::POST, "/"), ("main", Method::HEAD, "/"), ("main", Method::GET, "/index.html"), ("extension-1", Method::GET, "/"), ("browser", Method::GET, "/")] {
            assert_eq!(answer(webview, &method, path, None).status(), StatusCode::FORBIDDEN, "{webview} {method} {path}");
        }
    }

    #[test]
    fn the_measurement_gets_one_word_and_nothing_else() {
        for path in ["/control", "/probe"] {
            let response = answer("main", &Method::GET, path, None);
            assert_eq!((response.status(), response.body().as_slice()), (StatusCode::OK, WORD.as_bytes()));
            assert_eq!(header(&response, "access-control-allow-origin"), "*");
            assert_eq!(answer("main", &Method::GET, path, Some("typed=secret")).status(), StatusCode::FORBIDDEN);
            assert_eq!(answer("main", &Method::POST, path, None).status(), StatusCode::FORBIDDEN);
            assert_eq!(answer("extension-1", &Method::GET, path, None).status(), StatusCode::FORBIDDEN);
        }
        assert!(DOCUMENT.contains(&format!("'{WORD}'")));
        assert!(!connection_rule(&[]).contains("/probe"));
    }

    #[test]
    fn names_are_checked_as_in_the_app() {
        let cases: std::collections::HashMap<String, Vec<String>> = serde_json::from_str(include_str!("hosts.json")).unwrap();
        for (list, wanted) in [("accepted", true), ("refused", false)] {
            assert!(cases[list].len() > 5);
            for name in &cases[list] {
                assert_eq!(is_host(name), wanted, "{name}");
            }
        }
    }

    #[test]
    fn the_document_knows_the_same_app() {
        for origin in APP.split(' ') {
            assert!(DOCUMENT.contains(&format!("'{origin}'")), "{origin}");
        }
    }
}
