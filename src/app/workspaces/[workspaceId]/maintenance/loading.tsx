import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableWrap, Td, Th } from '@/components/ui/table';

const COLUMNS = ['Request', 'Location', 'Priority', 'Status', 'Assigned to', 'Updated'];
const ROW_WIDTHS = [
  ['w-60', 'w-28', 'w-24', 'w-24'],
  ['w-48', 'w-20', 'w-20', 'w-24'],
  ['w-64', 'w-24', 'w-24', 'w-24'],
];

export default function MaintenanceLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading requests"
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
              {COLUMNS.map((column) => (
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
