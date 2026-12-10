//! Where a navigation in the Desk window may go. Only the Desk and its API stay
//! in the window, and only they are given the app's native features (see
//! capabilities/desk.json). Everything else opens in the person's browser:
//! payments and Google sign-in (which refuses embedded windows) belong there,
//! and a practice's public pages are for clients, not the Desk.

use url::Url;

pub const DESK_HOST: &str = "therapysts.app";
pub const API_HOST: &str = "api.therapysts.app";

#[derive(Debug, PartialEq, Eq)]
pub enum Route {
    /// Load it in the Desk window.
    Stay,
    /// Open it in the default browser (or mail app, phone app) instead.
    Browser,
    /// Neither: a scheme with no business here (file:, javascript:, ...).
    Block,
}

pub fn route(url: &Url, dev: bool) -> Route {
    match url.scheme() {
        // The bundled loader page: tauri://localhost on macOS and Linux,
        // http(s)://tauri.localhost on Windows.
        "tauri" if url.host_str() == Some("localhost") && url.port().is_none() => Route::Stay,
        // Blank and inline frames carry no address of their own.
        "about" if matches!(url.path(), "blank" | "srcdoc") => Route::Stay,
        // A file the Desk itself made (an export, a preview): blob:https://therapysts.app/<id>.
        "blob" => match Url::parse(url.path()) {
            Ok(inner) if route(&inner, dev) == Route::Stay && inner.scheme() == "https" => Route::Stay,
            _ => Route::Block,
        },
        "http" | "https" => {
            let host = url.host_str().unwrap_or_default();
            if host == "tauri.localhost" && url.port().is_none() {
                return Route::Stay;
            }
            if dev && (host == "localhost" || host == "127.0.0.1") {
                return Route::Stay;
            }
            let https = url.scheme() == "https" && url.port().is_none();
            if https && (host == DESK_HOST || host == API_HOST) {
                Route::Stay
            } else {
                Route::Browser
            }
        }
        "mailto" | "tel" => Route::Browser,
        _ => Route::Block,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn r(u: &str) -> Route {
        route(&Url::parse(u).unwrap(), false)
    }

    #[test]
    fn the_desk_and_its_api_stay_in_the_window() {
        assert_eq!(r("https://therapysts.app/dashboard"), Route::Stay);
        assert_eq!(r("https://api.therapysts.app/v1/calendar/bookings/1/ical"), Route::Stay);
        assert_eq!(r("tauri://localhost/index.html"), Route::Stay);
        assert_eq!(r("http://tauri.localhost/index.html"), Route::Stay);
    }

    #[test]
    fn other_sites_open_in_the_browser() {
        assert_eq!(r("https://accounts.google.com/o/oauth2/auth"), Route::Browser);
        assert_eq!(r("https://checkout.paystack.com/abc"), Route::Browser);
        assert_eq!(r("https://smith.therapysts.app/book"), Route::Browser);
        assert_eq!(r("https://therapysts.com/dr-smith"), Route::Browser);
        assert_eq!(r("https://therapysts.app@evil.example/"), Route::Browser);
        assert_eq!(r("https://api.therapysts.app.evil.example/"), Route::Browser);
        assert_eq!(r("mailto:help@example.com"), Route::Browser);
    }

    #[test]
    fn look_alikes_and_plain_http_never_get_the_window() {
        assert_eq!(r("http://therapysts.app/dashboard"), Route::Browser);
        assert_eq!(r("https://therapysts.app:8443/"), Route::Browser);
        assert_eq!(r("https://therapysts.app.evil.example/"), Route::Browser);
        assert_eq!(r("https://evil-therapysts.app/"), Route::Browser);
        assert_eq!(r("https://THERAPYSTS.APP/dashboard"), Route::Stay);
    }

    #[test]
    fn blank_frames_and_the_desks_own_files_stay() {
        assert_eq!(r("about:blank"), Route::Stay);
        assert_eq!(r("about:srcdoc"), Route::Stay);
        assert_eq!(r("blob:https://therapysts.app/0b6c7a2e-1f0d-4c55-9a1e-2f8d6d1e9c3b"), Route::Stay);
    }

    #[test]
    fn local_servers_only_in_development() {
        assert_eq!(r("http://localhost:5173/dashboard"), Route::Browser);
        assert_eq!(route(&Url::parse("http://localhost:5173/dashboard").unwrap(), true), Route::Stay);
    }

    #[test]
    fn other_schemes_are_refused() {
        assert_eq!(r("file:///etc/passwd"), Route::Block);
        assert_eq!(r("javascript:alert(1)"), Route::Block);
        assert_eq!(r("data:text/html,<script>alert(1)</script>"), Route::Block);
        assert_eq!(r("blob:https://evil.example/id"), Route::Block);
        assert_eq!(r("about:config"), Route::Block);
        assert_eq!(r("tauri://attacker.example/"), Route::Block);
        assert_eq!(r("tauri://localhost:1234/"), Route::Block);
        assert_eq!(r("http://tauri.localhost:1234/"), Route::Browser);
    }
}
