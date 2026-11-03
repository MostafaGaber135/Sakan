'use client';

import { useState, type ReactNode } from 'react';
import { Button } from './button';
import { Field } from './field';
import { Input } from './input';
import { Modal } from './modal';

type ConfirmDialogProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  body: ReactNode;
  confirmLabel: string;
  pending?: boolean;
  error?: string;
  requireText?: string;
  requirePassword?: boolean;
  formAction: (formData: FormData) => void;
};

// Names the object and the consequence; Cancel is the default focus, and the destructive
// button stays disabled until the typed confirmation matches.
export function ConfirmDialog({
  open,
  onClose,
  title,
  body,
  confirmLabel,
  pending = false,
  error,
  requireText,
  requirePassword = false,
  formAction,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState('');
  const [password, setPassword] = useState('');
  const ready = (!requireText || typed === requireText) && (!requirePassword || password !== '');

  return (
    <Modal open={open} onClose={onClose} title={title} description={body} showClose={false}>
      <form action={formAction} className="flex flex-col gap-4">
        {requirePassword && (
          <Field label="Your password">
            <Input
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Field>
        )}
        {requireText && (
          <Field label={`Type ${requireText} to confirm`} error={error}>
            <Input
              name="confirm"
              autoComplete="off"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
            />
          </Field>
        )}
        {!requireText && error && <p className="text-sm text-danger-text">{error}</p>}
        <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
          <Button variant="secondary" autoFocus onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="destructive" disabled={!ready} loading={pending}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
