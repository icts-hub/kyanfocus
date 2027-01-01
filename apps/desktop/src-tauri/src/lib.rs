mod ai_bridge;
mod hosts_guard;
mod monitor;
mod smtc;
mod updater;
mod win11_native;

use ai_bridge::ScreenCapturePayload;
use hosts_guard::HostsGuardResult;
use monitor::{ForegroundWindowInfo, GuardConfig, GuardSnapshot, GuardState, RunningWindowApp};
use smtc::SmtcStatus;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, Position, Size, State,
    WebviewWindow, WindowEvent,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use updater::SafeRestartReport;
use win11_native::{AutostartStatus, WindowStateSnapshot};

#[derive(Default)]
struct WindowModeState {
    always_on_top: AtomicBool,
}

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
    win11_native::apply_win11_surface(&window, dark);
    Ok(())
}

#[tauri::command]
fn set_window_topmost(
    window: WebviewWindow,
    mode: State<'_, WindowModeState>,
    topmost: bool,
) -> Result<(), String> {
    window
        .set_always_on_top(topmost)
        .map_err(|e| e.to_string())?;
    mode.always_on_top.store(topmost, Ordering::Relaxed);
    Ok(())
}

fn build_window_state(window: &WebviewWindow, mode: Option<&WindowModeState>) -> WindowStateSnapshot {
    WindowStateSnapshot {
        is_maximized: window.is_maximized().unwrap_or(false),
        is_fullscreen: window.is_fullscreen().unwrap_or(false),
        is_always_on_top: mode
            .map(|m| m.always_on_top.load(Ordering::Relaxed))
            .unwrap_or(false),
    }
}

#[tauri::command]
fn get_window_state(
    window: WebviewWindow,
    mode: State<'_, WindowModeState>,
) -> WindowStateSnapshot {
    build_window_state(&window, Some(&mode))
}

#[tauri::command]
fn toggle_window_maximize(
    window: WebviewWindow,
    mode: State<'_, WindowModeState>,
) -> Result<WindowStateSnapshot, String> {
    if window.is_fullscreen().unwrap_or(false) {
        let _ = window.set_fullscreen(false);
    }
    if window.is_maximized().unwrap_or(false) {
        window.unmaximize().map_err(|e| e.to_string())?;
    } else {
        window.maximize().map_err(|e| e.to_string())?;
    }
    win11_native::sync_win11_corners(&window);
    Ok(build_window_state(&window, Some(&mode)))
}

#[tauri::command]
fn toggle_window_fullscreen(
    window: WebviewWindow,
    mode: State<'_, WindowModeState>,
) -> Result<WindowStateSnapshot, String> {
    let currently_fs = window.is_fullscreen().unwrap_or(false);
    if !currently_fs && window.is_maximized().unwrap_or(false) {
        let _ = window.unmaximize();
    }
    window
        .set_fullscreen(!currently_fs)
        .map_err(|e| e.to_string())?;
    win11_native::sync_win11_corners(&window);
    Ok(build_window_state(&window, Some(&mode)))
}

#[tauri::command]
fn set_window_fullscreen(
    window: WebviewWindow,
    mode: State<'_, WindowModeState>,
    fullscreen: bool,
) -> Result<WindowStateSnapshot, String> {
    if fullscreen && window.is_maximized().unwrap_or(false) {
        let _ = window.unmaximize();
    }
    window
        .set_fullscreen(fullscreen)
        .map_err(|e| e.to_string())?;
    win11_native::sync_win11_corners(&window);
    Ok(build_window_state(&window, Some(&mode)))
}

#[tauri::command]
fn set_window_mini_mode(
    window: WebviewWindow,
    mode: State<'_, WindowModeState>,
    mini: bool,
) -> Result<WindowStateSnapshot, String> {
    if mini {
        let _ = window.set_fullscreen(false);
        let _ = window.unmaximize();
        let _ = window.set_min_size(Some(Size::Logical(LogicalSize::new(340.0, 56.0))));
        let _ = window.set_size(Size::Logical(LogicalSize::new(456.0, 68.0)));
        let _ = window.set_always_on_top(true);
        mode.always_on_top.store(true, Ordering::Relaxed);
        if let Ok(Some(mon)) = window.current_monitor() {
            let mon_size = mon.size();
            let scale = mon.scale_factor();
            let w_px = (456.0 * scale) as i32;
            let x = ((mon_size.width as i32) - w_px) / 2;
            let y = (16.0 * scale) as i32;
            let _ = window.set_position(Position::Physical(PhysicalPosition::new(x.max(0), y)));
        }
    } else {
        let _ = window.set_always_on_top(false);
        mode.always_on_top.store(false, Ordering::Relaxed);
        let _ = window.set_min_size(Some(Size::Logical(LogicalSize::new(1020.0, 680.0))));
        let _ = window.set_size(Size::Logical(LogicalSize::new(1240.0, 800.0)));
        let _ = window.center();
    }
    win11_native::sync_win11_corners(&window);
    Ok(build_window_state(&window, Some(&mode)))
}

#[tauri::command]
fn set_taskbar_focus_progress(
    window: WebviewWindow,
    state: String,
    completed: u64,
    total: u64,
) {
    win11_native::set_taskbar_progress(&window, &state, completed, total);
}

#[tauri::command]
fn update_tray_tooltip(app: AppHandle, tooltip: String) {
    if let Some(tray) = app.tray_by_id("kyanfocus-tray") {
        let _ = tray.set_tooltip(Some(tooltip));
    }
}

#[tauri::command]
fn get_autostart_status() -> AutostartStatus {
    win11_native::get_autostart_status()
}

#[tauri::command]
fn set_autostart_enabled(enable: bool) -> Result<AutostartStatus, String> {
    win11_native::set_autostart_enabled(enable)
}

#[tauri::command]
fn send_windows_notification(title: String, body: String) {
    win11_native::send_native_notification(&title, &body);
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
fn list_running_window_apps() -> Vec<RunningWindowApp> {
    monitor::list_running_window_apps()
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
    let show_item = MenuItem::with_id(app, "show", "打开 KyanFocus 主窗口", true, None::<&str>)?;
    let fullscreen_item =
        MenuItem::with_id(app, "fullscreen", "切换全屏显示 (F11)", true, None::<&str>)?;
    let mini_item =
        MenuItem::with_id(app, "mini", "切换桌面悬浮灵动岛 (Alt+M)", true, None::<&str>)?;
    let spotlight_item =
        MenuItem::with_id(app, "spotlight", "Spotlight 命令条 (Alt+Space)", true, None::<&str>)?;
    let snip_item =
        MenuItem::with_id(app, "snip", "框选截屏答疑 (Alt+A)", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "安全退出（自动还原 hosts）", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &show_item,
            &fullscreen_item,
            &mini_item,
            &spotlight_item,
            &snip_item,
            &quit_item,
        ],
    )?;

    let mut builder = TrayIconBuilder::with_id("kyanfocus-tray")
        .menu(&menu)
        .tooltip("KyanFocus · Windows 11 考研专注监督")
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.unminimize();
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
            "fullscreen" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                    let cur_fs = w.is_fullscreen().unwrap_or(false);
                    if !cur_fs && w.is_maximized().unwrap_or(false) {
                        let _ = w.unmaximize();
                    }
                    let _ = w.set_fullscreen(!cur_fs);
                    win11_native::sync_win11_corners(&w);
                    let mode = app.try_state::<WindowModeState>();
                    let _ = w.emit("kyan:window-state", build_window_state(&w, mode.as_deref()));
                }
            }
            "mini" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                    let _ = w.emit("kyan:toggle-mini", ());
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
    let mini_sc = Shortcut::new(Some(Modifiers::ALT), Code::KeyM);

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

    let _ = app
        .global_shortcut()
        .on_shortcut(mini_sc, |app, _sc, event| {
            if event.state == ShortcutState::Pressed {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                    let _ = w.emit("kyan:toggle-mini", ());
                }
            }
        });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(GuardState::default())
        .manage(WindowModeState::default())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .on_window_event(|window, event| match event {
            WindowEvent::Resized(_) => {
                if let Some(w) = window.app_handle().get_webview_window(window.label()) {
                    win11_native::sync_win11_corners(&w);
                    let mode = window.app_handle().try_state::<WindowModeState>();
                    let _ = w.emit("kyan:window-state", build_window_state(&w, mode.as_deref()));
                }
            }
            WindowEvent::CloseRequested { api, .. } => {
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
            _ => {}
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
            get_window_state,
            toggle_window_maximize,
            toggle_window_fullscreen,
            set_window_fullscreen,
            set_window_mini_mode,
            set_taskbar_focus_progress,
            update_tray_tooltip,
            get_autostart_status,
            set_autostart_enabled,
            send_windows_notification,
            start_focus_guard,
            update_focus_guard_config,
            allow_offender_as_study,
            stop_focus_guard,
            get_guard_snapshot,
            get_foreground_window_info,
            list_running_window_apps,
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
