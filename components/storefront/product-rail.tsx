'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CatalogProduct } from '@/types/catalog';
import { ProductCard } from './product-card';

/**
 * Fileira de produtos (mais vendidos, promoções…). No celular rola de lado, como nos apps
 * de delivery, com o próximo cartão aparecendo na borda; no computador vira grade.
 */
export function ProductRail({
  id,
  title,
  eyebrow,
  description,
  products,
  fetchedAt,
  href,
  badges,
  priority,
  highlight,
}: {
  id?: string;
  title: string;
  eyebrow?: string;
  description?: string;
  products: CatalogProduct[];
  fetchedAt: string;
  href?: string;
  badges?: Record<string, string>;
  priority?: boolean;
  /** Cartões com destaque (mais vendidos e ofertas). */
  highlight?: boolean;
}) {
  if (products.length === 0) return null;
  const titleId = `${id ?? title}-titulo`;
  return (
    <section id={id} aria-labelledby={titleId} className="scroll-mt-28 pt-10 sm:pt-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-4 flex items-end justify-between gap-4 sm:mb-6">
          <div>
            {eyebrow ? <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{eyebrow}</p> : null}
            <h2 id={titleId} className="font-display text-[1.75rem] font-extrabold leading-tight tracking-tight sm:text-4xl">
              {title}
            </h2>
            {description ? <p className="mt-1 max-w-xl text-muted">{description}</p> : null}
          </div>
          {href ? (
            <Link
              href={href}
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-semibold text-gold transition-colors duration-150 hover:bg-white/5 sm:px-4"
            >
              Ver todos <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : null}
        </div>
      </div>
      <ul className="mx-auto flex max-w-7xl snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 scrollbar-none sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-6 md:grid-cols-3 lg:grid-cols-4">
        {products.map((p, i) => (
          <li key={p.id} className="w-[min(72%,17rem)] shrink-0 snap-start sm:w-auto">
            <ProductCard
              product={p}
              fetchedAt={fetchedAt}
              badge={badges?.[p.id]}
              priority={priority && i < 2}
              className={cn('h-full', highlight && 'ring-gold/25')}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
