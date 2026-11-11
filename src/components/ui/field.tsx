import { cloneElement, useId, type ReactElement, type ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { Appear } from '@/components/motion/appear';
import { ShakeOnError } from '@/components/motion/shake-on-error';
import { Message, OptionalLabel } from '@/components/i18n/message';

type ControlProps = {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  invalid?: boolean;
};

type FieldProps = {
  label: ReactNode;
  helper?: ReactNode;
  error?: string;
  optional?: boolean;
  aside?: ReactNode;
  className?: string;
  children: ReactElement<ControlProps>;
};

export function Field({ label, helper, error, optional, aside, className, children }: FieldProps) {
  const generatedId = useId();
  const id = children.props.id ?? generatedId;
  const descriptionId = `${id}-description`;
  const hasDescription = Boolean(error || helper);

  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-text">
          {label}
          {optional && <OptionalLabel />}
        </label>
        {aside}
      </div>
      <ShakeOnError error={error}>
        {cloneElement(children, {
          id,
          invalid: Boolean(error) || children.props.invalid,
          'aria-invalid': Boolean(error) || undefined,
          'aria-describedby': hasDescription ? descriptionId : undefined,
        })}
      </ShakeOnError>
      {error ? (
        <FieldError id={descriptionId}>
          <Message text={error} />
        </FieldError>
      ) : (
        helper && (
          <p id={descriptionId} className="text-xs text-text-3">
            {helper}
          </p>
        )
      )}
    </div>
  );
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <Appear id={id} className="flex items-start gap-1.5 text-xs text-danger-text">
      <AlertCircle size={14} strokeWidth={1.75} className="mt-px shrink-0" aria-hidden />
      <span>{typeof children === 'string' ? <Message text={children} /> : children}</span>
    </Appear>
  );
}
