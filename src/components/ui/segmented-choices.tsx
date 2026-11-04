'use client';

import { useId, useState, type ReactNode } from 'react';
import { cx } from '@/lib/class-names';
import { ActiveIndicator } from '@/components/motion/active-indicator';
import { SEGMENT_CLASSES, SEGMENT_PILL_CLASSES } from './segment-styles';

type SegmentedChoice<Value extends string> = {
  value: Value;
  label: ReactNode;
};

type SegmentedChoicesProps<Value extends string> = {
  name: string;
  label: string;
  options: SegmentedChoice<Value>[];
  defaultValue: Value;
  onChange?: (value: Value) => void;
  block?: boolean;
};

export function SegmentedChoices<Value extends string>({
  name,
  label,
  options,
  defaultValue,
  onChange,
  block = false,
}: SegmentedChoicesProps<Value>) {
  const [selected, setSelected] = useState(defaultValue);
  const indicatorId = useId();

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx(
        'gap-0.5 rounded-md border border-border bg-surface-2 p-0.5',
        block ? 'grid auto-cols-fr grid-flow-col' : 'inline-flex',
      )}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className={cx(
            SEGMENT_CLASSES,
            'cursor-pointer justify-center transition-colors duration-150 has-checked:text-text has-focus-visible:shadow-focus',
          )}
        >
          {selected === option.value && (
            <ActiveIndicator layoutId={indicatorId} className={SEGMENT_PILL_CLASSES} />
          )}
          <input
            type="radio"
            name={name}
            value={option.value}
            defaultChecked={option.value === defaultValue}
            onChange={() => {
              setSelected(option.value);
              onChange?.(option.value);
            }}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}
