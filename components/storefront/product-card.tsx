'use client';

import Link from 'next/link';
import { Heart, Plus } from 'lucide-react';
import type { CatalogProduct } from '@/types/catalog';
import { hasActivePromotion, isProductOrderable, startingPrice, unavailableReason } from '@/lib/pricing';
import { formatBRL } from '@/lib/money';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/feedback';
import { ProductImage } from '@/components/ui/product-image';
import { useToast } from '@/components/ui/toast';
import { useFavorites } from './favorites-context';
import { needsCustomization, useProductDialog } from './product-dialog';

export function ProductCard({
  product,
  fetchedAt,
  priority,
  badge,
  className,
  headingAs: Heading = 'h3',
}: {
  product: CatalogProduct;
  fetchedAt: string;
  priority?: boolean;
  badge?: string;
  className?: string;
  /** Nível do título conforme a página (h4/h5 dentro dos catálogos da página inicial). */
  headingAs?: 'h2' | 'h3' | 'h4' | 'h5';
}) {
  const now = useNow(fetchedAt);
  const dialog = useProductDialog();
  const favorites = useFavorites();
  const toast = useToast();
  const orderable = isProductOrderable(product, now);
  const reason = unavailableReason(product, now);
  const houseSpecial = product.tags.includes('especial-da-casa');
  const starting = startingPrice(product, now);
  // Sem valor cadastrado e ainda em conferência (ex.: bebida nova): "Preço a definir", nunca "R$ 0,00".
  const price = starting && !product.priceConfirmed && starting.current === 0 ? null : starting;
  const onSale = price !== null && price.current < price.regular;
  const promo = hasActivePromotion(product, now);
  const fav = favorites.isFavorite(product.id);
  const fromLabel = product.variants.length > 1 || product.kind === 'pizza' ? 'a partir de' : null;

  return (
    <article
      className={cn(
        'group glass-card @container relative flex flex-col rounded-[1.6rem] p-2 ring-1 ring-transparent transition-[transform,box-shadow] duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-0.5 hover:shadow-[0_26px_50px_-28px_rgb(0_0_0/0.95)]',
        houseSpecial && 'ring-gold/45',
        !orderable && 'opacity-80',
        className,
      )}
      data-testid="product-card"
    >
      <div className="relative">
        <ProductImage src={product.imageUrl} alt={product.imageAlt} name={product.name} priority={priority} notice="icon" className="rounded-[1.2rem]" />
        <div className="absolute left-2 top-2 flex max-w-[calc(100%-3.5rem)] flex-wrap gap-1 [&>span]:whitespace-nowrap [&>span]:px-2 [&>span]:text-[0.7rem]">
          {reason === 'soldout' ? <Badge tone="dark">Esgotado</Badge> : null}
          {reason === 'period' ? <Badge tone="dark">Fora do período</Badge> : null}
          {reason === 'today' ? <Badge tone="dark">Hoje não tem</Badge> : null}
          {/* Sem valor nenhum, o "Preço a definir" embaixo já diz tudo; o selo fica para o valor de referência. */}
          {reason === 'price' && price ? <Badge className="bg-ink-950/90 text-gold ring-1 ring-gold/40">Preço em conferência</Badge> : null}
          {houseSpecial ? <Badge className="bg-gold text-ink-950">Especial da casa</Badge> : null}
          {orderable && promo ? <Badge className="bg-brand-600 text-white shadow-[0_6px_16px_-6px_rgb(216_48_48/0.9)]">Promoção</Badge> : null}
          {badge && orderable ? <Badge className="bg-ink-950/80 text-gold ring-1 ring-gold/35 backdrop-blur-sm">{badge}</Badge> : null}
        </div>
        <button
          type="button"
          onClick={async () => {
            const added = await favorites.toggle(product.id);
            toast(added ? 'Salvo nos favoritos' : 'Removido dos favoritos');
          }}
          className="glass absolute right-2 top-2 z-10 grid size-11 place-items-center rounded-full text-white transition-transform duration-150 active:scale-90"
          aria-pressed={fav}
          aria-label={fav ? `Remover ${product.name} dos favoritos` : `Salvar ${product.name} nos favoritos`}
        >
          <Heart className={cn('size-5', fav && 'fill-brand-500 text-brand-500')} aria-hidden />
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-1 px-1.5 pb-1 pt-3 @[15rem]:px-2.5">
        <Heading className="font-display text-[0.98rem] font-bold leading-snug text-white @[15rem]:text-lg">
          <Link
            href={`/produto/${product.slug}`}
            className="after:absolute after:inset-0 after:rounded-[1.6rem] after:content-[''] focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-gold"
          >
            {product.name}
          </Link>
        </Heading>
        {product.shortDescription ? (
          <p className="line-clamp-2 text-[0.82rem] leading-snug text-white/60 @[15rem]:text-sm">{product.shortDescription}</p>
        ) : null}
        {product.serves ? <p className="text-xs font-semibold text-gold/90">{product.serves}</p> : null}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div className="min-w-0 leading-tight">
            {price ? (
              <>
                {fromLabel ? <span className="block text-[0.68rem] font-medium uppercase tracking-wide text-white/65">{fromLabel}</span> : null}
                {onSale ? <s className="mr-1.5 text-xs text-white/65">{formatBRL(price.regular)}</s> : null}
                <span className="text-[1.05rem] font-extrabold tabular-nums text-gold @[15rem]:text-xl">{formatBRL(price.current)}</span>
                {reason === 'price' ? <span className="block text-[0.68rem] text-white/65">valor de referência</span> : null}
              </>
            ) : (
              <span className="text-sm text-white/55">Preço a definir</span>
            )}
          </div>
          <button
            type="button"
            disabled={!orderable || !price}
            onClick={() => dialog.quickAdd(product, fetchedAt)}
            className="relative z-10 grid size-11 shrink-0 place-items-center rounded-full bg-brand-600 text-white shadow-[0_10px_22px_-10px_rgb(216_48_48/0.95)] transition-[transform,background-color] duration-150 hover:bg-brand-500 active:scale-90 disabled:bg-white/10 disabled:text-white/40 disabled:shadow-none"
            aria-label={
              reason === 'price' ? `Em breve: ${product.name}` : `${needsCustomization(product) ? 'Escolher opções de' : 'Adicionar'} ${product.name}`
            }
          >
            <Plus className="size-5" strokeWidth={2.6} aria-hidden />
          </button>
        </div>
      </div>
    </article>
  );
}
