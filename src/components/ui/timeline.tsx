import { Check, Wrench, X } from 'lucide-react';
import { cx } from '@/lib/class-names';

export type TimelineState = 'done' | 'current' | 'todo' | 'cancelled';

export type TimelineStep = {
  label: string;
  meta?: string;
  state: TimelineState;
};

const DOT_CLASSES: Record<TimelineState, string> = {
  done: 'border-text bg-text text-bg',
  current: 'border-accent bg-accent text-on-accent shadow-[0_0_0_3px_var(--ring)]',
  todo: 'border-border-strong bg-surface text-text-3',
  cancelled: 'border-border-strong bg-surface-3 text-text-2',
};

function StepIcon({ state }: { state: TimelineState }) {
  const props = { size: 12, strokeWidth: 1.75, 'aria-hidden': true } as const;
  if (state === 'done') {
    return <Check {...props} />;
  }
  if (state === 'current') {
    return <Wrench {...props} />;
  }
  return state === 'cancelled' ? <X {...props} /> : null;
}

// Shows what happened, where things stand now and the remaining path.
export function Timeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className="flex flex-col">
      {steps.map((step) => (
        <li
          key={step.label}
          aria-current={step.state === 'current' ? 'step' : undefined}
          className="relative grid grid-cols-[20px_1fr] gap-x-3 pb-[18px] last:pb-0 [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:start-[9.5px] [&:not(:last-child)]:before:top-[22px] [&:not(:last-child)]:before:bottom-0.5 [&:not(:last-child)]:before:w-px [&:not(:last-child)]:before:bg-border-strong [&:not(:last-child)]:before:content-['']"
        >
          <span
            className={cx(
              'grid size-5 place-items-center rounded-full border',
              DOT_CLASSES[step.state],
            )}
          >
            <StepIcon state={step.state} />
          </span>
          <div>
            <p className={cx('text-base', step.state === 'todo' ? 'text-text-3' : 'font-semibold')}>
              {step.label}
            </p>
            {step.meta && <p className="text-xs text-text-3">{step.meta}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
