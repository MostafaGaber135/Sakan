'use client';

import { useState, useTransition } from 'react';
import type { FormState } from '@/lib/form-state';
import { endResidencyAction, setRepresentativeAction } from '@/server/actions/resident';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';

type ResidentActionsProps = {
  workspaceId: string;
  residencyId: string;
  residentName: string;
  unitNumber: string;
  isRepresentative: boolean;
};

export function ResidentActions({
  workspaceId,
  residencyId,
  residentName,
  unitNumber,
  isRepresentative,
}: ResidentActionsProps) {
  const [pending, startTransition] = useTransition();
  const [confirmingEnd, setConfirmingEnd] = useState(false);
  const [endError, setEndError] = useState<string>();
  const showToast = useToast();

  function makeRepresentative() {
    startTransition(async () => {
      const result: FormState = await setRepresentativeAction(workspaceId, residencyId);
      showToast(
        result.error
          ? { tone: 'danger', title: result.error }
          : { tone: 'success', title: `${residentName} now votes for ${unitNumber}` },
      );
    });
  }

  function endResidency() {
    startTransition(async () => {
      const result = await endResidencyAction(workspaceId, residencyId);
      if (result.error) {
        setEndError(result.error);
        return;
      }
      setConfirmingEnd(false);
      showToast({ tone: 'success', title: `${residentName} moved out of ${unitNumber}` });
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {!isRepresentative && (
        <Button size="sm" onClick={makeRepresentative} disabled={pending}>
          Make representative
        </Button>
      )}
      <Button
        variant="destructive-soft"
        size="sm"
        onClick={() => setConfirmingEnd(true)}
        disabled={pending}
      >
        End residency
      </Button>
      <ConfirmDialog
        open={confirmingEnd}
        onClose={() => setConfirmingEnd(false)}
        title={`End ${residentName}'s residency?`}
        body={`They stop being a resident of ${unitNumber} today and lose its statement and vote. Their payments stay on the statement.`}
        confirmLabel="End residency"
        pending={pending}
        error={endError}
        formAction={endResidency}
      />
    </div>
  );
}
