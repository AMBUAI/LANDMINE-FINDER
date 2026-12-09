import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/index.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('LANDMINE FINDER: root container not found');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// The native Capacitor app ships the same web bundle, but only browsers served
// over HTTP(S) should register a PWA service worker.
if (
  import.meta.env.PROD &&
  window.isSecureContext &&
  /^https?:$/.test(window.location.protocol) &&
  'serviceWorker' in navigator
) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./service-worker.js');
  });
}
