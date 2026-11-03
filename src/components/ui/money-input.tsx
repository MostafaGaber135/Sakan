'use client';

import { useState, type ComponentProps } from 'react';
import { InputGroup } from './input';

type MoneyInputProps = Omit<ComponentProps<typeof InputGroup>, 'onChange' | 'value' | 'prefix'> & {
  name: string;
  defaultValue?: string;
  onAmountChange?: (amount: string) => void;
};

// Users may type "1,250.50"; the form posts "1250.50", the plain shape the server parses.
export function MoneyInput({ name, defaultValue = '', onAmountChange, ...props }: MoneyInputProps) {
  const [display, setDisplay] = useState(defaultValue);
  const plain = display.replace(/,/g, '').trim();

  return (
    <>
      <InputGroup
        prefix="EGP"
        inputMode="decimal"
        autoComplete="off"
        value={display}
        onChange={(event) => {
          setDisplay(event.target.value);
          onAmountChange?.(event.target.value.replace(/,/g, '').trim());
        }}
        {...props}
      />
      <input type="hidden" name={name} value={plain} />
    </>
  );
}
