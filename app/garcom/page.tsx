import { connection } from 'next/server';
import { requireStaff, PERMISSIONS } from '@/lib/auth/session';
import { getFloorTables } from '@/lib/salao/floor';
import { TABLE_STATE_LABEL, TABLE_STATE_PLURAL, type TableState } from '@/lib/salao/status';
import { TableCard, STATE_STYLE } from '@/components/salao/table-card';
import { cn } from '@/lib/utils';

export const metadata = { title: 'Mesas' };

const ORDER: TableState[] = ['ready', 'preparing', 'occupied', 'closing', 'free'];

export default async function WaiterHomePage() {
  await requireStaff([...PERMISSIONS.floor]);
  await connection();
  const tables = await getFloorTables();
  const counts = Object.fromEntries(ORDER.map((s) => [s, tables.filter((t) => t.state === s).length])) as Record<TableState, number>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-extrabold">Mesas</h1>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted" aria-label="Resumo das mesas">
          {ORDER.filter((s) => counts[s] > 0).map((s) => (
            <li key={s} className="inline-flex items-center gap-1.5">
              <span className={cn('size-2 rounded-full', STATE_STYLE[s].dot)} aria-hidden />
              {counts[s]} {counts[s] === 1 ? TABLE_STATE_LABEL[s].toLowerCase() : TABLE_STATE_PLURAL[s]}
            </li>
          ))}
        </ul>
      </div>
      {tables.length === 0 ? (
        <p className="rounded-2xl bg-surface px-4 py-6 text-muted">Nenhuma mesa cadastrada. Peça ao gerente para cadastrar em Painel → Mesas e impressão.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Mesas do salão">
          {tables.map((t) => (
            <li key={t.id}>
              <TableCard table={t} href={`/garcom/mesa/${t.id}`} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
