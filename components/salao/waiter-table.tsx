'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { ArrowLeft, Check, ChefHat, Minus, Pencil, Plus, ReceiptText, Trash2, X } from 'lucide-react';
import type { Catalog } from '@/types/catalog';
import type { TableTab, Round } from '@/lib/salao/floor';
import { ROUND_STATUS_LABEL } from '@/lib/salao/status';
import { formatBRL, type Cents } from '@/lib/money';
import { cn } from '@/lib/utils';
import { useNow } from '@/lib/use-now';
import { toSelection, useCart } from '@/components/cart/cart-context';
import { useProductDialog } from '@/components/storefront/product-dialog-context';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { cancelRoundAction, markDeliveredAction, requestBillAction, sendRoundAction } from '@/app/garcom/actions';
import { StateChip } from './table-card';
import { WaiterMenu } from './waiter-menu';

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza' });
const OFFICE_ROLES = ['admin', 'manager', 'attendant'];

function newKey() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

/**
 * Chave do envio desta mesa, guardada no aparelho até o pedido ser aceito pelo servidor:
 * se a internet cair no meio e o garçom tocar de novo, a cozinha não recebe o pedido duas vezes.
 */
function useSendKey(tableId: string) {
  const storage = `alcinao:garcom:${tableId}:chave`;
  const [key, setKey] = useState<string | null>(null);
  useEffect(() => {
    let value: string | null = null;
    try {
      value = window.localStorage.getItem(storage);
      if (!value) {
        value = newKey();
        window.localStorage.setItem(storage, value);
      }
    } catch {
      value = newKey();
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chave lida do aparelho (sistema externo) depois de hidratar
    setKey(value);
  }, [storage]);
  const renew = () => {
    const value = newKey();
    try {
      window.localStorage.setItem(storage, value);
    } catch {
      // ignorado
    }
    setKey(value);
  };
  return { key, renew };
}

export function WaiterTable({ data, catalog, userId, role }: { data: TableTab; catalog: Catalog; userId: string; role: string }) {
  const router = useRouter();
  const cart = useCart();
  const dialog = useProductDialog();
  const toast = useToast();
  const now = useNow(catalog.fetchedAt);
  const { key, renew } = useSendKey(data.table.id);
  const [view, setView] = useState<'mesa' | 'cardapio'>('mesa');
  const [notes, setNotes] = useState('');
  const [lineErrors, setLineErrors] = useState<Record<string, string>>({});
  const [sending, startSending] = useTransition();
  const draftTotal = cart.estimatedTotal as Cents;
  const tabOpen = data.tab?.status === 'open';

  function send() {
    if (!key || cart.lines.length === 0) return;
    const lines = cart.lines;
    startSending(async () => {
      setLineErrors({});
      const result = await sendRoundAction({
        tableId: data.table.id,
        idempotencyKey: key,
        items: lines.map(toSelection),
        notes: notes.trim() || null,
      });
      if (result.ok) {
        cart.clear();
        setNotes('');
        renew();
        toast(result.replayed ? 'Este pedido já estava na cozinha.' : `Pedido enviado para a cozinha (${result.code}).`);
        router.refresh();
        return;
      }
      if (result.conflict) renew();
      if (result.items) {
        setLineErrors(Object.fromEntries(result.items.map((i) => [lines[i.index]?.lineId ?? '', i.message])));
      }
      toast(result.message, 'error');
    });
  }

  if (view === 'cardapio') {
    return (
      <div className="space-y-4 pb-28">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setView('mesa')} className="glass grid size-11 place-items-center rounded-full" aria-label="Voltar para a mesa">
            <ArrowLeft className="size-5" aria-hidden />
          </button>
          <h1 className="font-display text-2xl font-extrabold">Cardápio · {data.table.label}</h1>
        </div>
        <WaiterMenu catalog={catalog} now={now} />
        <BottomBar>
          <Button size="lg" className="w-full" onClick={() => setView('mesa')} data-testid="waiter-review">
            {cart.count > 0 ? `Conferir pedido · ${cart.count} ${cart.count === 1 ? 'item' : 'itens'} · ${formatBRL(draftTotal)}` : 'Voltar para a mesa'}
          </Button>
        </BottomBar>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-28">
      <header className="space-y-2">
        <Link href="/garcom" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-fg">
          <ArrowLeft className="size-4" aria-hidden /> Todas as mesas
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-extrabold">{data.table.label}</h1>
          <StateChip state={data.state} />
        </div>
        {data.tab ? (
          <p className="text-sm text-muted">
            Aberta às {time.format(new Date(data.tab.openedAt))}
            {data.tab.waiterName ? ` por ${data.tab.waiterName}` : ''} · consumo{' '}
            <strong className="font-display text-base text-fg tabular-nums">{formatBRL(data.total)}</strong>
          </p>
        ) : (
          <p className="text-sm text-muted">Mesa livre. O primeiro pedido enviado abre a conta.</p>
        )}
      </header>

      {!data.table.isActive ? (
        <p className="rounded-2xl bg-warning-50 px-4 py-3 text-sm text-warning-600" role="alert">
          Esta mesa foi desativada no painel. Peça ao gerente para reativar.
        </p>
      ) : null}

      <section aria-labelledby="novo-pedido" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="novo-pedido" className="font-display text-xl font-bold">
            Novo pedido
          </h2>
          {cart.lines.length > 0 ? (
            <span className="text-sm text-muted">
              {cart.count} {cart.count === 1 ? 'item' : 'itens'}
            </span>
          ) : null}
        </div>
        {cart.lines.length === 0 ? (
          <button
            type="button"
            onClick={() => setView('cardapio')}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line px-4 py-6 text-base font-semibold text-muted-strong transition-colors duration-150 hover:border-gold hover:text-fg"
            data-testid="waiter-add-items"
          >
            <Plus className="size-5" aria-hidden /> Adicionar itens do cardápio
          </button>
        ) : (
          <>
            <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-surface" data-testid="waiter-draft">
              {cart.lines.map((line) => (
                <li key={line.lineId} className="space-y-2 px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold leading-tight">{line.name}</p>
                      {line.variantName ? <p className="text-sm text-muted">{line.variantName}</p> : null}
                      {line.summary.length ? <p className="text-sm text-muted">{line.summary.join(' · ')}</p> : null}
                      {line.notes ? <p className="text-sm text-gold">Obs.: {line.notes}</p> : null}
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums">{formatBRL((line.unitPrice * line.quantity) as Cents)}</span>
                  </div>
                  {lineErrors[line.lineId] ? (
                    <p className="text-sm font-semibold text-danger" role="alert">
                      {lineErrors[line.lineId]}
                    </p>
                  ) : null}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <IconButton
                        label={`Diminuir ${line.name}`}
                        onClick={() => cart.setQuantity(line.lineId, line.quantity - 1)}
                        disabled={line.quantity <= 1}
                      >
                        <Minus className="size-4" aria-hidden />
                      </IconButton>
                      <span className="w-8 text-center font-bold tabular-nums">
                        <span className="sr-only">Quantidade: </span>
                        {line.quantity}
                      </span>
                      <IconButton
                        label={`Aumentar ${line.name}`}
                        onClick={() => cart.setQuantity(line.lineId, line.quantity + 1)}
                        disabled={line.quantity >= line.maxQuantity}
                      >
                        <Plus className="size-4" aria-hidden />
                      </IconButton>
                    </div>
                    <div className="flex items-center gap-1">
                      <IconButton
                        label={`Mudar ${line.name}`}
                        onClick={() => {
                          const product = catalog.products.find((p) => p.id === line.productId);
                          if (product) dialog.open(product, catalog.fetchedAt, line);
                        }}
                      >
                        <Pencil className="size-4" aria-hidden />
                      </IconButton>
                      <IconButton label={`Tirar ${line.name}`} onClick={() => cart.remove(line.lineId)}>
                        <Trash2 className="size-4" aria-hidden />
                      </IconButton>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setView('cardapio')}
              className="inline-flex min-h-11 items-center gap-2 font-semibold text-gold"
              data-testid="waiter-more-items"
            >
              <Plus className="size-4" aria-hidden /> Adicionar mais itens
            </button>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Observação para a cozinha (opcional)</span>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={200}
                rows={2}
                placeholder="Ex.: servir tudo junto, cliente com pressa"
                className="w-full rounded-2xl bg-surface px-4 py-3 text-base ring-1 ring-line outline-none focus:ring-2 focus:ring-gold"
              />
            </label>
          </>
        )}
      </section>

      <section aria-labelledby="pedidos-mesa" className="space-y-3">
        <h2 id="pedidos-mesa" className="font-display text-xl font-bold">
          Pedidos da mesa
        </h2>
        {data.rounds.length === 0 ? (
          <p className="rounded-2xl bg-surface px-4 py-5 text-sm text-muted">Nenhum pedido enviado ainda.</p>
        ) : (
          <ol className="space-y-3" data-testid="waiter-rounds">
            {[...data.rounds].reverse().map((round) => (
              <RoundCard
                key={round.id}
                round={round}
                canCancel={round.status === 'accepted' && (round.staffId === userId || OFFICE_ROLES.includes(role))}
                onChanged={() => router.refresh()}
              />
            ))}
          </ol>
        )}
      </section>

      <BottomBar>
        {cart.lines.length > 0 ? (
          <Button size="lg" className="w-full" onClick={send} loading={sending} disabled={sending || !key || !data.table.isActive} data-testid="waiter-send">
            <ChefHat className="size-5" aria-hidden />
            {sending ? 'Enviando…' : `Enviar para a cozinha · ${formatBRL(draftTotal)}`}
          </Button>
        ) : data.tab ? (
          <BillButton tabId={data.tab.id} requested={!tabOpen} onDone={() => router.refresh()} />
        ) : (
          <Button size="lg" className="w-full" onClick={() => setView('cardapio')}>
            <Plus className="size-5" aria-hidden /> Abrir mesa com um pedido
          </Button>
        )}
      </BottomBar>
    </div>
  );
}

function RoundCard({ round, canCancel, onChanged }: { round: Round; canCancel: boolean; onChanged: () => void }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const result = await action();
      toast(result.message, result.ok ? 'success' : 'error');
      if (result.ok) onChanged();
    });
  const cancelled = round.status === 'cancelled';
  return (
    <li
      className={cn(
        'space-y-3 rounded-2xl bg-surface p-4 ring-1',
        round.status === 'ready' ? 'ring-2 ring-table-ready' : 'ring-line',
        cancelled && 'opacity-60',
      )}
      data-testid="waiter-round"
      data-status={round.status}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          <span className="font-semibold text-fg tabular-nums">{time.format(new Date(round.createdAt))}</span>
          {round.staffName ? ` · ${round.staffName}` : ''} · {round.code}
        </p>
        <RoundStatus status={round.status} />
      </div>
      <ul className="space-y-1.5">
        {round.items.map((item, i) => (
          <li key={`${round.id}-${i}`} className="flex justify-between gap-3">
            <span className="min-w-0">
              <span className="font-semibold">
                {item.quantity}× {item.name}
              </span>
              {item.variantName ? <span className="text-muted"> · {item.variantName}</span> : null}
              {item.details.length ? <span className="block text-sm text-muted">{item.details.join(' · ')}</span> : null}
              {item.notes ? <span className="block text-sm text-gold">Obs.: {item.notes}</span> : null}
            </span>
            <span className={cn('shrink-0 tabular-nums', cancelled && 'line-through')}>{formatBRL(item.lineTotal)}</span>
          </li>
        ))}
      </ul>
      {round.notes ? <p className="text-sm text-gold">Obs. do pedido: {round.notes}</p> : null}
      {round.status === 'ready' || canCancel ? (
        <div className="flex flex-wrap gap-2">
          {round.status === 'ready' ? (
            <Button size="sm" onClick={() => run(() => markDeliveredAction(round.id))} loading={pending} disabled={pending}>
              <Check className="size-4" aria-hidden /> Levei à mesa
            </Button>
          ) : null}
          {canCancel ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (window.confirm('Cancelar este pedido? A cozinha ainda não começou a preparar.')) run(() => cancelRoundAction(round.id));
              }}
              loading={pending}
              disabled={pending}
            >
              <X className="size-4" aria-hidden /> Cancelar pedido
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function RoundStatus({ status }: { status: Round['status'] }) {
  const style =
    status === 'ready'
      ? 'bg-table-ready/15 text-table-ready'
      : status === 'accepted' || status === 'preparing'
        ? 'bg-table-preparing/15 text-table-preparing'
        : status === 'completed'
          ? 'bg-table-free/15 text-table-free'
          : 'bg-table-closing/20 text-table-closing';
  return <span className={cn('rounded-full px-2.5 py-1 text-xs font-bold', style)}>{ROUND_STATUS_LABEL[status] ?? status}</span>;
}

function BillButton({ tabId, requested, onDone }: { tabId: string; requested: boolean; onDone: () => void }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  if (requested) {
    return (
      <p
        className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-table-closing/20 px-4 text-center font-semibold text-table-closing"
        role="status"
      >
        <ReceiptText className="size-5" aria-hidden /> Conta pedida: o caixa fecha a mesa
      </p>
    );
  }
  return (
    <Button
      size="lg"
      variant="outline"
      className="w-full"
      loading={pending}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const result = await requestBillAction(tabId);
          toast(result.message, result.ok ? 'success' : 'error');
          if (result.ok) onDone();
        })
      }
      data-testid="waiter-request-bill"
    >
      <ReceiptText className="size-5" aria-hidden /> Cliente pediu a conta
    </Button>
  );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="grid size-11 place-items-center rounded-full bg-mist transition-colors duration-150 hover:bg-line disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** Barra fixa embaixo (área do polegar), acima da barra de gestos do celular. */
function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
      <div className="mx-auto max-w-3xl">{children}</div>
    </div>
  );
}
