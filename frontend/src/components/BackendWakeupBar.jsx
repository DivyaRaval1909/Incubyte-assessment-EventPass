import { useEffect, useState } from 'react';
import apiClient from '../api/client';

/**
 * Silently pings /api/health on app mount.
 * Only surfaces a sleek progress bar if the backend (e.g., Render free tier)
 * takes >1.2s to wake up from a cold start.
 */
export default function BackendWakeupBar() {
  const [status, setStatus] = useState('checking'); // 'checking' | 'waking' | 'ready'

  useEffect(() => {
    let active = true;

    const slowTimer = setTimeout(() => {
      if (active) {
        setStatus((prev) => (prev === 'checking' ? 'waking' : prev));
      }
    }, 1200);

    const pingHealth = async () => {
      try {
        await apiClient.get('/health', { timeout: 65000 });
        if (active) {
          clearTimeout(slowTimer);
          setStatus('ready');
        }
      } catch {
        // Retry once after 2s if initial cold-start request failed
        if (active) {
          setStatus('waking');
          setTimeout(() => {
            if (active) pingHealth();
          }, 2000);
        }
      }
    };

    pingHealth();

    return () => {
      active = false;
      clearTimeout(slowTimer);
    };
  }, []);

  if (status !== 'waking') {
    return null;
  }

  return (
    <div className="border-b border-amber-200 bg-amber-50/90 dark:border-amber-900/50 dark:bg-amber-950/50">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 sm:px-6">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 animate-pulse rounded-full bg-rose-600" />
          <span className="font-medium">
            Waking up backend server on Render… first load may take 20–40 seconds.
          </span>
        </div>
        <span className="hidden text-[11px] text-amber-700 dark:text-amber-300 sm:inline">
          Connecting
        </span>
      </div>
      <div className="h-0.5 w-full overflow-hidden bg-amber-200/70 dark:bg-amber-900/40">
        <div className="h-full w-1/3 animate-[wakeup_1.4s_ease-in-out_infinite] bg-rose-600" />
      </div>
    </div>
  );
}
