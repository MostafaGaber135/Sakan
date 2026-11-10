'use client';

import { Message } from '@/components/i18n/message';
import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Zap } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { formatEGP } from '@/lib/money';
import { generateChargesAction } from '@/server/actions/ledger';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { MonthPicker } from '@/components/ui/date-pickers';
import { usePageFeedback } from '@/components/ui/page-feedback';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useHrefWith } from '@/components/ui/use-href-with';

type GenerateChargesCardProps = {
  workspaceId: string;
  period: string;
  currentPeriod: string;
  autoNote: string;
  preview: { toCharge: number; unitCount: number; totalPiasters: number };
  hasPlan: boolean;
};

const INITIAL_STATE: FormState = {};

export function GenerateChargesCard({
  workspaceId,
  period,
  currentPeriod,
  autoNote,
  preview,
  hasPlan,
}: GenerateChargesCardProps) {
  const router = useRouter();
  const hrefWith = useHrefWith();
  const report = usePageFeedback();
  const [state, formAction, pending] = useActionState(
    generateChargesAction.bind(null, workspaceId),
    INITIAL_STATE,
  );
  useActionSuccess(state, (result) => {
    report({ tone: 'success', title: result.message ?? 'Charges generated.' });
  });

  return (
    <Card id="generate" className="scroll-mt-20">
      <CardHeader
        title="Generate monthly charges"
        aside={
          <span className="inline-flex items-center gap-1.5">
            <Zap size={14} strokeWidth={1.75} aria-hidden />
            {autoNote}
          </span>
        }
      />
      <form action={formAction} className="flex flex-col gap-5 p-5">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Period</span>
          <MonthPicker
            name="period"
            value={period}
            current={currentPeriod}
            onSelect={(next) => router.push(hrefWith({ period: next }), { scroll: false })}
          />
        </div>
        <dl className="grid grid-cols-[140px_1fr] gap-x-4 gap-y-2.5 text-base">
          <dt className="text-text-3">Units to charge</dt>
          <dd>
            {preview.toCharge} of {preview.unitCount}
          </dd>
          <dt className="text-text-3">Total</dt>
          <dd>{formatEGP(preview.totalPiasters)}</dd>
          <dt className="text-text-3">Statement line</dt>
          <dd>“Monthly fee — {period}”</dd>
        </dl>
        {state.error && <p className="text-sm text-danger-text"><Message text={state.error} /></p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            variant="primary"
            icon={Calendar}
            loading={pending}
            disabled={!hasPlan || preview.toCharge === 0}
          >
            {preview.toCharge === 0 && hasPlan
              ? `Already charged for ${period}`
              : `Generate for ${period}`}
          </Button>
          <span className="max-w-xs text-xs text-text-3">
            {hasPlan
              ? 'Safe to run twice: a unit is never charged twice for one month.'
              : 'Set a fee plan before generating charges.'}
          </span>
        </div>
      </form>
    </Card>
  );
}
