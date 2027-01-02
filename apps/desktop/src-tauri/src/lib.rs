mod ai_bridge;
mod clipboard_watch;
mod hosts_guard;
mod monitor;
mod smtc;
mod updater;
mod win11_native;
mod workspace_launcher;

use ai_bridge::ScreenCapturePayload;
use clipboard_watch::{ClipboardImageEvent, ClipboardWatchState};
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
use updater::{NativeOtaManifestResult, SafeRestartReport};
use win11_native::{AutostartStatus, WindowStateSnapshot};
use workspace_launcher::WorkspaceLaunchResult;

#[derive(Default)]
struct WindowModeState {
    always_on_top: AtomicBool,
}

#[tauri::command]
async fn get_smtc_status() -> SmtcStatus {
    tauri::async_runtime::spawn_blocking(smtc::query_smtc_status)
        .await
        .unwrap_or(SmtcStatus {
            available: false,
            is_playing: false,
            title: String::new(),
            artist: String::new(),
            source_app: String::new(),
        })
}

#[tauri::command]
async fn smtc_media_action(action: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || smtc::perform_smtc_action(&action))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn set_window_vibrancy_mode(window: WebviewWindow, dark: bool) -> Result<(), String> {
    win11_native::apply_win11_surface(&window, dark);
    Ok(())
}

#[tauri::command]
async fn set_window_topmost(
    app: AppHandle,
    window: WebviewWindow,
    topmost: bool,
) -> Result<(), String> {
    window
        .set_always_on_top(topmost)
        .map_err(|e| e.to_string())?;
    if let Some(mode) = app.try_state::<WindowModeState>() {
        mode.always_on_top.store(topmost, Ordering::Relaxed);
    }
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
async fn get_window_state(app: AppHandle, window: WebviewWindow) -> WindowStateSnapshot {
    let mode = app.try_state::<WindowModeState>();
    build_window_state(&window, mode.as_deref())
}

#[tauri::command]
async fn toggle_window_maximize(
    app: AppHandle,
    window: WebviewWindow,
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
    let mode = app.try_state::<WindowModeState>();
    Ok(build_window_state(&window, mode.as_deref()))
}

#[tauri::command]
async fn toggle_window_fullscreen(
    app: AppHandle,
    window: WebviewWindow,
) -> Result<WindowStateSnapshot, String> {
    let currently_fs = window.is_fullscreen().unwrap_or(false);
    if !currently_fs && window.is_maximized().unwrap_or(false) {
        let _ = window.unmaximize();
    }
    window
        .set_fullscreen(!currently_fs)
        .map_err(|e| e.to_string())?;
    win11_native::sync_win11_corners(&window);
    let mode = app.try_state::<WindowModeState>();
    Ok(build_window_state(&window, mode.as_deref()))
}

#[tauri::command]
async fn set_window_fullscreen(
    app: AppHandle,
    window: WebviewWindow,
    fullscreen: bool,
) -> Result<WindowStateSnapshot, String> {
    if fullscreen && window.is_maximized().unwrap_or(false) {
        let _ = window.unmaximize();
    }
    window
        .set_fullscreen(fullscreen)
        .map_err(|e| e.to_string())?;
    win11_native::sync_win11_corners(&window);
    let mode = app.try_state::<WindowModeState>();
    Ok(build_window_state(&window, mode.as_deref()))
}

#[tauri::command]
async fn set_window_mini_mode(
    app: AppHandle,
    window: WebviewWindow,
    mini: bool,
) -> Result<WindowStateSnapshot, String> {
    let mode = app.try_state::<WindowModeState>();
    if mini {
        let _ = window.set_fullscreen(false);
        let _ = window.unmaximize();
        let _ = window.set_min_size(Some(Size::Logical(LogicalSize::new(340.0, 56.0))));
        let _ = window.set_size(Size::Logical(LogicalSize::new(456.0, 68.0)));
        let _ = window.set_always_on_top(true);
        if let Some(ref m) = mode {
            m.always_on_top.store(true, Ordering::Relaxed);
        }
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
        if let Some(ref m) = mode {
            m.always_on_top.store(false, Ordering::Relaxed);
        }
        let _ = window.set_min_size(Some(Size::Logical(LogicalSize::new(1020.0, 680.0))));
        let _ = window.set_size(Size::Logical(LogicalSize::new(1240.0, 800.0)));
        let _ = window.center();
    }
    win11_native::sync_win11_corners(&window);
    Ok(build_window_state(&window, mode.as_deref()))
}

#[tauri::command]
async fn set_taskbar_focus_progress(
    window: WebviewWindow,
    state: String,
    completed: u64,
    total: u64,
) {
    win11_native::set_taskbar_progress(&window, &state, completed, total);
}

#[tauri::command]
async fn update_tray_tooltip(app: AppHandle, tooltip: String) {
    if let Some(tray) = app.tray_by_id("kyanfocus-tray") {
        let _ = tray.set_tooltip(Some(tooltip));
    }
}

#[tauri::command]
async fn get_autostart_status() -> AutostartStatus {
    tauri::async_runtime::spawn_blocking(win11_native::get_autostart_status)
        .await
        .unwrap_or_else(|_| win11_native::get_autostart_status())
}

#[tauri::command]
async fn set_autostart_enabled(enable: bool) -> Result<AutostartStatus, String> {
    tauri::async_runtime::spawn_blocking(move || win11_native::set_autostart_enabled(enable))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn send_windows_notification(title: String, body: String) {
    win11_native::send_native_notification(&title, &body);
}

// ── v2.0: Independent Always-On-Top Floating Dynamic Island Window ──────────────

fn position_island_top_center(island: &WebviewWindow, width: f64, height: f64) {
    let w = width.clamp(210.0, 520.0);
    let h = height.clamp(48.0, 320.0);
    let monitor = island
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| island.primary_monitor().ok().flatten());
    if let Some(mon) = monitor {
        let mon_size = mon.size();
        let mon_pos = mon.position();
        let scale = mon.scale_factor();
        let w_px = (w * scale).round() as i32;
        let h_px = (h * scale).round() as i32;
        let x = mon_pos.x + ((mon_size.width as i32) - w_px) / 2;
        let y = mon_pos.y + (6.0 * scale).round() as i32;
        if !win11_native::position_island_atomic(island, x, y, w_px, h_px) {
            let _ = island.set_size(Size::Logical(LogicalSize::new(w, h)));
            let _ = island.set_position(Position::Physical(PhysicalPosition::new(x, y)));
        }
    } else {
        let _ = island.set_size(Size::Logical(LogicalSize::new(w, h)));
    }
    win11_native::apply_island_surface(island);
}

#[tauri::command]
async fn set_island_layout(
    app: AppHandle,
    width: f64,
    height: f64,
    visible: bool,
    focus: Option<bool>,
) -> bool {
    if let Some(island) = app.get_webview_window("island") {
        if !visible {
            let _ = island.hide();
            return false;
        }
        position_island_top_center(&island, width, height);
        if !island.is_visible().unwrap_or(false) {
            let _ = island.set_always_on_top(true);
            let _ = island.show();
        }
        if focus.unwrap_or(false) {
            let _ = island.set_focus();
        }
        return true;
    }
    false
}

#[tauri::command]
async fn toggle_island_visible(app: AppHandle) -> bool {
    if let Some(island) = app.get_webview_window("island") {
        let cur = island.is_visible().unwrap_or(false);
        if cur {
            let _ = island.hide();
            let _ = app.emit_to("island", "kyan:island-pinned", false);
            return false;
        } else {
            let _ = island.set_always_on_top(true);
            let _ = island.show();
            win11_native::apply_island_surface(&island);
            let _ = app.emit_to("island", "kyan:island-pinned", true);
            return true;
        }
    }
    false
}

#[tauri::command]
async fn show_main_window(app: AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

#[tauri::command]
async fn emit_island_state(app: AppHandle, payload: serde_json::Value) {
    let _ = app.emit_to("island", "kyan:island-state", payload);
}

#[tauri::command]
async fn emit_island_action(app: AppHandle, action: serde_json::Value) {
    let _ = app.emit_to("main", "kyan:island-action", action);
}

// ── v2.0: Win11 Native Clipboard Screenshot Watcher ─────────────────────────────

#[tauri::command]
fn set_clipboard_watch_enabled(watch: State<'_, ClipboardWatchState>, enabled: bool) -> bool {
    watch.set_enabled(enabled)
}

#[tauri::command]
fn get_clipboard_watch_enabled(watch: State<'_, ClipboardWatchState>) -> bool {
    watch.is_enabled()
}

#[tauri::command]
async fn read_clipboard_image_now() -> Result<Option<ClipboardImageEvent>, String> {
    tauri::async_runtime::spawn_blocking(clipboard_watch::read_clipboard_image_png)
        .await
        .map_err(|e| e.to_string())?
}

// ── v2.0: Task Workspace Launcher (PDF / Video / App / URL + Win11 Split Snap) ──

#[tauri::command]
async fn pick_local_resource(mode: String) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || workspace_launcher::pick_local_resource(&mode))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn launch_study_workspace(
    app: AppHandle,
    targets: Vec<String>,
    minimize_main: Option<bool>,
) -> WorkspaceLaunchResult {
    let min = minimize_main.unwrap_or(true);
    tauri::async_runtime::spawn_blocking(move || {
        workspace_launcher::launch_study_workspace(&app, &targets, min)
    })
    .await
    .unwrap_or_else(|e| WorkspaceLaunchResult {
        opened_count: 0,
        failed_targets: vec![],
        message: format!("启动失败：{e}"),
    })
}

#[tauri::command]
async fn snap_foreground_window(side: String) -> bool {
    tauri::async_runtime::spawn_blocking(move || workspace_launcher::snap_foreground_window(&side))
        .await
        .unwrap_or(false)
}

// ── Phase 2: Win32 Focus Supervision + Safe Hosts Guard ─────────────────────────

#[tauri::command]
async fn start_focus_guard(app: AppHandle, config: GuardConfig) -> GuardSnapshot {
    let guard = app.state::<GuardState>();
    guard.start(app.clone(), config)
}

#[tauri::command]
async fn update_focus_guard_config(app: AppHandle, config: GuardConfig) -> GuardSnapshot {
    let guard = app.state::<GuardState>();
    guard.update_live_config(&app, config)
}

#[tauri::command]
async fn allow_offender_as_study(
    app: AppHandle,
    process_name: Option<String>,
    window_title: Option<String>,
) -> GuardSnapshot {
    let guard = app.state::<GuardState>();
    guard.allow_offender_as_study(&app, process_name, window_title)
}

#[tauri::command]
async fn stop_focus_guard(app: AppHandle) -> GuardSnapshot {
    let guard = app.state::<GuardState>();
    guard.stop_and_cleanup(Some(&app))
}

#[tauri::command]
fn get_guard_snapshot(guard: State<'_, GuardState>) -> GuardSnapshot {
    guard.current_snapshot()
}

#[tauri::command]
async fn get_foreground_window_info() -> ForegroundWindowInfo {
    tauri::async_runtime::spawn_blocking(monitor::query_foreground_window)
        .await
        .unwrap_or(ForegroundWindowInfo {
            process_name: String::new(),
            window_title: String::new(),
            pid: 0,
        })
}

#[tauri::command]
async fn list_running_window_apps() -> Vec<RunningWindowApp> {
    tauri::async_runtime::spawn_blocking(monitor::list_running_window_apps)
        .await
        .unwrap_or_default()
}

#[tauri::command]
async fn resume_from_lock(app: AppHandle) -> GuardSnapshot {
    let guard = app.state::<GuardState>();
    guard.resume_from_lock(&app)
}

#[tauri::command]
async fn unlock_with_abandon_reason(
    app: AppHandle,
    reason: String,
) -> Result<GuardSnapshot, String> {
    let guard = app.state::<GuardState>();
    guard.unlock_with_abandon_reason(&app, &reason)
}

#[tauri::command]
async fn trigger_guard_simulation(
    app: AppHandle,
    stage: String,
    offender_process: Option<String>,
    offender_title: Option<String>,
) -> GuardSnapshot {
    let guard = app.state::<GuardState>();
    guard.simulate_stage(
        &app,
        &stage,
        offender_process.unwrap_or_else(|| "msedge.exe".to_string()),
        offender_title.unwrap_or_else(|| "哔哩哔哩 (゜-゜)つロ 干杯~-bilibili".to_string()),
    )
}

#[tauri::command]
async fn restore_hosts_guard() -> HostsGuardResult {
    tauri::async_runtime::spawn_blocking(hosts_guard::restore_hosts_clean)
        .await
        .unwrap_or(HostsGuardResult {
            active: false,
            applied_domains: Vec::new(),
            needs_admin_elevation: false,
            message: "hosts 还原失败".to_string(),
        })
}

// ── Phase 2: Alt+A Screen Capture & 2-Step Zero-Cost Web AI Clipboard Relay ─────

#[tauri::command]
async fn capture_screen_for_snip() -> Result<ScreenCapturePayload, String> {
    tauri::async_runtime::spawn_blocking(ai_bridge::capture_primary_screen_png)
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn copy_image_to_clipboard(data_url: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || ai_bridge::copy_png_to_clipboard(&data_url))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn copy_text_to_clipboard(text: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || ai_bridge::copy_text_to_clipboard(&text))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn open_web_ai_url(url: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || ai_bridge::open_external_url(&url))
        .await
        .map_err(|e| e.to_string())?
}

// ── Phase 2: Pre-OTA Safe Restart Hook (Guarantees Hosts & Lock Teardown) ───────

#[tauri::command]
async fn prepare_safe_ota_restart(app: AppHandle) -> SafeRestartReport {
    let guard = app.state::<GuardState>();
    updater::prepare_safe_ota_restart(&app, &guard)
}

#[tauri::command]
async fn get_system_proxy_url() -> Option<String> {
    tauri::async_runtime::spawn_blocking(win11_native::get_windows_system_proxy)
        .await
        .ok()
        .flatten()
}

#[tauri::command]
async fn fetch_ota_manifest_native(
    mirror_prefix: Option<String>,
) -> Result<NativeOtaManifestResult, String> {
    tauri::async_runtime::spawn_blocking(move || updater::fetch_ota_manifest_native(mirror_prefix))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn download_and_launch_installer_native(
    app: AppHandle,
    raw_installer_url: String,
    mirror_prefix: Option<String>,
) -> Result<String, String> {
    if let Some(guard) = app.try_state::<GuardState>() {
        let _ = updater::prepare_safe_ota_restart(&app, &guard);
    }
    let app_clone = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        updater::download_and_launch_installer_after_teardown(
            &app_clone,
            &raw_installer_url,
            mirror_prefix,
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let show_item = MenuItem::with_id(app, "show", "打开主窗口", true, None::<&str>)?;
    let island_item =
        MenuItem::with_id(app, "toggle_island", "显示 / 隐藏顶部灵动岛 (Alt+M)", true, None::<&str>)?;
    let focus_item =
        MenuItem::with_id(app, "toggle_focus", "开始 / 暂停当前专注", true, None::<&str>)?;
    let drill_item =
        MenuItem::with_id(app, "quick_drill", "立即抽背 1 道错题 / 公式 (Alt+R)", true, None::<&str>)?;
    let clip_ai_item =
        MenuItem::with_id(app, "clip_ai", "剪贴板截图 → AI 拆解", true, None::<&str>)?;
    let spotlight_item =
        MenuItem::with_id(app, "spotlight", "命令条 (Alt+Space)", true, None::<&str>)?;
    let fullscreen_item =
        MenuItem::with_id(app, "fullscreen", "切换全屏 (F11)", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "安全退出（还原 hosts）", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &island_item,
            &focus_item,
            &drill_item,
            &clip_ai_item,
            &show_item,
            &spotlight_item,
            &fullscreen_item,
            &quit_item,
        ],
    )?;

    let mut builder = TrayIconBuilder::with_id("kyanfocus-tray")
        .menu(&menu)
        .tooltip("KyanFocus · Windows 11")
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.unminimize();
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
            "toggle_island" => {
                if let Some(island) = app.get_webview_window("island") {
                    if island.is_visible().unwrap_or(false) {
                        let _ = island.hide();
                        let _ = app.emit_to("island", "kyan:island-pinned", false);
                    } else {
                        let _ = island.set_always_on_top(true);
                        let _ = island.show();
                        win11_native::apply_island_surface(&island);
                        let _ = app.emit_to("island", "kyan:island-pinned", true);
                    }
                }
            }
            "toggle_focus" => {
                let _ = app.emit_to(
                    "main",
                    "kyan:island-action",
                    serde_json::json!({ "type": "toggle_focus" }),
                );
                if let Some(island) = app.get_webview_window("island") {
                    let _ = island.show();
                }
            }
            "quick_drill" => {
                if let Some(island) = app.get_webview_window("island") {
                    let _ = island.show();
                }
                let _ = app.emit_to(
                    "main",
                    "kyan:island-action",
                    serde_json::json!({ "type": "trigger_drill" }),
                );
            }
            "clip_ai" => {
                if let Ok(Some(img)) = clipboard_watch::read_clipboard_image_png() {
                    if let Some(island) = app.get_webview_window("island") {
                        let _ = island.show();
                    }
                    let _ = app.emit("kyan:clipboard-image", &img);
                } else if let Some(w) = app.get_webview_window("main") {
                    let _ = w.emit("kyan:trigger-snip", ());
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
            "spotlight" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                    let _ = w.emit("kyan:open-spotlight", ());
                }
            }
            "quit" => {
                if let Some(guard) = app.try_state::<GuardState>() {
                    if guard.is_locked() {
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
    let island_sc = Shortcut::new(Some(Modifiers::ALT), Code::KeyM);
    let drill_sc = Shortcut::new(Some(Modifiers::ALT), Code::KeyR);
    let thought_sc = Shortcut::new(Some(Modifiers::ALT), Code::KeyT);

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
                let _ = app.emit("kyan:relay-prompt", ());
            }
        });

    let _ = app
        .global_shortcut()
        .on_shortcut(island_sc, |app, _sc, event| {
            if event.state == ShortcutState::Pressed {
                if let Some(island) = app.get_webview_window("island") {
                    if island.is_visible().unwrap_or(false) {
                        let _ = island.hide();
                        let _ = app.emit_to("island", "kyan:island-pinned", false);
                    } else {
                        let _ = island.set_always_on_top(true);
                        let _ = island.show();
                        win11_native::apply_island_surface(&island);
                        let _ = app.emit_to("island", "kyan:island-pinned", true);
                    }
                }
            }
        });

    let _ = app
        .global_shortcut()
        .on_shortcut(drill_sc, |app, _sc, event| {
            if event.state == ShortcutState::Pressed {
                if let Some(island) = app.get_webview_window("island") {
                    let _ = island.show();
                }
                let _ = app.emit_to(
                    "main",
                    "kyan:island-action",
                    serde_json::json!({ "type": "trigger_drill" }),
                );
            }
        });

    let _ = app
        .global_shortcut()
        .on_shortcut(thought_sc, |app, _sc, event| {
            if event.state == ShortcutState::Pressed {
                if let Some(island) = app.get_webview_window("island") {
                    let _ = island.show();
                    let _ = island.set_focus();
                }
                let _ = app.emit_to("island", "kyan:island-open-thought", ());
            }
        });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(GuardState::default())
        .manage(WindowModeState::default())
        .manage(ClipboardWatchState::default())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .on_window_event(|window, event| match event {
            WindowEvent::Resized(_) => {
                if window.label() != "main" {
                    return;
                }
                if let Some(w) = window.app_handle().get_webview_window("main") {
                    win11_native::sync_win11_corners(&w);
                    let mode = window.app_handle().try_state::<WindowModeState>();
                    let _ = w.emit("kyan:window-state", build_window_state(&w, mode.as_deref()));
                }
            }
            WindowEvent::CloseRequested { api, .. } => {
                if window.label() == "island" {
                    api.prevent_close();
                    let _ = window.hide();
                    return;
                }
                let app = window.app_handle();
                if let Some(guard) = app.try_state::<GuardState>() {
                    if guard.is_locked() {
                        api.prevent_close();
                        let _ = window.set_always_on_top(true);
                        let _ = window.set_focus();
                        let _ = window.emit("guard://alt-f4-blocked", ());
                        return;
                    }
                }
                api.prevent_close();
                let _ = window.hide();
            }
            _ => {}
        })
        .setup(|app| {
            let _ = hosts_guard::recover_stale_hosts_on_startup();

            if let Some(window) = app.get_webview_window("main") {
                win11_native::apply_win11_surface(&window, false);
            }
            if let Some(island) = app.get_webview_window("island") {
                position_island_top_center(&island, 260.0, 64.0);
                let _ = island.set_always_on_top(true);
                let _ = island.hide();
            }
            if let Some(watch) = app.try_state::<ClipboardWatchState>() {
                watch.start(app.handle().clone());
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
            set_island_layout,
            toggle_island_visible,
            show_main_window,
            emit_island_state,
            emit_island_action,
            set_clipboard_watch_enabled,
            get_clipboard_watch_enabled,
            read_clipboard_image_now,
            pick_local_resource,
            launch_study_workspace,
            snap_foreground_window,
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
            prepare_safe_ota_restart,
            get_system_proxy_url,
            fetch_ota_manifest_native,
            download_and_launch_installer_native
        ])
        .run(tauri::generate_context!())
        .expect("error while running KyanFocus desktop application");
}
