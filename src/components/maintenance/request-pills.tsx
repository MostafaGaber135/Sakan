import { AlertTriangle } from 'lucide-react';
import type { MaintenancePriority } from '@/generated/prisma/client';
import { MAINTENANCE_PRIORITY_LABELS, REQUEST_STAGE_LABELS } from '@/lib/labels';
import type { RequestStage } from '@/lib/maintenance-list';
import { Pill, type PillTone } from '@/components/ui/pill';

const STAGE_LOOK: Record<RequestStage, { tone: PillTone; dot: boolean }> = {
  OPEN: { tone: 'warning', dot: true },
  ASSIGNED: { tone: 'info', dot: true },
  IN_PROGRESS: { tone: 'accent', dot: true },
  RESOLVED: { tone: 'success', dot: true },
  CLOSED: { tone: 'neutral', dot: true },
  CANCELLED: { tone: 'outline', dot: false },
};

const PRIORITY_TONE: Record<MaintenancePriority, PillTone> = {
  URGENT: 'danger',
  NORMAL: 'neutral',
  LOW: 'outline',
};

export function StagePill({ stage }: { stage: RequestStage }) {
  const { tone, dot } = STAGE_LOOK[stage];
  return (
    <Pill tone={tone} dot={dot}>
      {REQUEST_STAGE_LABELS[stage]}
    </Pill>
  );
}

export function PriorityPill({ priority }: { priority: MaintenancePriority }) {
  return (
    <Pill tone={PRIORITY_TONE[priority]} icon={priority === 'URGENT' ? AlertTriangle : undefined}>
      {MAINTENANCE_PRIORITY_LABELS[priority]}
    </Pill>
  );
}
