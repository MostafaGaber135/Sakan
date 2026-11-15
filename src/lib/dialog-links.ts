import { DIALOG_PARAM } from '@/lib/dialogs';

/**
 * Whether following `target` from `current` only opens a dialog on the same page. Dialogs read
 * their parameters in the browser, so such a link needs no trip to the server.
 */
export function opensDialogInPlace(current: URL, target: URL) {
  return (
    target.origin === current.origin &&
    target.pathname === current.pathname &&
    target.searchParams.has(DIALOG_PARAM)
  );
}

/** The address with the dialog and its own parameters taken off. */
export function withoutDialog(url: URL, linkedParams: readonly string[]) {
  const next = new URL(url);
  for (const param of [DIALOG_PARAM, ...linkedParams]) {
    next.searchParams.delete(param);
  }
  return `${next.pathname}${next.search}${next.hash}`;
}
