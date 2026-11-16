'use client';

import { useState, type ComponentProps } from 'react';
import { normalizeOtpCode } from '@/lib/otp-code';
import { Input } from '@/components/ui/input';

type CodeInputProps = Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'type' | 'name'>;

/** The one-time code field: digits only, left to right, and filled by the phone's code suggestion. */
export function CodeInput(props: CodeInputProps) {
  const [code, setCode] = useState('');
  return (
    <Input
      {...props}
      name="code"
      inputMode="numeric"
      autoComplete="one-time-code"
      dir="ltr"
      value={code}
      onChange={(event) => setCode(normalizeOtpCode(event.target.value))}
      className="text-center latin-digits text-lg tracking-[0.4em]"
    />
  );
}
