import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { z } from 'zod';
import { ArrowLeft, User } from 'lucide-react';
import { requireStaff, PERMISSIONS } from '@/lib/auth/session';
import { getPrintSettings, getTableTab } from '@/lib/salao/floor';
import { ROUND_STATUS_LABEL } from '@/lib/salao/status';
import { formatBRL } from '@/lib/money';
import { cn } from '@/lib/utils';
import { ButtonLink } from '@/components/ui/button';
import { StateChip } from '@/components/salao/table-card';
import { LiveRefresh } from '@/components/salao/live-refresh';
import { ReprintButton } from '@/components/salao/auto-printer';
import { CancelRoundButton, CancelTabPanel, CloseTabPanel, PrintBillButton } from '@/components/salao/close-tab';
import { billItems } from '@/lib/salao/ticket';

export const metadata = { title: 'Comanda' };

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza' });

/** Comanda completa de uma mesa: pedidos agrupados por horário, garçom, itens, status e total. */
export default async function TabPage({ params }: PageProps<'/admin/salao/mesa/[id]'>) {
  const ctx = await requireStaff([...PERMISSIONS.salon]);
  await connection();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [data, settings] = await Promise.all([getTableTab(id), getPrintSettings()]);
  if (!data) notFound();
  const live = data.rounds.filter((r) => r.status !== 'cancelled');
  const items = live.reduce((n, r) => n + r.items.reduce((m, i) => m + i.quantity, 0), 0);
  const inKitchen = live.filter((r) => r.status === 'accepted' || r.status === 'preparing').length;
  const bill = data.tab
    ? { tableLabel: data.table.label, openedAt: data.tab.openedAt, at: data.tab.openedAt, items: billItems(data.rounds), total: data.total }
    : null;

  return (
    <div className="space-y-5">
      <Link href="/admin/salao" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Todas as mesas
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-extrabold">{data.table.label}</h1>
            <StateChip state={data.state} />
          </div>
          {data.tab ? (
            <p className="text-sm text-muted">
              Aberta às {time.format(new Date(data.tab.openedAt))}
              {data.tab.waiterName ? ` por ${data.tab.waiterName}` : ''}
              {data.tab.billRequestedAt ? ` · conta pedida às ${time.format(new Date(data.tab.billRequestedAt))}` : ''}
            </p>
          ) : (
            <p className="text-sm text-muted">Mesa livre, sem comanda aberta.</p>
          )}
          <LiveRefresh />
        </div>
        <div className="rounded-2xl border border-line bg-white px-5 py-3 text-right">
          <p className="text-sm text-muted">
            Total da comanda · {items} {items === 1 ? 'item' : 'itens'}
          </p>
          <p className="font-display text-3xl font-extrabold tabular-nums" data-testid="tab-total">
            {formatBRL(data.total)}
          </p>
          <p className="text-xs text-muted">Sem taxa de serviço</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/garcom/mesa/${data.table.id}`} variant="outline">
          Lançar pedido nesta mesa
        </ButtonLink>
        {bill && data.total > 0 ? <PrintBillButton bill={bill} settings={settings} /> : null}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="space-y-3">
          {data.rounds.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line bg-white px-4 py-6 text-muted">Nenhum pedido nesta mesa.</p>
          ) : (
            <ol className="space-y-3" aria-label="Pedidos da comanda, por horário" data-testid="tab-rounds">
              {data.rounds.map((round) => {
                const cancelled = round.status === 'cancelled';
                return (
                  <li key={round.id} className={cn('space-y-3 rounded-2xl border border-line bg-white p-4', cancelled && 'opacity-60')} data-testid="tab-round">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm text-muted">
                        <span className="font-display text-lg font-bold tabular-nums text-fg">{time.format(new Date(round.createdAt))}</span> · {round.code}
                        {round.staffName ? (
                          <span className="ml-2 inline-flex items-center gap-1">
                            <User className="size-3.5" aria-hidden />
                            <span className="sr-only">Garçom: </span>
                            {round.staffName}
                          </span>
                        ) : null}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-mist px-2.5 py-1 text-xs font-bold">{ROUND_STATUS_LABEL[round.status] ?? round.status}</span>
                        {round.status === 'accepted' || round.status === 'preparing' || round.status === 'ready' ? (
                          <CancelRoundButton orderId={round.id} />
                        ) : null}
                        {!cancelled ? (
                          <ReprintButton
                            round={{
                              id: round.id,
                              code: round.code,
                              status: round.status,
                              tableLabel: data.table.label,
                              createdAt: round.createdAt,
                              staffName: round.staffName,
                              notes: round.notes,
                              items: round.items,
                            }}
                            settings={settings}
                          />
                        ) : null}
                      </div>
                    </div>
                    <table className="w-full text-sm">
                      <thead className="sr-only">
                        <tr>
                          <th>Item</th>
                          <th>Valor</th>
                        </tr>
                      </thead>
                      <tbody>
                        {round.items.map((item, i) => (
                          <tr key={`${round.id}-${i}`} className="align-top">
                            <td className="py-1 pr-3">
                              <span className="font-semibold">
                                {item.quantity}× {item.name}
                              </span>
                              {item.variantName ? <span className="text-muted"> · {item.variantName}</span> : null}
                              {item.details.length ? <span className="block text-muted">{item.details.join(' · ')}</span> : null}
                              {item.notes ? <span className="block font-semibold text-gold">Obs.: {item.notes}</span> : null}
                            </td>
                            <td className={cn('whitespace-nowrap py-1 text-right tabular-nums', cancelled && 'line-through')}>{formatBRL(item.lineTotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr>
                          <td className="pt-2 text-right text-muted">Subtotal do pedido</td>
                          <td className={cn('whitespace-nowrap pt-2 text-right font-bold tabular-nums', cancelled && 'line-through')}>
                            {formatBRL(round.total)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                    {round.notes ? <p className="text-sm font-semibold text-gold">Obs. do pedido: {round.notes}</p> : null}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
        {data.tab ? (
          <aside className="space-y-3 lg:sticky lg:top-4" aria-label="Conta da mesa">
            {data.total > 0 ? (
              <CloseTabPanel key={`${data.tab.id}-${data.total}`} tabId={data.tab.id} total={data.total} inKitchen={inKitchen} />
            ) : (
              <p className="rounded-2xl border border-line bg-white p-4 text-sm text-muted">
                Sem consumo para cobrar. Se a mesa foi aberta por engano, cancele a comanda abaixo.
              </p>
            )}
            <CancelTabPanel tabId={data.tab.id} hasConsumption={data.total > 0} canCancelWithConsumption={ctx.role === 'admin' || ctx.role === 'manager'} />
          </aside>
        ) : null}
      </div>
    </div>
  );
}
