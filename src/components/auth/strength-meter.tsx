'use client';

import { Check, Circle } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { MIN_PASSWORD_LENGTH, PASSWORD_RULES, type PasswordRule } from '@/lib/auth-policy';
import { passwordStrength, STRENGTH_STEPS } from '@/lib/auth-ui';
import type { Dictionary } from '@/lib/i18n';
import { useDictionary } from '@/components/i18n/locale-provider';

const STEP_COLORS = ['bg-danger', 'bg-danger', 'bg-warning', 'bg-success', 'bg-success'];

type StrengthText = Dictionary['auth']['strength'];

function ruleLabel(rule: PasswordRule, text: StrengthText) {
  const rules = text.rules;
  if (rule.id === 'length') {
    return rules.length(MIN_PASSWORD_LENGTH);
  }
  return rules[rule.id as Exclude<keyof typeof rules, 'length'>] ?? rule.label;
}

export function StrengthMeter({ password, id }: { password: string; id?: string }) {
  const { score } = passwordStrength(password);
  const text = useDictionary().auth.strength;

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
          {password ? text.label(text.levels[score]) : text.mustHave}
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
                  {ruleLabel(rule, text)}
                  <span className="sr-only">{met ? text.done : text.missing}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
