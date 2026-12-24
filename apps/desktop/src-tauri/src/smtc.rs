use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SmtcStatus {
    pub available: bool,
    pub is_playing: bool,
    pub title: String,
    pub artist: String,
    pub source_app: String,
}

impl Default for SmtcStatus {
    fn default() -> Self {
        Self {
            available: false,
            is_playing: false,
            title: String::new(),
            artist: String::new(),
            source_app: String::new(),
        }
    }
}

#[cfg(windows)]
pub fn query_smtc_status() -> SmtcStatus {
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSessionManager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus,
    };

    let Ok(op) = GlobalSystemMediaTransportControlsSessionManager::RequestAsync() else {
        return SmtcStatus::default();
    };
    let Ok(manager) = op.get() else {
        return SmtcStatus::default();
    };
    let Ok(session) = manager.GetCurrentSession() else {
        return SmtcStatus::default();
    };

    let source_app = session
        .SourceAppUserModelId()
        .map(|s| s.to_string())
        .unwrap_or_default();

    let is_playing = session
        .GetPlaybackInfo()
        .and_then(|info| info.PlaybackStatus())
        .map(|st| st == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing)
        .unwrap_or(false);

    let (title, artist) = session
        .TryGetMediaPropertiesAsync()
        .ok()
        .and_then(|prop_op| prop_op.get().ok())
        .map(|props| {
            let t = props.Title().map(|s| s.to_string()).unwrap_or_default();
            let a = props.Artist().map(|s| s.to_string()).unwrap_or_default();
            (t, a)
        })
        .unwrap_or_default();

    SmtcStatus {
        available: !title.is_empty() || !source_app.is_empty(),
        is_playing,
        title,
        artist,
        source_app,
    }
}

#[cfg(windows)]
pub fn perform_smtc_action(action: &str) -> Result<bool, String> {
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;

    let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
        .map_err(|e| e.to_string())?
        .get()
        .map_err(|e| e.to_string())?;
    let session = manager
        .GetCurrentSession()
        .map_err(|e| format!("No active SMTC session: {e}"))?;

    let ok = match action {
        "toggle" => session
            .TryTogglePlayPauseAsync()
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?,
        "next" => session
            .TrySkipNextAsync()
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?,
        "prev" => session
            .TrySkipPreviousAsync()
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?,
        other => return Err(format!("Unsupported SMTC action: {other}")),
    };
    Ok(ok)
}

#[cfg(not(windows))]
pub fn query_smtc_status() -> SmtcStatus {
    SmtcStatus::default()
}

#[cfg(not(windows))]
pub fn perform_smtc_action(_action: &str) -> Result<bool, String> {
    Ok(false)
}
