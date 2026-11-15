'use client';

import { useEffect } from 'react';
import { opensDialogInPlace } from '@/lib/dialog-links';

const MAIN_BUTTON = 0;

function isPlainClick(event: MouseEvent) {
  return (
    event.button === MAIN_BUTTON &&
    !event.defaultPrevented &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

/**
 * Opens dialogs at once: a link that only adds `?dialog=` to the current page changes the
 * address in the browser instead of asking the server to render the whole page again.
 */
export function DialogLinkInterceptor() {
  useEffect(() => {
    function openInPlace(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.('a[href]');
      if (!(link instanceof HTMLAnchorElement) || link.target || !isPlainClick(event)) {
        return;
      }
      const target = new URL(link.href);
      if (!opensDialogInPlace(new URL(window.location.href), target)) {
        return;
      }
      event.preventDefault();
      window.history.pushState(null, '', `${target.pathname}${target.search}${target.hash}`);
    }
    // Capture runs before the router's own link handler, which then sees the click handled.
    document.addEventListener('click', openInPlace, true);
    return () => document.removeEventListener('click', openInPlace, true);
  }, []);

  return null;
}
