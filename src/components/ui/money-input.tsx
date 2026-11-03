'use client';

import { useState, type ComponentProps } from 'react';
import { InputGroup } from './input';

type MoneyInputProps = Omit<ComponentProps<typeof InputGroup>, 'onChange' | 'value' | 'prefix'> & {
  name: string;
  defaultValue?: string;
  onAmountChange?: (amount: string) => void;
};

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
