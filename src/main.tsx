import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  // Preconnect to Supabase backend immediately to cut TLS handshake time on first load
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  if (supabaseUrl && supabaseUrl.startsWith('http')) {
    try {
      const origin = new URL(supabaseUrl).origin;
      if (!document.head.querySelector(`link[rel="preconnect"][href="${origin}"]`)) {
        const preconnect = document.createElement('link');
        preconnect.rel = 'preconnect';
        preconnect.href = origin;
        preconnect.crossOrigin = 'anonymous';
        document.head.appendChild(preconnect);
      }

      if (!document.head.querySelector(`link[rel="dns-prefetch"][href="${origin}"]`)) {
        const dns = document.createElement('link');
        dns.rel = 'dns-prefetch';
        dns.href = origin;
        document.head.appendChild(dns);
      }
    } catch {
      // Ignore malformed URL
    }
  }

  // Register Service Worker only in production so dev/preview refreshes never stall on stale SW caches
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    try {
      registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, reg) {
          if (!reg) return;
          // Proactively check for fresh builds so mobile users never stay stuck on an old cached app
          reg.update().catch(() => {});
          window.setInterval(() => {
            reg.update().catch(() => {});
          }, 30 * 60 * 1000);
        },
        onRegisterError() {
          // Ignore service worker registration errors in restricted iframes or unsupported contexts
        },
      });
    } catch {
      // No-op when service worker registration is blocked by browser policy
    }
  } else if ('serviceWorker' in navigator) {
    // Clean up any stale dev service worker from earlier sessions
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const reg of regs) {
          void reg.unregister();
        }
      })
      .catch(() => {});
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

    // Keep full branded splash briefly for standalone PWA launch;
    // fade out rapidly on regular browser refresh so the page never feels stuck.
    const holdMs = isStandalone ? 650 : 60;
    const fadeMs = prefersReducedMotion ? 0 : isStandalone ? 240 : 180;

    window.setTimeout(() => {
      splash.classList.add('lbc-splash-hide');
      window.setTimeout(() => {
        splash.remove();
      }, fadeMs);
    }, holdMs);
  }
}
