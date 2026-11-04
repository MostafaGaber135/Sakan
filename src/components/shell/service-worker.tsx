'use client';

import { useEffect } from 'react';

const SERVICE_WORKER_PATH = '/sw.js';

export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) {
      return;
    }
    navigator.serviceWorker
      .register(SERVICE_WORKER_PATH, { scope: '/', updateViaCache: 'none' })
      .catch(() => undefined);
  }, []);

  return null;
}
