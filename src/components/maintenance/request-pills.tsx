import { AlertTriangle } from 'lucide-react';
import type { MaintenancePriority } from '@/generated/prisma/client';
import { getDictionary } from '@/server/i18n';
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

export async function StagePill({ stage }: { stage: RequestStage }) {
  const { tone, dot } = STAGE_LOOK[stage];
  const labels = (await getDictionary()).labels;
  return (
    <Pill tone={tone} dot={dot}>
      {labels.requestStages[stage]}
    </Pill>
  );
}

export async function PriorityPill({ priority }: { priority: MaintenancePriority }) {
  const labels = (await getDictionary()).labels;
  return (
    <Pill tone={PRIORITY_TONE[priority]} icon={priority === 'URGENT' ? AlertTriangle : undefined}>
      {labels.priorities[priority]}
    </Pill>
  );
}
