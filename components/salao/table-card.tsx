import Link from 'next/link';
import { Clock, ReceiptText, User } from 'lucide-react';
import { formatBRL } from '@/lib/money';
import { cn } from '@/lib/utils';
import { TABLE_STATE_LABEL, type TableState } from '@/lib/salao/status';
import type { FloorTable } from '@/lib/salao/floor';

/** Cor de cada estado (borda, ponto e etiqueta). */
export const STATE_STYLE: Record<TableState, { ring: string; dot: string; chip: string }> = {
  free: { ring: 'ring-table-free/45', dot: 'bg-table-free', chip: 'bg-table-free/15 text-table-free' },
  occupied: { ring: 'ring-table-busy/60', dot: 'bg-table-busy', chip: 'bg-table-busy/15 text-table-busy' },
  preparing: { ring: 'ring-table-preparing/70', dot: 'bg-table-preparing', chip: 'bg-table-preparing/15 text-table-preparing' },
  ready: { ring: 'ring-table-ready/80', dot: 'bg-table-ready', chip: 'bg-table-ready/15 text-table-ready' },
  closing: { ring: 'ring-table-closing/60', dot: 'bg-table-closing', chip: 'bg-table-closing/20 text-table-closing' },
};

export function StateChip({ state, className }: { state: TableState; className?: string }) {
  const style = STATE_STYLE[state];
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold', style.chip, className)}>
      <span className={cn('size-2 rounded-full', style.dot)} aria-hidden />
      {TABLE_STATE_LABEL[state]}
    </span>
  );
}

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza' });

/** Cartão de uma mesa na grade (celular do garçom e painel do salão). */
export function TableCard({ table, href }: { table: FloorTable; href: string }) {
  const style = STATE_STYLE[table.state];
  const busy = table.state !== 'free';
  return (
    <Link
      href={href}
      className={cn(
        'group flex min-h-32 flex-col justify-between gap-3 rounded-2xl bg-surface p-4 ring-2 transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100',
        style.ring,
      )}
      data-testid="table-card"
      data-state={table.state}
    >
      <div className="space-y-1.5">
        <span className="block truncate font-display text-xl font-extrabold leading-tight">{table.label}</span>
        <StateChip state={table.state} />
      </div>
      {busy ? (
        <div className="space-y-0.5 text-sm text-muted">
          <p className="whitespace-nowrap font-display text-lg font-bold tabular-nums text-fg">
            <span className="sr-only">Consumo: </span>
            {formatBRL(table.total)}
          </p>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <ReceiptText className="size-3.5" aria-hidden />
              {table.rounds} {table.rounds === 1 ? 'pedido' : 'pedidos'}
            </span>
            {table.openedAt ? (
              <span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
                <Clock className="size-3.5" aria-hidden />
                <span className="sr-only">Aberta às </span>
                {time.format(new Date(table.openedAt))}
              </span>
            ) : null}
          </p>
          {table.waiterName ? (
            <p className="inline-flex max-w-full items-center gap-1 truncate">
              <User className="size-3.5 shrink-0" aria-hidden />
              <span className="sr-only">Garçom: </span>
              {table.waiterName}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-muted">Toque para abrir</p>
      )}
    </Link>
  );
}
