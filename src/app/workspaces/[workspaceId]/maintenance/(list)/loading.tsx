import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableWrap, Td, Th } from '@/components/ui/table';
import { getDictionary } from '@/server/i18n';
const ROW_WIDTHS = [
  ['w-60', 'w-28', 'w-24', 'w-24'],
  ['w-48', 'w-20', 'w-20', 'w-24'],
  ['w-64', 'w-24', 'w-24', 'w-24'],
];

export default async function MaintenanceLoading() {
  const text = (await getDictionary()).maintenance.table;
  const columns = [
    text.request,
    text.location,
    text.priority,
    text.status,
    text.assignedTo,
    text.updated,
  ];
  return (
    <div
      aria-busy="true"
      aria-label={text.loading}
      className="flex animate-fade-in-late flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-36" />
      </div>
      <TableWrap>
        <Table>
          <thead>
            <tr>
              {columns.map((column) => (
                <Th key={column}>{column}</Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROW_WIDTHS.map(([title, location, assignee, updated], index) => (
              <tr key={index}>
                <Td>
                  <Skeleton className={`h-3 ${title}`} />
                </Td>
                <Td>
                  <Skeleton className={`h-3 ${location}`} />
                </Td>
                <Td>
                  <Skeleton className="h-5 w-15 rounded-full" />
                </Td>
                <Td>
                  <Skeleton className="h-5 w-20 rounded-full" />
                </Td>
                <Td>
                  <Skeleton className={`h-3 ${assignee}`} />
                </Td>
                <Td>
                  <Skeleton className={`h-3 ${updated}`} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
    </div>
  );
}
