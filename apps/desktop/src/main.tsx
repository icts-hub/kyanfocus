import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { FloatingIslandApp } from './components/FloatingIslandApp';
import { ErrorBoundary } from './components/ErrorBoundary';
import './styles/globals.css';

const tauriLabel = (
  window as unknown as {
    __TAURI_INTERNALS__?: { metadata?: { currentWindow?: { label?: string } } };
  }
).__TAURI_INTERNALS__?.metadata?.currentWindow?.label;

const isIslandWindow =
  tauriLabel === 'island' ||
  new URLSearchParams(window.location.search).get('view') === 'island';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {isIslandWindow ? <FloatingIslandApp /> : <App />}
    </ErrorBoundary>
  </StrictMode>
);
