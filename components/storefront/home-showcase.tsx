'use client';

import type { Catalog, CatalogProduct } from '@/types/catalog';
import { hasActivePromotion, isProductOrderable } from '@/lib/pricing';
import { useNow } from '@/lib/use-now';
import { ProductRail } from './product-rail';
import { HOME_HIDDEN_CATEGORIES } from '@/lib/catalog/groups';

/**
 * Produtos da página inicial, logo depois dos atalhos: mais vendidos (ou destaques) e
 * promoções. O feed de fotos, as faixas de categoria, a história e o fechamento vêm depois
 * (app/(site)/page.tsx).
 */
export function HomeShowcase({ catalog, bestSellerIds }: { catalog: Catalog; bestSellerIds: string[] }) {
  const now = useNow(catalog.fetchedAt);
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
    </>
  );
}
