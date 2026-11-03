import { cx } from '@/lib/class-names';
import { MIN_PASSWORD_LENGTH } from '@/lib/auth-policy';
import { passwordStrength, STRENGTH_STEPS } from '@/lib/auth-ui';

const STEP_COLORS = ['bg-danger', 'bg-danger', 'bg-warning', 'bg-success', 'bg-success'];

export function StrengthMeter({ password, id }: { password: string; id?: string }) {
  const { score, label } = passwordStrength(password);
  const hint = `at least ${MIN_PASSWORD_LENGTH} characters`;

  return (
    <div className="flex flex-col gap-1.5">
      <div aria-hidden className="flex gap-1">
        {Array.from({ length: STRENGTH_STEPS }, (_, step) => (
          <span
            key={step}
            className={cx(
              'h-1 flex-1 rounded-[2px]',
              password && step < Math.max(score, 1) ? STEP_COLORS[score] : 'bg-surface-3',
            )}
          />
        ))}
      </div>
      <p id={id} className="text-xs text-text-3">
        {password ? `${label} · ${hint}` : `Use ${hint}.`}
      </p>
    </div>
  );
}
