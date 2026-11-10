'use client';

import { Message } from '@/components/i18n/message';
import { useActionState, useState } from 'react';
import { Vote } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { fadeUp } from '@/lib/motion';
import type { FormState } from '@/lib/form-state';
import { voteAction } from '@/server/actions/poll';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { RadioCard } from '@/components/ui/choice';
import { Badge } from '@/components/ui/pill';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useDictionary } from '@/components/i18n/locale-provider';

const INITIAL_STATE: FormState = {};

type BallotCardProps = {
  workspaceId: string;
  pollId: string;
  unit: { id: string; number: string };
  options: { id: string; label: string }[];
  currentVote: { optionLabel: string; optionId: string; recordedAt: string } | null;
  changeUntil: string;
};

export function BallotCard({
  workspaceId,
  pollId,
  unit,
  options,
  currentVote,
  changeUntil,
}: BallotCardProps) {
  const [changing, setChanging] = useState(false);
  const dictionary = useDictionary();
  const text = dictionary.community.polls.ballot;
  const [picked, setPicked] = useState(currentVote?.optionId ?? '');
  const [state, formAction, pending] = useActionState(
    voteAction.bind(null, workspaceId, pollId),
    INITIAL_STATE,
  );

  useActionSuccess(state, () => setChanging(false));

  const headingId = `ballot-${unit.id}`;
  const showConfirmation = Boolean(currentVote) && !changing;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {showConfirmation && currentVote ? (
        <m.div key="voted" variants={fadeUp} initial="hidden" animate="visible" exit="exit">
          <Alert
            tone="success"
            title={text.votedTitle(unit.number, currentVote.optionLabel)}
            body={text.votedBody(currentVote.recordedAt, changeUntil)}
            action={
              <Button size="sm" onClick={() => setChanging(true)}>
                {text.change}
              </Button>
            }
          />
        </m.div>
      ) : (
        <m.div key="ballot" variants={fadeUp} initial="hidden" animate="visible" exit="exit">
          <Card aria-labelledby={headingId}>
            <CardHeader
              title={<span id={headingId}>{text.voteFor(unit.number)}</span>}
              aside={<Badge icon={Vote}>{text.youAreRepresentative}</Badge>}
            />
            <form action={formAction}>
              <input type="hidden" name="unitId" value={unit.id} />
              <div
                role="radiogroup"
                aria-labelledby={headingId}
                className="flex flex-col gap-2 p-5"
              >
                {options.map((option) => (
                  <RadioCard
                    key={option.id}
                    name="optionId"
                    value={option.id}
                    label={<span className="font-medium">{option.label}</span>}
                    indicatorId={`ballot-pick-${unit.id}`}
                    highlight={pending && picked === option.id}
                    checked={picked === option.id}
                    onChange={() => setPicked(option.id)}
                    className="items-center"
                  />
                ))}
                {state.error && (
                  <p className="text-sm text-danger-text">
                    <Message text={state.error} />
                  </p>
                )}
              </div>
              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3">
                <span className="text-xs text-text-3">{text.canChange}</span>
                <div className="flex gap-2">
                  {currentVote && (
                    <Button variant="ghost" onClick={() => setChanging(false)}>
                      {dictionary.common.cancel}
                    </Button>
                  )}
                  <Button type="submit" variant="primary" loading={pending} disabled={!picked}>
                    {text.submit}
                  </Button>
                </div>
              </footer>
            </form>
          </Card>
        </m.div>
      )}
    </AnimatePresence>
  );
}
