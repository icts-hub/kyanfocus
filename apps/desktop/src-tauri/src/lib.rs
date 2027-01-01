mod ai_bridge;
mod hosts_guard;
mod monitor;
mod smtc;
mod updater;

use ai_bridge::ScreenCapturePayload;
use hosts_guard::HostsGuardResult;
use monitor::{ForegroundWindowInfo, GuardConfig, GuardSnapshot, GuardState};
use smtc::SmtcStatus;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WebviewWindow, WindowEvent,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use updater::SafeRestartReport;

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

// ── Phase 2: Win32 Focus Supervision + Safe Hosts Guard ─────────────────────────

#[tauri::command]
fn start_focus_guard(
    app: AppHandle,
    guard: State<'_, GuardState>,
    config: GuardConfig,
) -> GuardSnapshot {
    guard.start(app, config)
}

#[tauri::command]
fn update_focus_guard_config(
    app: AppHandle,
    guard: State<'_, GuardState>,
    config: GuardConfig,
) -> GuardSnapshot {
    guard.update_live_config(&app, config)
}

#[tauri::command]
fn allow_offender_as_study(
    app: AppHandle,
    guard: State<'_, GuardState>,
    process_name: Option<String>,
    window_title: Option<String>,
) -> GuardSnapshot {
    guard.allow_offender_as_study(&app, process_name, window_title)
}

#[tauri::command]
fn stop_focus_guard(app: AppHandle, guard: State<'_, GuardState>) -> GuardSnapshot {
    guard.stop_and_cleanup(Some(&app))
}

#[tauri::command]
fn get_guard_snapshot(guard: State<'_, GuardState>) -> GuardSnapshot {
    guard.current_snapshot()
}

#[tauri::command]
fn get_foreground_window_info() -> ForegroundWindowInfo {
    monitor::query_foreground_window()
}

#[tauri::command]
fn resume_from_lock(app: AppHandle, guard: State<'_, GuardState>) -> GuardSnapshot {
    guard.resume_from_lock(&app)
}

#[tauri::command]
fn unlock_with_abandon_reason(
    app: AppHandle,
    guard: State<'_, GuardState>,
    reason: String,
) -> Result<GuardSnapshot, String> {
    guard.unlock_with_abandon_reason(&app, &reason)
}

#[tauri::command]
fn trigger_guard_simulation(
    app: AppHandle,
    guard: State<'_, GuardState>,
    stage: String,
    offender_process: Option<String>,
    offender_title: Option<String>,
) -> GuardSnapshot {
    guard.simulate_stage(
        &app,
        &stage,
        offender_process.unwrap_or_else(|| "msedge.exe".to_string()),
        offender_title.unwrap_or_else(|| "哔哩哔哩 (゜-゜)つロ 干杯~-bilibili".to_string()),
    )
}

#[tauri::command]
fn restore_hosts_guard() -> HostsGuardResult {
    hosts_guard::restore_hosts_clean()
}

// ── Phase 2: Alt+A Screen Capture & 2-Step Zero-Cost Web AI Clipboard Relay ─────

#[tauri::command]
fn capture_screen_for_snip() -> Result<ScreenCapturePayload, String> {
    ai_bridge::capture_primary_screen_png()
}

#[tauri::command]
fn copy_image_to_clipboard(data_url: String) -> Result<bool, String> {
    ai_bridge::copy_png_to_clipboard(&data_url)
}

#[tauri::command]
fn copy_text_to_clipboard(text: String) -> Result<bool, String> {
    ai_bridge::copy_text_to_clipboard(&text)
}

#[tauri::command]
fn open_web_ai_url(url: String) -> Result<bool, String> {
    ai_bridge::open_external_url(&url)
}

// ── Phase 2: Pre-OTA Safe Restart Hook (Guarantees Hosts & Lock Teardown) ───────

#[tauri::command]
fn prepare_safe_ota_restart(
    app: AppHandle,
    guard: State<'_, GuardState>,
) -> SafeRestartReport {
    updater::prepare_safe_ota_restart(&app, &guard)
}

fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let show_item = MenuItem::with_id(app, "show", "打开 KyanFocus", true, None::<&str>)?;
    let spotlight_item =
        MenuItem::with_id(app, "spotlight", "Spotlight 命令条 (Alt+Space)", true, None::<&str>)?;
    let snip_item =
        MenuItem::with_id(app, "snip", "框选截屏答疑 (Alt+A)", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "安全退出（自动还原 hosts）", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show_item, &spotlight_item, &snip_item, &quit_item])?;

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
            "snip" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                    let _ = w.emit("kyan:trigger-snip", ());
                }
            }
            "quit" => {
                if let Some(guard) = app.try_state::<GuardState>() {
                    if guard.is_locked() {
                        // Refuse casual tray quit while Screen Time lock is active
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                        return;
                    }
                    let _ = guard.stop_and_cleanup(Some(app));
                } else {
                    let _ = hosts_guard::restore_hosts_clean();
                }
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

fn setup_global_shortcuts(app: &AppHandle) {
    let spotlight_sc = Shortcut::new(Some(Modifiers::ALT), Code::Space);
    let snip_sc = Shortcut::new(Some(Modifiers::ALT), Code::KeyA);
    let prompt_relay_sc = Shortcut::new(Some(Modifiers::ALT), Code::KeyV);

    let _ = app
        .global_shortcut()
        .on_shortcut(spotlight_sc, |app, _sc, event| {
            if event.state == ShortcutState::Pressed {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                    let _ = w.emit("kyan:open-spotlight", ());
                }
            }
        });

    let _ = app
        .global_shortcut()
        .on_shortcut(snip_sc, |app, _sc, event| {
            if event.state == ShortcutState::Pressed {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.emit("kyan:trigger-snip", ());
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
        });

    let _ = app
        .global_shortcut()
        .on_shortcut(prompt_relay_sc, |app, _sc, event| {
            if event.state == ShortcutState::Pressed {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.emit("kyan:relay-prompt", ());
                }
            }
        });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(GuardState::default())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let app = window.app_handle();
                if let Some(guard) = app.try_state::<GuardState>() {
                    if guard.is_locked() {
                        // Intercept casual Alt+F4 during active Screen Time lock!
                        api.prevent_close();
                        let _ = window.set_always_on_top(true);
                        let _ = window.set_focus();
                        let _ = window.emit("guard://alt-f4-blocked", ());
                        return;
                    }
                }
                // Tray-resident close hides to system tray cleanly
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .setup(|app| {
            // Startup crash-recovery: guarantee no orphaned hosts entries remain after a crash
            let _ = hosts_guard::recover_stale_hosts_on_startup();

            if let Some(window) = app.get_webview_window("main") {
                let _ = set_window_vibrancy_mode(window, false);
            }
            let _ = setup_tray(app.handle());
            setup_global_shortcuts(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_smtc_status,
            smtc_media_action,
            set_window_vibrancy_mode,
            set_window_topmost,
            start_focus_guard,
            update_focus_guard_config,
            allow_offender_as_study,
            stop_focus_guard,
            get_guard_snapshot,
            get_foreground_window_info,
            resume_from_lock,
            unlock_with_abandon_reason,
            trigger_guard_simulation,
            restore_hosts_guard,
            capture_screen_for_snip,
            copy_image_to_clipboard,
            copy_text_to_clipboard,
            open_web_ai_url,
            prepare_safe_ota_restart
        ])
        .run(tauri::generate_context!())
        .expect("error while running KyanFocus desktop application");
}
