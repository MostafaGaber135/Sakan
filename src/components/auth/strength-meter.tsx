import { Check, Circle } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { PASSWORD_RULES } from '@/lib/auth-policy';
import { passwordStrength, STRENGTH_STEPS } from '@/lib/auth-ui';

const STEP_COLORS = ['bg-danger', 'bg-danger', 'bg-warning', 'bg-success', 'bg-success'];

export function StrengthMeter({ password, id }: { password: string; id?: string }) {
  const { score, label } = passwordStrength(password);

  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden className="flex gap-1">
        {Array.from({ length: STRENGTH_STEPS }, (_, step) => (
          <span
            key={step}
            className={cx(
              'h-1 flex-1 rounded-xs',
              password && step < Math.max(score, 1) ? STEP_COLORS[score] : 'bg-surface-3',
            )}
          />
        ))}
      </div>
      <div id={id} className="flex flex-col gap-1">
        <p className="text-xs text-text-3">
          {password ? `Strength: ${label}` : 'Your password must have:'}
        </p>
        <ul className="grid gap-1 sm:grid-cols-2">
          {PASSWORD_RULES.map((rule) => {
            const met = rule.test(password);
            const Icon = met ? Check : Circle;
            return (
              <li
                key={rule.id}
                className={cx(
                  'flex items-center gap-1.5 text-xs',
                  met ? 'text-success-text' : 'text-text-3',
                )}
              >
                <Icon size={12} strokeWidth={met ? 2.5 : 1.75} aria-hidden className="shrink-0" />
                <span>
                  {rule.label}
                  <span className="sr-only">{met ? ' (done)' : ' (missing)'}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
