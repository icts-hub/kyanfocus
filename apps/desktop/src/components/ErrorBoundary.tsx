import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Minus, X, RotateCcw } from 'lucide-react';
import { controlWindow } from '../lib/tauriBridge';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Prevents frameless white-screen lockups on any unexpected runtime error
 * by keeping native window controls reachable and offering 1-click non-destructive repair.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || String(error)
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[KyanFocus] Render error caught:', error, info.componentStack);
  }

  handleRepairAndReload = () => {
    try {
      const raw = localStorage.getItem('kyanfocus-desktop-v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.state) {
          delete parsed.state.activeSyllabus;
          delete parsed.state.scheduleOverrides;
          localStorage.setItem('kyanfocus-desktop-v1', JSON.stringify(parsed));
        }
      }
    } catch {
      localStorage.removeItem('kyanfocus-desktop-v1');
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="relative flex h-full w-full flex-col items-center justify-center p-8"
        style={{ background: 'var(--kf-bg-canvas)', color: 'var(--kf-text-primary)' }}
      >
        <div
          data-tauri-drag-region
          className="fixed left-0 right-[96px] top-0 h-8"
          aria-hidden="true"
        />
        <div className="no-drag fixed right-0 top-0 flex h-8 items-center">
          <button
            type="button"
            onClick={() => void controlWindow('minimize')}
            className="flex h-8 w-11 items-center justify-center text-[var(--kf-text-secondary)] hover:bg-black/[0.06] dark:hover:bg-white/10"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void controlWindow('close')}
            className="flex h-8 w-11 items-center justify-center text-[var(--kf-text-secondary)] hover:bg-[#E81123] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="kf-surface-card flex w-full max-w-[420px] flex-col gap-4 rounded-[20px] p-6">
          <div className="text-[16px] font-semibold">渲染异常</div>
          <div
            className="rounded-[10px] px-3 py-2 font-mono text-[12px] break-all"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
          >
            {this.state.errorMessage}
          </div>
          <button
            type="button"
            onClick={this.handleRepairAndReload}
            className="flex items-center justify-center gap-1.5 rounded-[12px] py-2.5 text-[14px] font-medium text-white"
            style={{ background: 'var(--kf-accent-blue)' }}
          >
            <RotateCcw className="h-4 w-4" />
            <span>修复计划缓存并重载</span>
          </button>
        </div>
      </div>
    );
  }
}
