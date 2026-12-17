import { connection } from 'next/server';
import { requireStaff, PERMISSIONS } from '@/lib/auth/session';
import { getFloorTables, getPrintSettings, getRecentRounds } from '@/lib/salao/floor';
import { TABLE_STATE_LABEL, TABLE_STATE_PLURAL, type TableState } from '@/lib/salao/status';
import { formatBRL, type Cents } from '@/lib/money';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/admin/fields';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { TableCard, STATE_STYLE } from '@/components/salao/table-card';
import { LiveRefresh } from '@/components/salao/live-refresh';
import { AutoPrinter } from '@/components/salao/auto-printer';

export const metadata = { title: 'Salão' };

const ORDER: TableState[] = ['ready', 'preparing', 'occupied', 'closing', 'free'];

/** Painel do salão no notebook do caixa: todas as mesas, consumo em aberto e impressão dos pedidos. */
export default async function SalonPage() {
  await requireStaff([...PERMISSIONS.salon]);
  await connection();
  const [tables, rounds, settings] = await Promise.all([getFloorTables(), getRecentRounds(), getPrintSettings()]);
  const counts = Object.fromEntries(ORDER.map((s) => [s, tables.filter((t) => t.state === s).length])) as Record<TableState, number>;
  const open = tables.filter((t) => t.state !== 'free');
  const openTotal = open.reduce((sum, t) => sum + t.total, 0) as Cents;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Salão"
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <LiveRefresh />
            <span>
              {open.length} {open.length === 1 ? 'mesa aberta' : 'mesas abertas'} · consumo em aberto{' '}
              <strong className="text-fg">{formatBRL(openTotal)}</strong>
            </span>
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/admin/salao/contas" variant="outline" size="sm">
              Contas fechadas
            </ButtonLink>
            <ButtonLink href="/garcom" variant="outline" size="sm">
              Lançar pedido (tela do garçom)
            </ButtonLink>
          </div>
        }
      />
      <AutoPrinter rounds={rounds} settings={settings} />
      {tables.length === 0 ? (
        <EmptyState title="Nenhuma mesa cadastrada">Cadastre as mesas em Painel → Mesas e impressão.</EmptyState>
      ) : (
        <>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted" aria-label="Resumo das mesas">
            {ORDER.filter((s) => counts[s] > 0).map((s) => (
              <li key={s} className="inline-flex items-center gap-1.5">
                <span className={cn('size-2.5 rounded-full', STATE_STYLE[s].dot)} aria-hidden />
                {counts[s]} {counts[s] === 1 ? TABLE_STATE_LABEL[s].toLowerCase() : TABLE_STATE_PLURAL[s]}
              </li>
            ))}
          </ul>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6" aria-label="Mesas do salão">
            {tables.map((t) => (
              <li key={t.id}>
                <TableCard table={t} href={`/admin/salao/mesa/${t.id}`} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
