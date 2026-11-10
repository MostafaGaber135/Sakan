'use client';

import { useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Input } from './input';

type PasswordInputProps = Omit<ComponentProps<typeof Input>, 'type'>;

export function PasswordInput({ className, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const text = useDictionary().auth;

  return (
    <span className="relative block">
      <Input
        {...props}
        type={visible ? 'text' : 'password'}
        className={cx('pe-11', className)}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? text.hidePassword : text.showPassword}
        aria-pressed={visible}
        className="absolute end-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-sm text-text-3 hover:text-text focus-visible:shadow-[0_0_0_3px_var(--ring)] focus-visible:outline-none sm:size-7"
      >
        <Icon size={16} strokeWidth={1.75} aria-hidden />
      </button>
    </span>
  );
}
