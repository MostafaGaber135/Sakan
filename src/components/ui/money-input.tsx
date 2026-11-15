'use client';

import { useRef, useState, type ComponentProps } from 'react';
import { InputGroup } from './input';

type MoneyInputProps = Omit<ComponentProps<typeof InputGroup>, 'onChange' | 'value' | 'prefix'> & {
  name: string;
  defaultValue?: string;
  onAmountChange?: (amount: string) => void;
};

function plainAmount(display: string) {
  return display.replace(/,/g, '').trim();
}

export function MoneyInput({ name, defaultValue = '', onAmountChange, ...props }: MoneyInputProps) {
  const [display, setDisplay] = useState(defaultValue);
  const hiddenRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <InputGroup
        prefix="EGP"
        inputMode="decimal"
        autoComplete="off"
        // The hidden input below carries the name; this tells form validation which field it is.
        data-field={name}
        value={display}
        onChange={(event) => {
          const plain = plainAmount(event.target.value);
          // Set now, before the form's own change handler reads the form's values.
          if (hiddenRef.current) {
            hiddenRef.current.value = plain;
          }
          setDisplay(event.target.value);
          onAmountChange?.(plain);
        }}
        {...props}
      />
      <input ref={hiddenRef} type="hidden" name={name} value={plainAmount(display)} />
    </>
  );
}
