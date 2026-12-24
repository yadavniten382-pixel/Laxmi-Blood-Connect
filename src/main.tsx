import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onRegisterError() {
        // Ignore service worker registration errors in restricted iframes or unsupported contexts
      },
    });
  } catch {
    // No-op when service worker registration is blocked by browser policy
  }
}

createRoot(document.getElementById('root')!).render(<App />);

if (typeof window !== 'undefined') {
  const splash = document.getElementById('lbc-pwa-splash');
  if (splash) {
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    const prefersReducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    const holdMs = isStandalone ? 1300 : 450;
    const fadeMs = prefersReducedMotion ? 0 : 350;

    window.setTimeout(() => {
      splash.classList.add('lbc-splash-hide');
      window.setTimeout(() => {
        splash.remove();
      }, fadeMs);
    }, holdMs);
  }
}
