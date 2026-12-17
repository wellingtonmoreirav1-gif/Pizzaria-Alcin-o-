'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { Ban, ChefHat, Plus, Printer, Trash2, Users } from 'lucide-react';
import { formatBRL, parseBRLInput, type Cents } from '@/lib/money';
import {
  paymentProblem,
  splitEvenly,
  summarizePayments,
  TAB_PAYMENT_LABEL,
  TAB_PAYMENT_METHODS,
  type PaymentLine,
  type TabPaymentMethod,
} from '@/lib/salao/payment';
import { renderBillHtml, type BillTicket } from '@/lib/salao/ticket';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { cancelRoundFromSalonAction, cancelTabAction, closeTabAction, serveRoundsAction } from '@/app/admin/(painel)/salao/actions';
import { printHtml } from './print';
import type { PrintSettings } from './auto-printer';

type Draft = { key: number; method: TabPaymentMethod; amount: string; received: string };

const toInput = (cents: Cents) => (cents / 100).toFixed(2).replace('.', ',');
let nextKey = 1;

function toLines(drafts: Draft[]): PaymentLine[] {
  return drafts.map((d) => ({
    method: d.method,
    amount: parseBRLInput(d.amount) ?? 0,
    received: d.method === 'cash' ? parseBRLInput(d.received) : null,
  }));
}

/** Botão "Imprimir conta" (conferência antes de pagar, ou recibo depois de fechar). */
export function PrintBillButton({ bill, settings, label = 'Imprimir conta' }: { bill: BillTicket; settings: PrintSettings; label?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="outline"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await printHtml(renderBillHtml({ ...bill, at: bill.payments?.length ? bill.at : new Date().toISOString() }, settings));
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? null : <Printer className="size-4" aria-hidden />}
      {label}
    </Button>
  );
}

/**
 * Fechar conta no caixa: uma ou várias formas de pagamento (conta dividida), troco do dinheiro
 * e conferência ao vivo de quanto falta. Só libera o botão quando os valores fecham o total.
 */
export function CloseTabPanel({ tabId, total, inKitchen }: { tabId: string; total: Cents; inKitchen: number }) {
  const router = useRouter();
  const toast = useToast();
  const uid = useId();
  const [drafts, setDrafts] = useState<Draft[]>([{ key: nextKey++, method: 'pix', amount: toInput(total), received: '' }]);
  const [people, setPeople] = useState(2);
  const [message, setMessage] = useState<string | null>(null);
  const [closing, startClose] = useTransition();
  const [serving, startServe] = useTransition();

  const lines = toLines(drafts);
  const summary = summarizePayments(total, lines);
  const problem = inKitchen > 0 ? 'Ainda tem pedido na cozinha.' : paymentProblem(total, lines);

  const update = (key: number, patch: Partial<Draft>) => setDrafts((list) => list.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const addLine = () => setDrafts((list) => [...list, { key: nextKey++, method: 'cash', amount: toInput(Math.max(0, summary.remaining)), received: '' }]);
  const split = () => {
    const method = drafts[0]?.method ?? 'pix';
    setDrafts(
      splitEvenly(total, people)
        .filter((part) => part > 0)
        .map((part) => ({ key: nextKey++, method, amount: toInput(part), received: '' })),
    );
  };

  const submit = () => {
    if (problem || closing) return;
    setMessage(null);
    startClose(async () => {
      const result = await closeTabAction({ tabId, payments: lines });
      if (result.ok) {
        // A página do recibo já confirma ("Conta fechada. Mesa X está livre.").
        router.push(`/admin/salao/contas/${tabId}?fechada=1`);
      } else {
        setMessage(result.message);
      }
    });
  };

  return (
    <section aria-labelledby={`${uid}-title`} className="space-y-4 rounded-2xl border border-line bg-white p-4 sm:p-5" data-testid="close-tab">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`${uid}-title`} className="font-display text-xl font-bold">
          Fechar conta
        </h2>
        <p className="text-sm text-muted">
          Total <span className="font-display text-xl font-extrabold tabular-nums text-fg">{formatBRL(total)}</span>
        </p>
      </div>

      {inKitchen > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gold/10 px-4 py-3 text-sm">
          <p className="flex items-center gap-2 font-semibold">
            <ChefHat className="size-4" aria-hidden />
            {inKitchen === 1 ? '1 pedido ainda está na cozinha.' : `${inKitchen} pedidos ainda estão na cozinha.`}
          </p>
          <Button
            size="sm"
            variant="outline"
            loading={serving}
            onClick={() =>
              startServe(async () => {
                const result = await serveRoundsAction(tabId);
                toast(result.message, result.ok ? 'success' : 'error');
                if (result.ok) router.refresh();
              })
            }
          >
            Já foi servido: marcar pronto
          </Button>
        </div>
      ) : null}

      <ol className="space-y-3" aria-label="Pagamentos">
        {drafts.map((draft, index) => {
          const line = lines[index];
          const change = draft.method === 'cash' && line?.received != null && line.received > line.amount ? line.received - line.amount : 0;
          return (
            <li key={draft.key} className="space-y-3 rounded-xl border border-line p-3" data-testid="payment-line">
              <fieldset className="flex flex-wrap gap-2">
                <legend className="sr-only">Forma de pagamento {index + 1}</legend>
                {TAB_PAYMENT_METHODS.map((method) => (
                  <label
                    key={method}
                    className={cn(
                      'inline-flex min-h-10 cursor-pointer items-center rounded-xl border px-3 text-sm font-semibold transition-colors duration-150',
                      draft.method === method ? 'border-fg bg-fg text-canvas' : 'border-line hover:border-muted',
                    )}
                  >
                    <input
                      type="radio"
                      className="sr-only"
                      name={`${uid}-method-${draft.key}`}
                      value={method}
                      checked={draft.method === method}
                      onChange={() => update(draft.key, { method, received: method === 'cash' ? draft.received : '' })}
                    />
                    {TAB_PAYMENT_LABEL[method]}
                  </label>
                ))}
              </fieldset>
              <div className="flex flex-wrap items-end gap-3">
                <label className="grid gap-1 text-sm font-semibold">
                  Valor
                  <input
                    inputMode="decimal"
                    className="h-11 w-36 rounded-xl border border-line px-3 text-right text-base tabular-nums"
                    value={draft.amount}
                    onChange={(e) => update(draft.key, { amount: e.target.value })}
                    aria-describedby={`${uid}-summary`}
                  />
                </label>
                {draft.method === 'cash' ? (
                  <label className="grid gap-1 text-sm font-semibold">
                    Cliente entregou
                    <input
                      inputMode="decimal"
                      placeholder="opcional"
                      className="h-11 w-36 rounded-xl border border-line px-3 text-right text-base tabular-nums"
                      value={draft.received}
                      onChange={(e) => update(draft.key, { received: e.target.value })}
                    />
                  </label>
                ) : null}
                {change > 0 ? (
                  <p className="pb-2 text-sm font-bold" data-testid="change">
                    Troco: {formatBRL(change)}
                  </p>
                ) : null}
                {drafts.length > 1 ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="ml-auto"
                    onClick={() => setDrafts((list) => list.filter((d) => d.key !== draft.key))}
                    aria-label={`Remover pagamento ${index + 1}`}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={addLine}>
          <Plus className="size-4" aria-hidden /> Outra forma de pagamento
        </Button>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <Users className="size-4" aria-hidden />
            Dividir por
            <input
              type="number"
              min={2}
              max={20}
              className="h-9 w-16 rounded-xl border border-line px-2 text-center tabular-nums"
              value={people}
              onChange={(e) => setPeople(Number(e.target.value) || 2)}
            />
            pessoas
          </label>
          <Button size="sm" variant="outline" onClick={split}>
            Dividir
          </Button>
        </div>
      </div>

      <div id={`${uid}-summary`} className="grid grid-cols-3 gap-2 rounded-xl bg-mist px-4 py-3 text-sm" aria-live="polite">
        <p>
          <span className="block text-muted">Recebido</span>
          <span className="font-bold tabular-nums">{formatBRL(summary.paid)}</span>
        </p>
        <p>
          <span className="block text-muted">{summary.remaining >= 0 ? 'Falta' : 'Passou'}</span>
          <span className={cn('font-bold tabular-nums', summary.remaining !== 0 && 'text-brand-700')} data-testid="remaining">
            {formatBRL(Math.abs(summary.remaining))}
          </span>
        </p>
        <p>
          <span className="block text-muted">Troco</span>
          <span className="font-bold tabular-nums">{formatBRL(summary.change)}</span>
        </p>
      </div>

      {message || (problem && inKitchen === 0 && summary.paid > 0) ? (
        <p role="alert" className="text-sm font-semibold text-brand-700">
          {message ?? problem}
        </p>
      ) : null}
      <Button size="lg" className="w-full sm:w-auto" disabled={Boolean(problem)} loading={closing} onClick={submit}>
        {closing ? 'Fechando…' : `Fechar conta · ${formatBRL(total)}`}
      </Button>
    </section>
  );
}

/** Cancelar a comanda inteira (mesa aberta por engano, cliente foi embora). */
export function CancelTabPanel({
  tabId,
  hasConsumption,
  canCancelWithConsumption,
}: {
  tabId: string;
  hasConsumption: boolean;
  canCancelWithConsumption: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const uid = useId();
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const blocked = hasConsumption && !canCancelWithConsumption;
  const needsNote = hasConsumption && note.trim() === '';

  return (
    <details className="rounded-2xl border border-line bg-white p-4 text-sm">
      <summary className="cursor-pointer font-semibold">Cancelar comanda</summary>
      <div className="mt-3 space-y-3">
        {blocked ? (
          <p className="text-muted">Esta mesa tem consumo: só gerente ou administrador pode cancelar a comanda.</p>
        ) : (
          <>
            <p className="text-muted">
              {hasConsumption
                ? 'Todos os pedidos da mesa serão cancelados e nada entra nas vendas. Escreva o motivo.'
                : 'A mesa não tem consumo: cancelar só libera a mesa.'}
            </p>
            {hasConsumption ? (
              <label className="grid gap-1 font-semibold" htmlFor={`${uid}-note`}>
                Motivo
                <textarea
                  id={`${uid}-note`}
                  maxLength={300}
                  rows={2}
                  className="rounded-xl border border-line px-3 py-2 font-normal"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
            ) : null}
            {message ? (
              <p role="alert" className="font-semibold text-brand-700">
                {message}
              </p>
            ) : null}
            <Button
              variant="danger"
              size="sm"
              disabled={needsNote}
              loading={pending}
              onClick={() => {
                if (!confirming) {
                  setConfirming(true);
                  return;
                }
                start(async () => {
                  const result = await cancelTabAction(tabId, note);
                  if (result.ok) {
                    toast(result.message);
                    router.push('/admin/salao');
                  } else {
                    setMessage(result.message);
                    setConfirming(false);
                  }
                });
              }}
            >
              <Ban className="size-4" aria-hidden />
              {confirming ? 'Confirmar: cancelar a comanda' : 'Cancelar comanda'}
            </Button>
          </>
        )}
      </div>
    </details>
  );
}

/** Tirar da conta um pedido lançado por engano (pede confirmação). */
export function CancelRoundButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant={confirming ? 'danger' : 'ghost'}
      loading={pending}
      onBlur={() => setConfirming(false)}
      onClick={() => {
        if (!confirming) {
          setConfirming(true);
          return;
        }
        start(async () => {
          const result = await cancelRoundFromSalonAction(orderId);
          toast(result.message, result.ok ? 'success' : 'error');
          setConfirming(false);
          if (result.ok) router.refresh();
        });
      }}
    >
      {confirming ? 'Confirmar cancelamento' : 'Cancelar pedido'}
    </Button>
  );
}
