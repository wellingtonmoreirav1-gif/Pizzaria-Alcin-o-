import Link from 'next/link';
import { connection } from 'next/server';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { requireStaff, PERMISSIONS } from '@/lib/auth/session';
import { getClosedTabs } from '@/lib/salao/floor';
import { historyDay } from '@/lib/salao/status';
import { TAB_PAYMENT_LABEL, TAB_PAYMENT_METHODS } from '@/lib/salao/payment';
import { formatBRL, type Cents } from '@/lib/money';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/admin/fields';
import { EmptyState } from '@/components/ui/feedback';

export const metadata = { title: 'Contas do salão' };

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza' });
const dayLabel = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', timeZone: 'UTC' });
const firstUpper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Histórico das contas fechadas e canceladas do dia, com o resumo por forma de pagamento. */
export default async function TabsHistoryPage({ searchParams }: PageProps<'/admin/salao/contas'>) {
  await requireStaff([...PERMISSIONS.salon]);
  await connection();
  const sp = await searchParams;
  const range = historyDay(typeof sp.dia === 'string' ? sp.dia : undefined, new Date());
  const tabs = await getClosedTabs(range.from, range.to);
  const closed = tabs.filter((t) => t.status === 'closed');
  const total = closed.reduce((sum, t) => sum + t.total, 0) as Cents;
  const byMethod = TAB_PAYMENT_METHODS.map((m) => ({
    method: m,
    amount: closed.reduce((sum, t) => sum + t.payments.filter((p) => p.method === m).reduce((s, p) => s + p.amount, 0), 0) as Cents,
  })).filter((x) => x.amount > 0);
  const change = closed.reduce((sum, t) => sum + t.change, 0) as Cents;

  return (
    <div className="space-y-5">
      <Link href="/admin/salao" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Salão
      </Link>
      <PageHeader title="Contas do salão" description="Contas pagas e canceladas. Só as pagas entram nas vendas e nos relatórios." />

      <nav className="flex items-center gap-2" aria-label="Escolher o dia">
        <Link
          href={`/admin/salao/contas?dia=${range.prev}`}
          className="inline-flex size-11 items-center justify-center rounded-xl border border-line bg-white hover:border-muted"
          aria-label="Dia anterior"
        >
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
        <p className="min-w-0 flex-1 text-center font-semibold sm:flex-none sm:px-4">
          {range.isToday ? `Hoje, ${dayLabel(range.day)}` : firstUpper(dayLabel(range.day))}
        </p>
        {range.next ? (
          <Link
            href={`/admin/salao/contas?dia=${range.next}`}
            className="inline-flex size-11 items-center justify-center rounded-xl border border-line bg-white hover:border-muted"
            aria-label="Dia seguinte"
          >
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <span className="size-11" aria-hidden />
        )}
      </nav>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Resumo do dia">
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-semibold text-muted">Recebido nas mesas</p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums" data-testid="history-total">
            {formatBRL(total)}
          </p>
          <p className="mt-1 text-xs text-muted">
            {closed.length} {closed.length === 1 ? 'conta paga' : 'contas pagas'}
          </p>
        </div>
        {byMethod.map((x) => (
          <div key={x.method} className="rounded-2xl border border-line bg-white p-4">
            <p className="text-xs font-semibold text-muted">{TAB_PAYMENT_LABEL[x.method]}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{formatBRL(x.amount)}</p>
            {x.method === 'cash' && change > 0 ? <p className="mt-1 text-xs text-muted">Troco dado: {formatBRL(change)}</p> : null}
          </div>
        ))}
      </section>

      {tabs.length === 0 ? (
        <EmptyState title="Nenhuma conta encerrada neste dia">As contas aparecem aqui assim que forem fechadas no salão.</EmptyState>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white" aria-label="Contas encerradas">
          {tabs.map((t) => (
            <li key={t.id}>
              <Link
                href={`/admin/salao/contas/${t.id}`}
                className={cn('flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 hover:bg-mist', t.status === 'cancelled' && 'text-muted')}
                data-testid="history-row"
              >
                <span className="min-w-0">
                  <span className="font-display text-lg font-bold text-fg">{t.tableLabel}</span>
                  <span className="ml-2 text-sm text-muted">
                    {time.format(new Date(t.openedAt))}–{time.format(new Date(t.closedAt))}
                    {t.closedByName ? ` · fechou: ${t.closedByName}` : ''}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-sm text-muted">
                    {t.status === 'cancelled' ? 'Cancelada' : [...new Set(t.payments.map((p) => TAB_PAYMENT_LABEL[p.method]))].join(' + ')}
                  </span>
                  <span className={cn('font-bold tabular-nums', t.status === 'cancelled' && 'line-through')}>
                    {t.status === 'cancelled' ? '—' : formatBRL(t.total)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
