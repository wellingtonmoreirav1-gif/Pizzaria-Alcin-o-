import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { z } from 'zod';
import { ArrowLeft } from 'lucide-react';
import { requireStaff, PERMISSIONS } from '@/lib/auth/session';
import { getClosedTab, getPrintSettings } from '@/lib/salao/floor';
import { TAB_PAYMENT_LABEL } from '@/lib/salao/payment';
import { billItems } from '@/lib/salao/ticket';
import { formatBRL } from '@/lib/money';
import { ButtonLink } from '@/components/ui/button';
import { Notice } from '@/components/ui/feedback';
import { PrintBillButton } from '@/components/salao/close-tab';

export const metadata = { title: 'Conta da mesa' };

const dateTime = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza' });

/** Recibo de uma conta encerrada: o que foi consumido, como foi pago e o troco. */
export default async function ClosedTabPage({ params, searchParams }: PageProps<'/admin/salao/contas/[id]'>) {
  await requireStaff([...PERMISSIONS.salon]);
  await connection();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [tab, settings, sp] = await Promise.all([getClosedTab(id), getPrintSettings(), searchParams]);
  if (!tab) notFound();
  const items = billItems(tab.rounds);
  const cancelled = tab.status === 'cancelled';
  const bill = {
    tableLabel: tab.tableLabel,
    openedAt: tab.openedAt,
    at: tab.closedAt,
    items,
    total: tab.total,
    payments: tab.payments.map((p) => ({ label: TAB_PAYMENT_LABEL[p.method], amount: p.amount, received: p.received })),
    change: tab.change,
  };

  return (
    <div className="space-y-5">
      <Link href="/admin/salao/contas" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Contas do salão
      </Link>
      {sp.fechada === '1' && !cancelled ? (
        <Notice tone="success" title={`Conta fechada. ${tab.tableLabel} está livre.`}>
          <ButtonLink href="/admin/salao" size="sm" variant="outline" className="mt-2">
            Voltar ao salão
          </ButtonLink>
        </Notice>
      ) : null}
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-extrabold">
          {tab.tableLabel} · {cancelled ? 'conta cancelada' : 'conta paga'}
        </h1>
        <p className="text-sm text-muted">
          Aberta {dateTime.format(new Date(tab.openedAt))}
          {tab.waiterName ? ` por ${tab.waiterName}` : ''} · {cancelled ? 'cancelada' : 'fechada'} {dateTime.format(new Date(tab.closedAt))}
          {tab.closedByName ? ` por ${tab.closedByName}` : ''}
        </p>
        {tab.cancelNote ? <p className="text-sm font-semibold">Motivo: {tab.cancelNote}</p> : null}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="rounded-2xl border border-line bg-white p-4" aria-label="Consumo">
          {items.length === 0 ? (
            <p className="text-sm text-muted">Nenhum item.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="sr-only">
                <tr>
                  <th>Item</th>
                  <th>Valor</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={`${item.name}-${item.variantName}-${item.details.join('|')}`} className="align-top">
                    <td className="py-1 pr-3">
                      <span className="font-semibold">
                        {item.quantity}× {item.name}
                      </span>
                      {item.variantName ? <span className="text-muted"> · {item.variantName}</span> : null}
                      {item.details.length ? <span className="block text-muted">{item.details.join(' · ')}</span> : null}
                    </td>
                    <td className="whitespace-nowrap py-1 text-right tabular-nums">{formatBRL(item.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-3 text-xs text-muted">
            {tab.rounds.length} {tab.rounds.length === 1 ? 'pedido' : 'pedidos'} na comanda · sem taxa de serviço
          </p>
        </section>

        <aside className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-label="Pagamento">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted">Total</span>
            <span className="font-display text-2xl font-extrabold tabular-nums">{cancelled ? '—' : formatBRL(tab.total)}</span>
          </div>
          {tab.payments.length ? (
            <ul className="space-y-1 text-sm" aria-label="Formas de pagamento">
              {tab.payments.map((p, i) => (
                <li key={`${p.method}-${i}`} className="flex justify-between gap-3">
                  <span>
                    {TAB_PAYMENT_LABEL[p.method]}
                    {p.received !== null && p.received > p.amount ? <span className="text-muted"> (recebido {formatBRL(p.received)})</span> : null}
                  </span>
                  <span className="tabular-nums">{formatBRL(p.amount)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {tab.change > 0 ? (
            <p className="flex justify-between text-sm font-bold">
              <span>Troco</span>
              <span className="tabular-nums">{formatBRL(tab.change)}</span>
            </p>
          ) : null}
          {!cancelled ? <PrintBillButton bill={bill} settings={settings} label="Imprimir recibo" /> : null}
        </aside>
      </div>
    </div>
  );
}
