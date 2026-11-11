'use client';

import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TableWrap } from '@/components/ui/table';
import { useDictionary } from '@/components/i18n/locale-provider';

export default function MaintenanceError({ retry }: { error: Error; retry: () => void }) {
  const dictionary = useDictionary();
  const text = dictionary.maintenance.table;
  return (
    <TableWrap>
      <div role="alert" className="flex flex-col items-center gap-1.5 px-6 py-14 text-center">
        <span className="mb-1.5 grid size-10 place-items-center rounded-[10px] border border-border bg-surface text-danger-text shadow-1">
          <AlertCircle size={18} strokeWidth={1.75} aria-hidden />
        </span>
        <p className="text-h3">{text.loadFailed}</p>
        <p className="max-w-sm text-sm text-text-3">{text.loadFailedBody}</p>
        <Button size="sm" icon={RefreshCw} onClick={retry} className="mt-2">
          {dictionary.common.tryAgain}
        </Button>
      </div>
    </TableWrap>
  );
}
