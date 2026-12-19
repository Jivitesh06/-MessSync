import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ThemeProvider } from './context/ThemeContext';
import './index.css';

// Register PWA service worker with immediate activation for updated builds
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          console.log('[MessSync PWA] New version detected — activating update.');
          updateSW(true);
        },
        onOfflineReady() {
          console.log('[MessSync PWA] Application ready for offline use.');
        },
      });
    })
    .catch((err) => {
      console.warn('[MessSync PWA] Registration error:', err);
    });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </React.StrictMode>
);
