'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { getBrowserClient } from '@/lib/supabase/browser';
import { cn } from '@/lib/utils';

/** Canal privado do banco (migration 20261216000200): avisos curtos, sem dados pessoais. */
const TOPIC = 'alcinao:operacao';
/** Sem tempo real (rede ruim), a tela confere sozinha a cada X segundos. */
const FALLBACK_SECONDS = 15;

type Status = 'connecting' | 'live' | 'offline';

/**
 * Mantém a tela do salão/cozinha atualizada: escuta o aviso do banco (Supabase Realtime) e
 * busca os dados de novo no servidor (router.refresh). Se o tempo real cair, confere a cada
 * 15 segundos e ao voltar para a tela. `onEvent` recebe cada aviso (ex.: imprimir a rodada).
 */
export function LiveRefresh({ onEvent, className }: { onEvent?: (event: { entity: string; id: string; op: string }) => void; className?: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>('connecting');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onEventRef = useRef(onEvent);
  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    // Junta vários avisos seguidos (ex.: rodada + comanda) numa atualização só.
    const refresh = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 250);
    };
    const supabase = getBrowserClient();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    (async () => {
      // Canal privado: o banco confere o papel de quem escuta (política em realtime.messages).
      await supabase.realtime.setAuth();
      if (cancelled) return;
      channel = supabase
        .channel(TOPIC, { config: { private: true } })
        .on('broadcast', { event: 'change' }, (message) => {
          const payload = (message.payload ?? {}) as { entity?: string; id?: string; op?: string };
          onEventRef.current?.({ entity: payload.entity ?? '', id: payload.id ?? '', op: payload.op ?? '' });
          refresh();
        })
        .subscribe((state) => {
          if (state === 'SUBSCRIBED') {
            setStatus('live');
            refresh();
          } else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT' || state === 'CLOSED') {
            setStatus('offline');
          }
        });
    })();

    const poll = setInterval(() => {
      if (document.visibilityState === 'visible' && channel?.state !== 'joined') refresh();
    }, FALLBACK_SECONDS * 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', refresh);

    return () => {
      cancelled = true;
      clearInterval(poll);
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', refresh);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [router]);

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold text-muted', className)} role="status" aria-live="polite">
      <span
        className={cn('size-2 rounded-full', status === 'live' ? 'bg-table-free' : status === 'offline' ? 'bg-table-preparing' : 'bg-table-closing')}
        aria-hidden
      />
      {status === 'live' ? 'Ao vivo' : status === 'offline' ? 'Conferindo a cada 15 s' : 'Conectando…'}
    </span>
  );
}
