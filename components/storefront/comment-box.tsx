'use client';

import { useId, useState, type FormEvent } from 'react';
import { LogIn, Send, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import { reportError } from '@/lib/observability/report';
import { ButtonLink } from '@/components/ui/button';

type Status = 'idle' | 'checking' | 'guest' | 'ready' | 'sending' | 'sent';

/**
 * Barra para o cliente comentar. Só quem está logado comenta: o login é conferido quando a
 * pessoa toca na barra (quem só passa pela página não carrega nada a mais). O comentário vai
 * para a moderação da equipe e só aparece no site depois de aprovado.
 */
export function CommentBox() {
  const [status, setStatus] = useState<Status>('idle');
  const [name, setName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const ids = { comment: useId(), name: useId(), stars: useId() };

  const checkSession = async () => {
    if (status !== 'idle') return;
    setStatus('checking');
    try {
      const { getBrowserClient } = await import('@/lib/supabase/browser');
      const { data } = await getBrowserClient().auth.getSession();
      const user = data.session?.user;
      if (!user) return setStatus('guest');
      const fullName = typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';
      setName((n) => n || fullName.trim().split(/\s+/)[0] || '');
      setStatus('ready');
    } catch (e) {
      reportError('comentario.sessao', e);
      setStatus('guest');
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (status === 'idle' || status === 'checking') return void checkSession();
    if (status !== 'ready') return;
    setError(null);
    setStatus('sending');
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ authorName: name, rating, comment }),
      });
      if (res.status === 401) return setStatus('guest');
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        setError(body?.message ?? 'Não foi possível enviar agora. Tente de novo em instantes.');
        return setStatus('ready');
      }
      setStatus('sent');
    } catch (err) {
      reportError('comentario.enviar', err);
      setError('Sem conexão. Confira a internet e tente de novo.');
      setStatus('ready');
    }
  };

  if (status === 'sent') {
    return (
      <p role="status" className="mx-auto mt-8 max-w-md rounded-[var(--radius-card)] bg-success-50 px-5 py-4 text-success-600 ring-1 ring-success-600/30">
        Obrigado! Seu comentário aparece aqui depois que a equipe aprovar.
      </p>
    );
  }

  const busy = status === 'checking' || status === 'sending';
  return (
    <form onSubmit={submit} className="mx-auto mt-8 max-w-xl text-left" noValidate>
      <label htmlFor={ids.comment} className="sr-only">
        Seu comentário sobre o Alcinão
      </label>
      <div className="flex items-end gap-2 rounded-[1.5rem] bg-surface p-2 shadow-[var(--shadow-card)] ring-1 ring-line focus-within:ring-2 focus-within:ring-gold">
        <textarea
          id={ids.comment}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          onFocus={() => void checkSession()}
          rows={status === 'ready' || status === 'sending' ? 3 : 1}
          maxLength={500}
          placeholder="Deixe seu comentário…"
          className="min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-base text-fg placeholder:text-muted focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy}
          aria-busy={busy || undefined}
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-60"
        >
          <Send className="size-4" aria-hidden />
          {status === 'sending' ? 'Enviando…' : 'Comentar'}
        </button>
      </div>

      {status === 'guest' ? (
        <div
          className="mt-4 flex flex-col items-center gap-3 rounded-[var(--radius-card)] bg-mist px-5 py-4 text-center sm:flex-row sm:justify-between sm:text-left"
          role="status"
        >
          <p className="text-sm text-muted-strong">Para comentar, entre na sua conta (ou crie uma, é rápido). Depois volte aqui.</p>
          <ButtonLink href="/conta" size="md" className="shrink-0">
            <LogIn className="size-4" aria-hidden /> Entrar para comentar
          </ButtonLink>
        </div>
      ) : null}

      {status === 'ready' || status === 'sending' ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <label htmlFor={ids.name} className="text-sm font-semibold text-fg">
              Como quer aparecer
            </label>
            <input
              id={ids.name}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              autoComplete="given-name"
              className="mt-1 h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-base text-fg focus:border-fg focus:outline-none"
            />
          </div>
          <fieldset>
            <legend id={ids.stars} className="text-sm font-semibold text-fg">
              Sua nota
            </legend>
            <div className="mt-1 flex gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="relative grid size-11 cursor-pointer place-items-center rounded-full hover:bg-mist">
                  <input type="radio" name="nota" value={n} checked={rating === n} onChange={() => setRating(n)} className="peer sr-only" />
                  <Star className={cn('size-6 peer-focus-visible:outline-2', n <= rating ? 'fill-gold text-gold' : 'text-line')} aria-hidden />
                  <span className="sr-only">
                    {n} {n === 1 ? 'estrela' : 'estrelas'}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="text-xs text-muted sm:col-span-2">Seu comentário passa pela equipe antes de aparecer no site.</p>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}
