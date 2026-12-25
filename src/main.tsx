import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface BoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  BoundaryState
> {
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { hasError: true, message: error?.message || 'Lỗi không xác định' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            backgroundColor: '#230E26',
            color: '#FFFFFF',
            textAlign: 'center',
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          <h1 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '8px' }}>
            Kẹo Ngọt Saga cần tải lại
          </h1>
          <p style={{ fontSize: '14px', opacity: 0.8, marginBottom: '20px', maxWidth: '300px' }}>
            {this.state.message}
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              height: '44px',
              padding: '0 24px',
              borderRadius: '12px',
              border: 'none',
              backgroundColor: '#E83A5D',
              color: '#FFFFFF',
              fontSize: '15px',
              fontWeight: 600,
            }}
          >
            Tải lại game
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Register service worker ONLY on standard web origins (never inside Capacitor WKWebView on iOS)
const isNativeWebView =
  window.location.protocol === 'capacitor:' ||
  window.location.protocol === 'ionic:' ||
  window.location.protocol === 'file:';

if (!isNativeWebView && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore registration failure silently
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
