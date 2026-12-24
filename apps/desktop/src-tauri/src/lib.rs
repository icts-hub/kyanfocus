mod smtc;

use smtc::SmtcStatus;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WebviewWindow,
};

#[tauri::command]
fn get_smtc_status() -> SmtcStatus {
    smtc::query_smtc_status()
}

#[tauri::command]
fn smtc_media_action(action: String) -> Result<bool, String> {
    smtc::perform_smtc_action(&action)
}

#[tauri::command]
fn set_window_vibrancy_mode(window: WebviewWindow, dark: bool) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use window_vibrancy::{apply_acrylic, apply_mica};
        if apply_mica(&window, Some(dark)).is_err() {
            let tint = if dark {
                Some((11, 11, 13, 210))
            } else {
                Some((245, 245, 247, 210))
            };
            let _ = apply_acrylic(&window, tint);
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (window, dark);
    }
    Ok(())
}

#[tauri::command]
fn set_window_topmost(window: WebviewWindow, topmost: bool) -> Result<(), String> {
    window
        .set_always_on_top(topmost)
        .map_err(|e| e.to_string())
}

fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let show_item = MenuItem::with_id(app, "show", "打开 KyanFocus", true, None::<&str>)?;
    let spotlight_item =
        MenuItem::with_id(app, "spotlight", "Spotlight 命令条 (Alt+Space)", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "退出 KyanFocus", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show_item, &spotlight_item, &quit_item])?;

    let mut builder = TrayIconBuilder::with_id("kyanfocus-tray")
        .menu(&menu)
        .tooltip("KyanFocus · 2028 西电机电考研")
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
            "spotlight" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                    let _ = w.emit("kyan:open-spotlight", ());
                }
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    builder.build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = set_window_vibrancy_mode(window, false);
            }
            let _ = setup_tray(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_smtc_status,
            smtc_media_action,
            set_window_vibrancy_mode,
            set_window_topmost
        ])
        .run(tauri::generate_context!())
        .expect("error while running KyanFocus desktop application");
}
