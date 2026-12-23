import Link from 'next/link';
import { Pencil, Vote, X } from 'lucide-react';
import type { ResidentType } from '@/generated/prisma/client';
import { toIsoDate, type CalendarDay } from '@/lib/calendar';
import { cairoDateOf } from '@/lib/dates';
import { formatCairoDate } from '@/lib/format';
import type { Dictionary, Locale } from '@/lib/i18n';
import { getDictionary, getLocale } from '@/server/i18n';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Money } from '@/components/ui/money';
import { Badge } from '@/components/ui/pill';
import { AddResidentForm } from './add-resident-form';
import { ResidentActions } from './resident-actions';
import { MoveInDateButton } from './move-in-date-button';
import { isolate } from '@/lib/bidi';

type Residency = {
  id: string;
  type: ResidentType;
  isRepresentative: boolean;
  startDate: Date;
  endDate: Date | null;
  user: { id: string; name: string; avatarUrl: string | null };
};

export type UnitPanelData = {
  id: string;
  number: string;
  buildingName: string;
  floor: number;
  areaSqm: number;
  occupants: number;
  balance: number | null;
  current: Residency[];
  past: Residency[];
};

type UnitPanelProps = {
  workspaceId: string;
  unit: UnitPanelData;
  canManage: boolean;
  candidates: { userId: string; name: string }[];
  closeHref: string;
  editHref: string;
  statementHref: string | null;
  inviteHref: string;
  today: CalendarDay;
};

function ResidentRow({
  workspaceId,
  unitNumber,
  residency,
  canManage,
  dictionary,
  locale,
  today,
}: {
  workspaceId: string;
  unitNumber: string;
  residency: Residency;
  canManage: boolean;
  dictionary: Dictionary;
  locale: Locale;
  today: CalendarDay;
}) {
  const text = dictionary.units.panel;
  return (
    <li className="flex gap-3 border-b border-border px-5 py-3.5 last:border-b-0">
      <Avatar name={residency.user.name} src={residency.user.avatarUrl} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {residency.user.name}
          {residency.isRepresentative && <Badge icon={Vote}>{text.representative}</Badge>}
        </p>
        <p className="text-xs text-text-3">
          {text.since(
            dictionary.labels.residentTypes[residency.type],
            formatCairoDate(residency.startDate, locale),
          )}
        </p>
        {canManage && (
          <div className="mt-2 flex flex-col items-start gap-1.5">
            <MoveInDateButton
              workspaceId={workspaceId}
              residencyId={residency.id}
              residentName={residency.user.name}
              movedIn={cairoDateOf(residency.startDate)}
              today={toIsoDate(today)}
            />
            <ResidentActions
              workspaceId={workspaceId}
              residencyId={residency.id}
              residentName={residency.user.name}
              unitNumber={unitNumber}
              isRepresentative={residency.isRepresentative}
            />
          </div>
        )}
      </div>
    </li>
  );
}

export async function UnitPanel({
  workspaceId,
  unit,
  canManage,
  candidates,
  closeHref,
  editHref,
  statementHref,
  inviteHref,
  today,
}: UnitPanelProps) {
  const representative = unit.current.find((residency) => residency.isRepresentative);
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.units.panel;

  return (
    <Card className="flex flex-col">
      <header className="flex items-start gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-h2">{unit.number}</h2>
          <p className="text-sm text-text-3">
            {text.meta(isolate(unit.buildingName), unit.floor, unit.areaSqm, unit.occupants)}
          </p>
        </div>
        {canManage && (
          <ButtonLink
            href={editHref}
            scroll={false}
            variant="ghost"
            size="sm"
            iconOnly
            icon={Pencil}
            aria-label={text.edit(unit.number)}
          />
        )}
        <ButtonLink
          href={closeHref}
          scroll={false}
          variant="ghost"
          size="sm"
          iconOnly
          icon={X}
          aria-label={text.close}
        />
      </header>

      {unit.balance !== null && statementHref && (
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5 text-base">
          <span className="text-text-2">{text.balance}</span>
          <span className="flex items-center gap-3">
            <Money piasters={unit.balance} tone="auto" className="font-semibold" />
            <Link
              href={statementHref}
              className="font-medium text-accent-text no-underline hover:underline"
            >
              {text.statement}
            </Link>
          </span>
        </div>
      )}

      <section className="border-b border-border">
        <div className="flex items-baseline justify-between gap-3 px-5 pt-4 pb-2">
          <h3 className="text-h3">{text.residents}</h3>
          <span className="text-xs text-text-3">{text.representativeVotes}</span>
        </div>
        {unit.current.length === 0 ? (
          <p className="px-5 pb-4 text-sm text-text-3">{text.nobody}</p>
        ) : (
          <ul>
            {unit.current.map((residency) => (
              <ResidentRow
                key={residency.id}
                workspaceId={workspaceId}
                unitNumber={unit.number}
                residency={residency}
                canManage={canManage}
                dictionary={dictionary}
                locale={locale}
                today={today}
              />
            ))}
          </ul>
        )}
      </section>

      {unit.past.length > 0 && (
        <details className="border-b border-border px-5 py-3 text-sm">
          <summary className="cursor-pointer text-text-2">
            {text.pastResidents(unit.past.length)}
          </summary>
          <ul className="mt-2 flex flex-col gap-1 text-text-3">
            {unit.past.map((residency) => (
              <li key={residency.id}>
                {text.pastLine(
                  residency.user.name,
                  dictionary.labels.residentTypes[residency.type],
                  residency.endDate ? formatCairoDate(residency.endDate, locale) : '',
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      {canManage && (
        <div className="p-5">
          <AddResidentForm
            workspaceId={workspaceId}
            unitId={unit.id}
            unitNumber={unit.number}
            members={candidates}
            representativeName={representative?.user.name ?? null}
            inviteHref={inviteHref}
            today={today}
          />
        </div>
      )}
    </Card>
  );
}
