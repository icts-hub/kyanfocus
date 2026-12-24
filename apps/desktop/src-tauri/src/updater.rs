use crate::monitor::GuardState;
use serde::{Deserialize, Serialize};
use tauri::AppHandle;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SafeRestartReport {
    pub hosts_restored: bool,
    pub lock_cleared: bool,
    pub message: String,
}

/// Mandatory pre-OTA restart teardown hook:
/// Guarantees monitor thread shutdown, Screen Time lock release, and clean hosts restoration
/// BEFORE `tauri-plugin-updater` + `tauri-plugin-process` relaunches the binary.
pub fn prepare_safe_ota_restart(app: &AppHandle, guard: &GuardState) -> SafeRestartReport {
    let snap = guard.stop_and_cleanup(Some(app));
    SafeRestartReport {
        hosts_restored: !snap.hosts_active,
        lock_cleared: snap.stage == "idle",
        message: format!("更新前安全钩子已执行：{}", snap.hosts_message),
    }
}
