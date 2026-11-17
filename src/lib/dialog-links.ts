import { DIALOG_PARAM } from '@/lib/dialogs';

/** Dialogs read their params in the browser, so such a link needs no server trip. */
export function opensDialogInPlace(current: URL, target: URL) {
  return (
    target.origin === current.origin &&
    target.pathname === current.pathname &&
    target.searchParams.has(DIALOG_PARAM)
  );
}

export function withoutDialog(url: URL, linkedParams: readonly string[]) {
  const next = new URL(url);
  for (const param of [DIALOG_PARAM, ...linkedParams]) {
    next.searchParams.delete(param);
  }
  return `${next.pathname}${next.search}${next.hash}`;
}
