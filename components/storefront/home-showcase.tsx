'use client';

import type { Catalog, CatalogProduct } from '@/types/catalog';
import { hasActivePromotion, isProductOrderable } from '@/lib/pricing';
import { useNow } from '@/lib/use-now';
import { ProductRail } from './product-rail';
import { WeeklyFeature, type WeeklyFeatureConfig } from './weekly-feature';
import { HOME_HIDDEN_CATEGORIES } from '@/lib/catalog/groups';

/** Destaque da semana (troque aqui o lanche, o nome e a foto em public/destaques/). */
const WEEKLY_FEATURE: WeeklyFeatureConfig = {
  title: 'X Frango Assado',
  productSlug: 'x-frango',
  image: '/destaques/x-frango-poster.webp',
  video: { mp4: '/destaques/x-frango-loop-v2.mp4', webm: '/destaques/x-frango-loop-v2.webm' },
  imageAlt: 'Lanche de frango grelhado com queijo derretido, alface, tomate e cebola roxa no pão com gergelim',
};

/**
 * Miolo da página inicial, depois do carrossel e dos atalhos: mais vendidos, promoções e
 * destaque da semana. O cardápio completo fica em /cardapio (atalhos e menu); a história e
 * o fechamento vêm depois (app/(site)/page.tsx).
 */
export function HomeShowcase({ catalog, bestSellerIds }: { catalog: Catalog; bestSellerIds: string[] }) {
  const now = useNow(catalog.fetchedAt);
  const weeklyProduct = catalog.products.find((p) => p.slug === WEEKLY_FEATURE.productSlug);
  const visible = catalog.products.filter((p) => !HOME_HIDDEN_CATEGORIES.includes(p.categorySlug));
  const promos = visible.filter((p) => isProductOrderable(p, now) && hasActivePromotion(p, now));
  // Mais vendidos de verdade (pedidos registrados); sem pedidos suficientes, os destaques do painel.
  const byId = new Map(visible.map((p) => [p.id, p]));
  const sold = bestSellerIds.map((id) => byId.get(id)).filter((p): p is CatalogProduct => Boolean(p && isProductOrderable(p, now)));
  const featured = visible.filter((p) => p.isFeatured && isProductOrderable(p, now)).sort((a, b) => (a.featuredOrder ?? 99) - (b.featuredOrder ?? 99));
  const best = sold.length >= 3 ? sold : featured;

  return (
    <>
      <ProductRail
        id="mais-vendidos"
        eyebrow={sold.length >= 3 ? 'Os favoritos da galera' : 'Escolhas da casa'}
        title={sold.length >= 3 ? 'Mais vendidos' : 'Destaques'}
        products={best.slice(0, 8)}
        fetchedAt={catalog.fetchedAt}
        href={sold.length >= 3 ? '/cardapio?colecao=mais-vendidos' : '/cardapio'}
        badges={sold.length >= 3 ? Object.fromEntries(best.slice(0, 3).map((p, i) => [p.id, `${i + 1}º mais pedido`])) : undefined}
        highlight
      />
      <ProductRail
        id="promocoes"
        eyebrow="Por tempo limitado"
        title="Promoções"
        products={promos.slice(0, 8)}
        fetchedAt={catalog.fetchedAt}
        href="/cardapio?colecao=promocoes"
        highlight
      />
      <WeeklyFeature config={WEEKLY_FEATURE} product={weeklyProduct} fetchedAt={catalog.fetchedAt} />
    </>
  );
}
