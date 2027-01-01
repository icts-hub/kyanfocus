import { Maximize2, Minimize2, Minus, Square, Copy, X, PictureInPicture2 } from 'lucide-react';
import {
  controlWindow,
  type WindowStateSnapshot
} from '../lib/tauriBridge';

interface WindowTitleBarProps {
  winState: WindowStateSnapshot;
  onToggleMaximize: () => void;
  onToggleFullscreen: () => void;
  onEnterMiniMode: () => void;
}

/**
 * Authentic Windows 11 Native Frameless Titlebar Strip:
 * - Full-width invisible top drag handle (`data-tauri-drag-region`) + double-click to maximize/restore.
 * - Top-right Windows 11 Fluent caption buttons: Mini Floating Pill (Alt+M), Fullscreen (F11),
 *   Minimize, Maximize/Restore, and Hide-to-Tray Close with authentic subtle red hover.
 */
export function WindowTitleBar({
  winState,
  onToggleMaximize,
  onToggleFullscreen,
  onEnterMiniMode
}: WindowTitleBarProps) {
  return (
    <>
      {/* Full-width top drag zone (double-click to maximize/restore, authentic Windows 11 behavior) */}
      <div
        data-tauri-drag-region
        onDoubleClick={onToggleMaximize}
        className="fixed left-0 right-[210px] top-0 z-30 h-7"
        aria-hidden="true"
      />

      {/* Native Windows 11 Top-Right Caption Controls */}
      <div className="no-drag fixed right-0 top-0 z-50 flex h-8 items-center">
        <button
          type="button"
          onClick={onEnterMiniMode}
          title="桌面悬浮灵动岛（看网课置顶小窗 · Alt+M）"
          className="flex h-8 w-10 items-center justify-center text-[var(--kf-text-tertiary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--kf-text-primary)] dark:hover:bg-white/10"
        >
          <PictureInPicture2 className="h-3.5 w-3.5" strokeWidth={1.6} />
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          title={winState.isFullscreen ? '退出全屏 (F11)' : '全屏专注显示 (F11)'}
          className="flex h-8 w-10 items-center justify-center text-[var(--kf-text-tertiary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--kf-text-primary)] dark:hover:bg-white/10"
          style={winState.isFullscreen ? { color: 'var(--kf-accent-blue)' } : undefined}
        >
          {winState.isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.7} />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.6} />
          )}
        </button>

        <button
          type="button"
          onClick={() => void controlWindow('minimize')}
          title="最小化"
          className="flex h-8 w-11 items-center justify-center text-[var(--kf-text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--kf-text-primary)] dark:hover:bg-white/10"
        >
          <Minus className="h-3.5 w-3.5" strokeWidth={1.7} />
        </button>

        <button
          type="button"
          onClick={onToggleMaximize}
          title={winState.isMaximized ? '向下还原' : '最大化'}
          className="flex h-8 w-11 items-center justify-center text-[var(--kf-text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--kf-text-primary)] dark:hover:bg-white/10"
        >
          {winState.isMaximized ? (
            <Copy className="h-3 w-3 -scale-x-100" strokeWidth={1.7} />
          ) : (
            <Square className="h-3 w-3" strokeWidth={1.7} />
          )}
        </button>

        <button
          type="button"
          onClick={() => void controlWindow('close')}
          title="隐入系统托盘（右键托盘可安全退出）"
          className="flex h-8 w-11 items-center justify-center text-[var(--kf-text-secondary)] transition-colors hover:bg-[#E81123] hover:text-white"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.7} />
        </button>
      </div>
    </>
  );
}
