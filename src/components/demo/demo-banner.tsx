import { FlaskConical, LogOut } from 'lucide-react';
import { signOutAction } from '@/server/actions/auth';
import { getDictionary } from '@/server/i18n';
import { DemoBlockedNotice } from './demo-blocked-notice';

/** Above every signed-in page of a demo visitor, on every screen size. */
export async function DemoBanner() {
  const text = (await getDictionary()).demo;
  return (
    <>
      <div
        role="note"
        className="flex items-center justify-center gap-3 bg-warning-subtle px-4 py-1.5 text-sm text-warning-text"
      >
        <FlaskConical aria-hidden className="size-4 shrink-0" />
        <span className="font-medium">{text.banner}</span>
        <form action={signOutAction}>
          <button
            type="submit"
            className="flex items-center gap-1 rounded-sm px-2 py-0.5 font-semibold underline-offset-2 hover:underline"
          >
            <LogOut aria-hidden className="size-3.5" />
            {text.exit}
          </button>
        </form>
      </div>
      {/* No Suspense: it would stream the notice in, and only JavaScript can show streamed parts.
          Only a signed-in demo visitor sees this, so the page is always rendered per request. */}
      <DemoBlockedNotice />
    </>
  );
}
