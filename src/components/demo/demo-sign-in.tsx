'use client';

import { useFormStatus } from 'react-dom';
import { Building2, KeyRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { DemoRole } from '@/lib/demo';
import { signInAsDemoAction } from '@/server/actions/demo';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';

function DemoButton({ label, icon: Icon }: { label: string; icon: LucideIcon }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" block loading={pending} className="gap-2">
      <Icon aria-hidden className="size-4.5" />
      {label}
    </Button>
  );
}

/** Plain forms, so the buttons also work before (or without) JavaScript. */
function DemoForm({ role, label, icon }: { role: DemoRole; label: string; icon: LucideIcon }) {
  return (
    <form action={signInAsDemoAction} className="flex-1">
      <input type="hidden" name="role" value={role} />
      <DemoButton label={label} icon={icon} />
    </form>
  );
}

/** Rendered only while DEMO_ENABLED is true; the page decides. */
export function DemoSignIn() {
  const text = useDictionary().demo;
  return (
    <section
      aria-labelledby="demo-sign-in-title"
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface-2 p-4"
    >
      <div>
        <h2 id="demo-sign-in-title" className="text-sm font-semibold text-text">
          {text.tryTitle}
        </h2>
        <p className="mt-0.5 text-sm text-text-2">{text.tryHint}</p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <DemoForm role="admin" label={text.tryAdmin} icon={KeyRound} />
        <DemoForm role="resident" label={text.tryResident} icon={Building2} />
      </div>
    </section>
  );
}
