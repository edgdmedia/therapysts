//! Therapysts Desk for Mac, Windows and Linux.
//!
//! One window on the live Desk (https://therapysts.app/dashboard), opened by a
//! small bundled page that waits for a connection. The web app is not bundled:
//! the Desk's sign-in cookies belong to therapysts.app, and every web release
//! reaches the desktop app at once without a new download. What the shell adds
//! is what a browser tab cannot do: native notifications, staying in the menu
//! bar or tray when the window is closed, other sites in the browser,
//! downloads to the Downloads folder, one copy running, remembered window size,
//! and updates of the shell itself.

mod policy;

use std::time::Duration;

use policy::Route;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::webview::{DownloadEvent, NewWindowResponse};
use tauri::{AppHandle, Manager, RunEvent, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_updater::UpdaterExt;

const MAIN: &str = "main";
const UPDATE_EVERY: Duration = Duration::from_secs(6 * 60 * 60);

pub fn run() {
    let mut builder = tauri::Builder::default();

    // A second launch brings the running window forward instead of opening another.
    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)));
    }

    builder
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            build_main_window(app.handle())?;
            build_tray(app.handle())?;
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                loop {
                    check_for_update(&handle, false).await;
                    tokio::time::sleep(UPDATE_EVERY).await;
                }
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            // Closing the window keeps the app in the menu bar or tray, so
            // notifications keep arriving. Quit is in the tray menu (and Cmd+Q).
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == MAIN {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("Therapysts Desk could not start")
        .run(|app, event| {
            // macOS: clicking the Dock icon with the window hidden.
            #[cfg(target_os = "macos")]
            if let RunEvent::Reopen { .. } = event {
                show_main(app);
            }
            let _ = (app, event);
        });
}

fn build_main_window(app: &AppHandle) -> tauri::Result<()> {
    let dev = cfg!(debug_assertions);
    let for_new_window = app.clone();
    let for_download = app.clone();

    WebviewWindowBuilder::new(app, MAIN, WebviewUrl::App("index.html".into()))
        .title("Therapysts Desk")
        .inner_size(1280.0, 820.0)
        .min_inner_size(900.0, 600.0)
        .center()
        .on_navigation(move |url| match policy::route(url, dev) {
            Route::Stay => true,
            Route::Browser => {
                let _ = tauri_plugin_opener::open_url(url.as_str(), None::<&str>);
                false
            }
            Route::Block => false,
        })
        // Links that ask for a new window: the Desk's own open here, others in the browser.
        .on_new_window(move |url, _features| {
            match policy::route(&url, dev) {
                Route::Stay => {
                    if let Some(w) = for_new_window.get_webview_window(MAIN) {
                        let _ = w.navigate(url);
                    }
                }
                Route::Browser => {
                    let _ = tauri_plugin_opener::open_url(url.as_str(), None::<&str>);
                }
                Route::Block => {}
            }
            NewWindowResponse::Deny
        })
        .on_download(move |_webview, event| match event {
            DownloadEvent::Requested { destination, .. } => {
                // The web view would otherwise drop the file; it goes to Downloads.
                if let Ok(dir) = for_download.path().download_dir() {
                    let name = destination
                        .file_name()
                        .map(|n| n.to_owned())
                        .unwrap_or_else(|| "download".into());
                    *destination = unique_path(dir.join(name));
                }
                true
            }
            DownloadEvent::Finished { path, success, .. } => {
                let (title, body) = match (success, path) {
                    (true, Some(p)) => (
                        "Download finished",
                        format!("{} is in your Downloads folder.", p.file_name().unwrap_or_default().to_string_lossy()),
                    ),
                    _ => ("Download failed", "The file could not be saved. Try again.".to_string()),
                };
                let _ = for_download.notification().builder().title(title).body(body).show();
                true
            }
            _ => true,
        })
        .build()?;
    Ok(())
}

/// "report.csv" → "report (1).csv" when the name is taken, so nothing is overwritten.
fn unique_path(path: std::path::PathBuf) -> std::path::PathBuf {
    if !path.exists() {
        return path;
    }
    let stem = path.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
    let ext = path.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
    let dir = path.parent().map(|p| p.to_path_buf()).unwrap_or_default();
    (1..)
        .map(|n| dir.join(format!("{stem} ({n}){ext}")))
        .find(|p| !p.exists())
        .expect("an unused name")
}

fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open Therapysts Desk", true, None::<&str>)?;
    let update = MenuItem::with_id(app, "update", "Check for updates…", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit Therapysts Desk", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &update, &PredefinedMenuItem::separator(app)?, &quit])?;

    // macOS tints a black template icon for light and dark menu bars; Windows
    // and Linux taskbars get the coloured app icon, which reads on either.
    #[cfg(target_os = "macos")]
    let tray = TrayIconBuilder::with_id("tray")
        .icon_templated(tauri::image::Image::from_bytes(include_bytes!("../icons/tray.png"))?);
    #[cfg(not(target_os = "macos"))]
    let tray = TrayIconBuilder::with_id("tray").icon(tauri::image::Image::from_bytes(include_bytes!("../icons/64x64.png"))?);

    tray.tooltip("Therapysts Desk")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_main(app),
            "update" => {
                let app = app.clone();
                tauri::async_runtime::spawn(async move { check_for_update(&app, true).await });
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                show_main(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(MAIN) {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/// Downloads and installs a new version of the app, then offers a restart.
/// `asked`: the person chose "Check for updates", so say what happened either way.
async fn check_for_update(app: &AppHandle, asked: bool) {
    let found = match app.updater() {
        Ok(updater) => updater.check().await,
        Err(e) => Err(e),
    };
    match found {
        Ok(Some(update)) => {
            let version = update.version.clone();
            if let Err(e) = update.download_and_install(|_, _| {}, || {}).await {
                if asked {
                    tell(app, "Update failed", &format!("The update could not be installed: {e}"), MessageDialogKind::Error);
                }
                return;
            }
            let app_for_restart = app.clone();
            app.dialog()
                .message(format!("Therapysts Desk {version} is installed. Restart now to start using it?"))
                .title("Update ready")
                .buttons(MessageDialogButtons::OkCancelCustom("Restart now".into(), "Later".into()))
                .show(move |restart| {
                    if restart {
                        app_for_restart.restart();
                    }
                });
        }
        Ok(None) => {
            if asked {
                let v = app.package_info().version.to_string();
                tell(app, "No update", &format!("You have the latest version ({v})."), MessageDialogKind::Info);
            }
        }
        Err(e) => {
            if asked {
                tell(app, "Could not check", &format!("Could not check for updates: {e}"), MessageDialogKind::Error);
            }
        }
    }
}

fn tell(app: &AppHandle, title: &str, message: &str, kind: MessageDialogKind) {
    app.dialog().message(message).title(title).kind(kind).show(|_| {});
}
