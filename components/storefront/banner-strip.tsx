'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { PublicBanner } from '@/types/settings';

/** Banners ativos dentro do período configurado (ofertas vencidas não aparecem). */
export function BannerStrip({ banners, now }: { banners: PublicBanner[]; now: Date }) {
  const active = banners.filter((b) => (!b.startsAt || new Date(b.startsAt) <= now) && (!b.endsAt || new Date(b.endsAt) > now));
  if (active.length === 0) return null;
  return (
    // Mesmo formato da faixa de promoção da referência: painel vermelho com recorte, título
    // grande entre linhas e a foto do banner (enviada em Painel → Banners) do lado.
    <section aria-label="Ofertas" className="faixa bg-canvas py-8 sm:py-10">
      <ul className="mx-auto flex max-w-7xl snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 scrollbar-none sm:px-6">
        {active.map((b) => {
          const content = (
            <div className="relative isolate grid min-h-72 overflow-hidden rounded-[var(--radius-card)] bg-brand-700 text-white md:grid-cols-2">
              {b.imageUrl ? (
                <div className="relative aspect-[16/10] md:order-2 md:aspect-auto">
                  <Image src={b.imageUrl} alt={b.imageAlt ?? ''} fill sizes="(max-width: 768px) 90vw, 40vw" className="object-cover" />
                </div>
              ) : null}
              <div className="relative flex flex-col items-center justify-center bg-brand-600 px-6 py-10 text-center md:[clip-path:polygon(0_0,100%_0,90%_100%,0_100%)] md:pr-12">
                <h3 className="max-w-sm border-y-2 border-white/70 py-2 font-display text-3xl font-black leading-tight sm:text-4xl">{b.title}</h3>
                {b.body ? <p className="mt-3 max-w-sm text-sm font-medium text-white sm:text-base">{b.body}</p> : null}
                {b.ctaLabel ? (
                  <span className="mt-5 inline-flex w-fit rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-950">{b.ctaLabel}</span>
                ) : null}
              </div>
            </div>
          );
          return (
            <li key={b.id} className={active.length > 1 ? 'w-[92%] shrink-0 snap-start md:w-[calc(100%-4rem)]' : 'w-full shrink-0'}>
              {b.ctaHref ? (
                <Link href={b.ctaHref} className="block">
                  {content}
                </Link>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
