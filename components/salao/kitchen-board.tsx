'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Bell, BellOff, Clock, User } from 'lucide-react';
import type { KitchenOrder } from '@/lib/salao/floor';
import { KITCHEN_LATE_MINUTES, kitchenNextStep, kitchenOrigin, waitingMinutes } from '@/lib/salao/status';
import { cn } from '@/lib/utils';
import { useNow } from '@/lib/use-now';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { advanceKitchenOrder } from '@/app/cozinha/actions';
import { LiveRefresh } from './live-refresh';

const COLUMNS = [
  { status: 'accepted', title: 'Recebido', dot: 'bg-table-busy' },
  { status: 'preparing', title: 'Em preparo', dot: 'bg-table-preparing' },
  { status: 'ready', title: 'Pronto', dot: 'bg-table-ready' },
] as const;

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza' });
const SOUND_KEY = 'alcinao:cozinha:som';

/** Três toques curtos (sem arquivo de áudio). O navegador só toca depois que alguém tocou na tela. */
function beep() {
  try {
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [0, 0.22, 0.44].forEach((start) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + 0.18);
    });
    setTimeout(() => void ctx.close(), 1000);
  } catch {
    // Sem som disponível: a tela continua atualizando normalmente.
  }
}

/** Quadro da cozinha: Recebido → Em preparo → Pronto, com os pedidos mais antigos primeiro. */
export function KitchenBoard({ orders, fetchedAt }: { orders: KitchenOrder[]; fetchedAt: string }) {
  const now = useNow(fetchedAt);
  const [sound, setSound] = useState(false);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preferência lida do aparelho (sistema externo) depois de hidratar
      setSound(window.localStorage.getItem(SOUND_KEY) === '1');
    } catch {
      // ignorado
    }
  }, []);

  // Pedido novo na fila → aviso sonoro (a primeira carga só registra os que já estavam).
  useEffect(() => {
    const ids = new Set(orders.map((o) => o.id));
    if (seen.current && sound && orders.some((o) => o.status === 'accepted' && !seen.current?.has(o.id))) beep();
    seen.current = ids;
  }, [orders, sound]);

  function toggleSound() {
    const next = !sound;
    setSound(next);
    if (next) beep();
    try {
      window.localStorage.setItem(SOUND_KEY, next ? '1' : '0');
    } catch {
      // ignorado
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveRefresh />
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={sound}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 transition-colors duration-150',
            sound ? 'bg-table-free/15 text-table-free ring-table-free/40' : 'bg-surface text-muted ring-line hover:text-fg',
          )}
          data-testid="kitchen-sound"
        >
          {sound ? <Bell className="size-4" aria-hidden /> : <BellOff className="size-4" aria-hidden />}
          {sound ? 'Som de aviso ligado' : 'Ligar som de aviso'}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => o.status === col.status);
          return (
            <section key={col.status} aria-labelledby={`col-${col.status}`} className="space-y-3" data-testid={`kitchen-col-${col.status}`}>
              <h2 id={`col-${col.status}`} className="flex items-center gap-2 font-display text-2xl font-extrabold">
                <span className={cn('size-3 rounded-full', col.dot)} aria-hidden />
                {col.title}
                <span className="rounded-full bg-surface px-2.5 py-0.5 text-base font-bold tabular-nums text-muted">{list.length}</span>
              </h2>
              {list.length === 0 ? (
                <p className="rounded-2xl border-2 border-dashed border-line px-4 py-6 text-center text-muted">Nenhum pedido aqui.</p>
              ) : (
                <ol className="space-y-3">
                  {list.map((order) => (
                    <KitchenCard key={order.id} order={order} now={now} />
                  ))}
                </ol>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function KitchenCard({ order, now }: { order: KitchenOrder; now: Date }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const minutes = waitingMinutes(order.sentAt, now);
  const late = order.status !== 'ready' && minutes >= KITCHEN_LATE_MINUTES;
  const next = kitchenNextStep(order);

  return (
    <li
      className={cn(
        'space-y-3 rounded-2xl bg-surface p-4 ring-2 motion-safe:animate-[var(--animate-fade)]',
        late ? 'ring-table-busy' : order.status === 'ready' ? 'ring-table-ready/70' : 'ring-line',
      )}
      data-testid="kitchen-order"
      data-status={order.status}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <p className="font-display text-2xl font-extrabold leading-tight">{kitchenOrigin(order)}</p>
          <p className="text-sm text-muted">{order.code}</p>
        </div>
        <div className="text-right text-sm">
          <p className={cn('inline-flex items-center gap-1 font-bold tabular-nums', late ? 'text-table-busy' : 'text-fg')}>
            <Clock className="size-4" aria-hidden />
            {time.format(new Date(order.sentAt))}
          </p>
          <p className={cn('tabular-nums', late ? 'font-bold text-table-busy' : 'text-muted')}>
            {minutes === 0 ? 'agora' : `há ${minutes} min`}
            {late ? ' · atrasado' : ''}
          </p>
        </div>
      </div>
      {order.staffName ? (
        <p className="inline-flex items-center gap-1 text-sm text-muted">
          <User className="size-4" aria-hidden />
          <span className="sr-only">Garçom: </span>
          {order.staffName}
        </p>
      ) : null}

      <ul className="space-y-2">
        {order.items.map((item, i) => (
          <li key={`${order.id}-${i}`} className="flex gap-3">
            <span className="min-w-10 shrink-0 font-display text-2xl font-extrabold tabular-nums text-gold">{item.quantity}×</span>
            <span className="min-w-0 text-lg leading-snug">
              <span className="font-bold">{item.name}</span>
              {item.variantName ? <span className="text-muted"> · {item.variantName}</span> : null}
              {item.details.length ? <span className="block text-base text-muted-strong">{item.details.join(' · ')}</span> : null}
              {item.notes ? (
                <span className="mt-1 inline-block rounded-lg bg-table-preparing/15 px-2 py-0.5 text-base font-semibold text-table-preparing">
                  {item.notes}
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      {order.notes ? (
        <p className="rounded-xl bg-table-preparing/15 px-3 py-2 font-semibold text-table-preparing">
          <span className="sr-only">Observação do pedido: </span>
          {order.notes}
        </p>
      ) : null}

      {next ? (
        <Button
          size="lg"
          className="w-full"
          variant={next.to === 'completed' ? 'outline' : 'primary'}
          loading={pending}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const result = await advanceKitchenOrder(order.id, next.to);
              toast(result.message, result.ok ? 'success' : 'error');
              router.refresh();
            })
          }
          data-testid="kitchen-advance"
        >
          {next.label}
        </Button>
      ) : (
        <p className="rounded-xl bg-table-ready/10 px-3 py-3 text-center font-semibold text-table-ready">
          Aguardando o atendente ({order.fulfillment === 'delivery' ? 'entrega' : order.fulfillment === 'pickup' ? 'retirada' : 'servir na mesa'})
        </p>
      )}
    </li>
  );
}
