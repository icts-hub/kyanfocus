use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::{Deserialize, Serialize};
use std::io::Cursor;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenCapturePayload {
    pub width: u32,
    pub height: u32,
    pub data_url: String,
}

/// Capture the primary Windows display via Win32 GDI BitBlt into a lossless PNG data URL.
/// Strict LIFO resource release on every handle/DC/bitmap.
#[cfg(target_os = "windows")]
pub fn capture_primary_screen_png() -> Result<ScreenCapturePayload, String> {
    use windows::Win32::Graphics::Gdi::{
        BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC,
        GetDIBits, ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS,
        SRCCOPY,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetDesktopWindow, GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN,
    };

    unsafe {
        let width = GetSystemMetrics(SM_CXSCREEN);
        let height = GetSystemMetrics(SM_CYSCREEN);
        if width <= 0 || height <= 0 {
            return Err("无法获取主显示器分辨率".to_string());
        }

        let hwnd = GetDesktopWindow();
        let hdc_screen = GetDC(hwnd);
        if hdc_screen.is_invalid() {
            return Err("获取屏幕设备上下文失败".to_string());
        }

        let hdc_mem = CreateCompatibleDC(hdc_screen);
        if hdc_mem.is_invalid() {
            ReleaseDC(hwnd, hdc_screen);
            return Err("创建兼容内存 DC 失败".to_string());
        }

        let hbitmap = CreateCompatibleBitmap(hdc_screen, width, height);
        if hbitmap.is_invalid() {
            let _ = DeleteDC(hdc_mem);
            ReleaseDC(hwnd, hdc_screen);
            return Err("创建位图缓冲区失败".to_string());
        }

        let old_obj = SelectObject(hdc_mem, hbitmap);
        let blt_ok = BitBlt(hdc_mem, 0, 0, width, height, hdc_screen, 0, 0, SRCCOPY);

        let mut bmi = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: width,
                biHeight: -height, // top-down DIB
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                biSizeImage: 0,
                biXPelsPerMeter: 0,
                biYPelsPerMeter: 0,
                biClrUsed: 0,
                biClrImportant: 0,
            },
            bmiColors: [Default::default()],
        };

        let mut bgra = vec![0u8; (width as usize) * (height as usize) * 4];
        let lines = if blt_ok.is_ok() {
            GetDIBits(
                hdc_mem,
                hbitmap,
                0,
                height as u32,
                Some(bgra.as_mut_ptr() as *mut _),
                &mut bmi,
                DIB_RGB_COLORS,
            )
        } else {
            0
        };

        // LIFO teardown
        SelectObject(hdc_mem, old_obj);
        let _ = DeleteObject(hbitmap);
        let _ = DeleteDC(hdc_mem);
        ReleaseDC(hwnd, hdc_screen);

        if blt_ok.is_err() || lines == 0 {
            return Err("GDI 截屏读取失败".to_string());
        }

        // Convert BGRA -> RGBA for PNG encoder
        for px in bgra.chunks_exact_mut(4) {
            px.swap(0, 2);
            px[3] = 255;
        }

        let mut png_bytes: Vec<u8> = Vec::with_capacity((width as usize) * (height as usize));
        {
            let mut encoder = png::Encoder::new(&mut png_bytes, width as u32, height as u32);
            encoder.set_color(png::ColorType::Rgba);
            encoder.set_depth(png::BitDepth::Eight);
            encoder.set_compression(png::Compression::Fast);
            let mut writer = encoder
                .write_header()
                .map_err(|e| format!("PNG 编码头写入失败: {}", e))?;
            writer
                .write_image_data(&bgra)
                .map_err(|e| format!("PNG 像素编码失败: {}", e))?;
        }

        let b64 = BASE64.encode(&png_bytes);
        Ok(ScreenCapturePayload {
            width: width as u32,
            height: height as u32,
            data_url: format!("data:image/png;base64,{}", b64),
        })
    }
}

#[cfg(not(target_os = "windows"))]
pub fn capture_primary_screen_png() -> Result<ScreenCapturePayload, String> {
    Err("GDI 截屏仅在 Windows 平台可用".to_string())
}

/// Write a PNG data URL (or raw base64 PNG) directly to Windows Clipboard as CF_DIB
/// so Ctrl+V works natively in ChatGPT / Gemini / DeepSeek / Claude web apps.
#[cfg(target_os = "windows")]
pub fn copy_png_to_clipboard(data_url: &str) -> Result<bool, String> {
    use windows::Win32::Foundation::{HANDLE, HGLOBAL};
    use windows::Win32::Graphics::Gdi::{BITMAPINFOHEADER, BI_RGB};
    use windows::Win32::System::DataExchange::{
        CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData,
    };
    use windows::Win32::System::Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE};

    const CF_DIB: u32 = 8;

    let b64 = data_url
        .split_once("base64,")
        .map(|(_, rest)| rest)
        .unwrap_or(data_url);
    let png_bytes = BASE64
        .decode(b64.trim())
        .map_err(|e| format!("Base64 解码失败: {}", e))?;

    let decoder = png::Decoder::new(Cursor::new(png_bytes));
    let mut reader = decoder
        .read_info()
        .map_err(|e| format!("PNG 头部解析失败: {}", e))?;
    let mut buf = vec![0u8; reader.output_buffer_size()];
    let info = reader
        .next_frame(&mut buf)
        .map_err(|e| format!("PNG 帧读取失败: {}", e))?;
    let bytes = &buf[..info.buffer_size()];
    let width = info.width as usize;
    let height = info.height as usize;

    // Build bottom-up 32-bit BGRA DIB pixel buffer
    let header_size = std::mem::size_of::<BITMAPINFOHEADER>();
    let pixel_size = width * height * 4;
    let total_size = header_size + pixel_size;

    let header = BITMAPINFOHEADER {
        biSize: header_size as u32,
        biWidth: info.width as i32,
        biHeight: info.height as i32, // positive = bottom-up DIB
        biPlanes: 1,
        biBitCount: 32,
        biCompression: BI_RGB.0,
        biSizeImage: pixel_size as u32,
        biXPelsPerMeter: 0,
        biYPelsPerMeter: 0,
        biClrUsed: 0,
        biClrImportant: 0,
    };

    let mut dib = vec![0u8; total_size];
    unsafe {
        std::ptr::copy_nonoverlapping(
            &header as *const BITMAPINFOHEADER as *const u8,
            dib.as_mut_ptr(),
            header_size,
        );
    }

    let stride_src = match info.color_type {
        png::ColorType::Rgba => 4,
        png::ColorType::Rgb => 3,
        png::ColorType::GrayscaleAlpha => 2,
        png::ColorType::Grayscale => 1,
        _ => return Err("不支持的 PNG 色彩格式".to_string()),
    };

    for y in 0..height {
        let dst_y = height - 1 - y;
        for x in 0..width {
            let src_i = (y * width + x) * stride_src;
            let dst_i = header_size + (dst_y * width + x) * 4;
            let (r, g, b, a) = match stride_src {
                4 => (bytes[src_i], bytes[src_i + 1], bytes[src_i + 2], bytes[src_i + 3]),
                3 => (bytes[src_i], bytes[src_i + 1], bytes[src_i + 2], 255),
                2 => (bytes[src_i], bytes[src_i], bytes[src_i], bytes[src_i + 1]),
                _ => (bytes[src_i], bytes[src_i], bytes[src_i], 255),
            };
            dib[dst_i] = b;
            dib[dst_i + 1] = g;
            dib[dst_i + 2] = r;
            dib[dst_i + 3] = a;
        }
    }

    unsafe {
        crate::clipboard_watch::suppress_clipboard_watch_for_ms(2200);
        if OpenClipboard(None).is_err() {
            return Err("无法打开 Windows 剪贴板（可能正被其他进程占用）".to_string());
        }
        let _ = EmptyClipboard();

        let hmem: HGLOBAL = match GlobalAlloc(GMEM_MOVEABLE, total_size) {
            Ok(h) => h,
            Err(e) => {
                let _ = CloseClipboard();
                return Err(format!("剪贴板内存分配失败: {}", e));
            }
        };

        let ptr = GlobalLock(hmem) as *mut u8;
        if ptr.is_null() {
            let _ = CloseClipboard();
            return Err("锁定剪贴板全局内存失败".to_string());
        }
        std::ptr::copy_nonoverlapping(dib.as_ptr(), ptr, total_size);
        let _ = GlobalUnlock(hmem);

        let set_res = SetClipboardData(CF_DIB, HANDLE(hmem.0));
        let _ = CloseClipboard();

        set_res
            .map(|_| true)
            .map_err(|e| format!("写入剪贴板位图失败: {}", e))
    }
}

#[cfg(not(target_os = "windows"))]
pub fn copy_png_to_clipboard(_data_url: &str) -> Result<bool, String> {
    Err("原生 CF_DIB 剪贴板写入仅在 Windows 平台可用".to_string())
}

/// Write UTF-16 text natively to Windows Clipboard (Step 2 of 2-step AI clipboard relay).
#[cfg(target_os = "windows")]
pub fn copy_text_to_clipboard(text: &str) -> Result<bool, String> {
    use windows::Win32::Foundation::{HANDLE, HGLOBAL};
    use windows::Win32::System::DataExchange::{
        CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData,
    };
    use windows::Win32::System::Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE};

    const CF_UNICODETEXT: u32 = 13;

    let mut utf16: Vec<u16> = text.encode_utf16().collect();
    utf16.push(0);
    let byte_len = utf16.len() * 2;

    unsafe {
        crate::clipboard_watch::suppress_clipboard_watch_for_ms(1500);
        if OpenClipboard(None).is_err() {
            return Err("无法打开 Windows 剪贴板".to_string());
        }
        let _ = EmptyClipboard();

        let hmem: HGLOBAL = match GlobalAlloc(GMEM_MOVEABLE, byte_len) {
            Ok(h) => h,
            Err(e) => {
                let _ = CloseClipboard();
                return Err(format!("剪贴板文本内存分配失败: {}", e));
            }
        };

        let ptr = GlobalLock(hmem) as *mut u16;
        if ptr.is_null() {
            let _ = CloseClipboard();
            return Err("锁定文本剪贴板内存失败".to_string());
        }
        std::ptr::copy_nonoverlapping(utf16.as_ptr(), ptr, utf16.len());
        let _ = GlobalUnlock(hmem);

        let set_res = SetClipboardData(CF_UNICODETEXT, HANDLE(hmem.0));
        let _ = CloseClipboard();

        set_res
            .map(|_| true)
            .map_err(|e| format!("写入剪贴板文本失败: {}", e))
    }
}

#[cfg(not(target_os = "windows"))]
pub fn copy_text_to_clipboard(_text: &str) -> Result<bool, String> {
    Err("原生文本剪贴板仅在 Windows 平台可用".to_string())
}

/// Safely open an http/https URL in the user's default browser (e.g., Gemini / ChatGPT / DeepSeek).
pub fn open_external_url(url: &str) -> Result<bool, String> {
    let trimmed = url.trim();
    if !trimmed.starts_with("https://") && !trimmed.starts_with("http://") {
        return Err("仅允许打开 http:// 或 https:// 网页端 AI 地址".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        use windows::core::PCWSTR;
        use windows::Win32::UI::Shell::ShellExecuteW;
        use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

        let op: Vec<u16> = "open\0".encode_utf16().collect();
        let target: Vec<u16> = trimmed.encode_utf16().chain(std::iter::once(0)).collect();
        unsafe {
            let res = ShellExecuteW(
                None,
                PCWSTR(op.as_ptr()),
                PCWSTR(target.as_ptr()),
                PCWSTR::null(),
                PCWSTR::null(),
                SW_SHOWNORMAL,
            );
            if (res.0 as isize) > 32 {
                return Ok(true);
            }
        }
        Err("调用默认浏览器打开网页 AI 失败".to_string())
    }

    #[cfg(not(target_os = "windows"))]
    {
        Err("非 Windows 平台请通过浏览器打开".to_string())
    }
}
