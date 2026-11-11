'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { endDirection, slideFromEnd } from '@/lib/motion';
import { Button } from './button';
import { useDictionary } from '@/components/i18n/locale-provider';
import { useTranslateMessage } from '@/components/i18n/message';

const TOAST_DURATION_MS = 5000;

type ToastTone = 'success' | 'danger';

type ToastMessage = {
  id: number;
  tone: ToastTone;
  title: string;
  body?: string;
};

type ToastInput = Omit<ToastMessage, 'id'>;

const ToastContext = createContext<(toast: ToastInput) => void>(() => undefined);

export function useToast() {
  return useContext(ToastContext);
}

function ToastItem({ toast, dismiss }: { toast: ToastMessage; dismiss: (id: number) => void }) {
  useEffect(() => {
    const timer = window.setTimeout(() => dismiss(toast.id), TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [dismiss, toast.id]);
  const onDismiss = () => dismiss(toast.id);
  const translate = useTranslateMessage();
  const dictionary = useDictionary();

  const Icon = toast.tone === 'success' ? CheckCircle2 : AlertCircle;

  return (
    <div
      role={toast.tone === 'danger' ? 'alert' : 'status'}
      className="flex w-95 max-w-full items-start gap-3 rounded-md border border-border bg-surface px-3.5 py-3 shadow-2"
    >
      <Icon
        size={18}
        strokeWidth={1.75}
        aria-hidden
        className={toast.tone === 'success' ? 'mt-px text-success-text' : 'mt-px text-danger-text'}
      />
      <div className="min-w-0 flex-1">
        <p className="text-base font-semibold">{translate(toast.title)}</p>
        {toast.body && <p className="text-sm text-text-2">{translate(toast.body)}</p>}
      </div>
      <Button
        variant="ghost"
        size="xs"
        iconOnly
        icon={X}
        aria-label={dictionary.common.dismiss}
        onClick={onDismiss}
      />
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const show = useCallback((toast: ToastInput) => {
    setToasts((current) => [...current, { ...toast, id: Date.now() + Math.random() }]);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-20 z-50 flex flex-col items-end gap-2 sm:inset-x-auto sm:end-6 sm:bottom-6">
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            <m.div
              key={toast.id}
              layout
              custom={endDirection()}
              variants={slideFromEnd}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="pointer-events-auto"
            >
              <ToastItem toast={toast} dismiss={dismiss} />
            </m.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
