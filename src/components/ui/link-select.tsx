'use client';

import { useRouter } from 'next/navigation';
import { Select } from './input';

type LinkSelectProps = {
  label: string;
  value: string;
  options: { value: string; label: string; href: string }[];
  className?: string;
};

export function LinkSelect({ label, value, options, className }: LinkSelectProps) {
  const router = useRouter();
  return (
    <Select
      aria-label={label}
      value={value}
      className={className}
      onChange={(event) => {
        const option = options.find((item) => item.value === event.target.value);
        if (option) {
          router.push(option.href, { scroll: false });
        }
      }}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </Select>
  );
}
