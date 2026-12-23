import { useEffect, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showReconnected, setShowReconnected] = useState(false);

  useEffect(() => {
    let timer: number | undefined;

    const handleOffline = () => {
      if (timer) window.clearTimeout(timer);
      setShowReconnected(false);
      setIsOnline(false);
    };

    const handleOnline = () => {
      setIsOnline(true);
      setShowReconnected(true);
      timer = window.setTimeout(() => setShowReconnected(false), 2600);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  if (isOnline && !showReconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-[100] -translate-x-1/2 pointer-events-none px-4"
    >
      <div
        className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold shadow-lg border whitespace-nowrap ${
          isOnline
            ? 'bg-emerald-700 text-white border-emerald-500/60'
            : 'bg-amber-600 text-white border-amber-400/70'
        }`}
      >
        {isOnline ? (
          <>
            <Wifi className="h-3.5 w-3.5 shrink-0" />
            <span>Back online</span>
          </>
        ) : (
          <>
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>Offline — showing cached content</span>
          </>
        )}
      </div>
    </div>
  );
}
