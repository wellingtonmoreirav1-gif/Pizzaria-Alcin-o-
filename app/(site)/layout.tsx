import { Suspense } from 'react';
import { getCatalog } from '@/lib/catalog/queries';
import { StoreProviders } from '@/components/storefront/providers';
import { SiteHeader } from '@/components/storefront/site-header';
import { SiteFooter } from '@/components/storefront/site-footer';
import { ClosedBanner } from '@/components/storefront/store-status';
import { CartDrawer } from '@/components/cart/cart-drawer';
import { BottomNav } from '@/components/cart/bottom-nav';
import { DRINK_CATEGORY } from '@/lib/catalog/groups';

export default async function SiteLayout({ children }: LayoutProps<'/'>) {
  const { data: catalog } = await getCatalog();
  // Bebidas saem do cardápio e são oferecidas no carrinho e depois de adicionar um item.
  const drinks = catalog.products.filter((p) => p.categorySlug === DRINK_CATEGORY);
  // Sabores para a 2ª metade da pizza (ver HalfPicker): vão para toda página, então só com o
  // necessário para escolher e calcular o preço (sem bordas, textos e fotos).
  const pizzas = catalog.products
    .filter((p) => p.kind === 'pizza')
    .map((p) => ({ ...p, groups: [], description: null, shortDescription: null, images: [], imageUrl: null, imageAlt: null, comboItems: [] }));
  return (
    // O tema escuro envolve também as janelas (escolher produto), que ficam no provedor.
    // No celular, o espaço de baixo fica livre para a barra de navegação (BottomNav).
    <div className="theme-dark relative isolate flex min-h-screen flex-col max-md:has-[[data-bottom-nav]]:pb-[calc(5.75rem+env(safe-area-inset-bottom))]">
      <div className="ambient" aria-hidden />
      <StoreProviders drinks={drinks} pizzas={pizzas}>
        <Suspense fallback={null}>
          <ClosedBanner />
        </Suspense>
        <SiteHeader />
        <main id="conteudo" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        {/* Leem a URL atual (usePathname): ficam fora do HTML estático e carregam no cliente. */}
        <Suspense fallback={null}>
          <CartDrawer suggestions={drinks} fetchedAt={catalog.fetchedAt} />
          <BottomNav />
        </Suspense>
      </StoreProviders>
    </div>
  );
}
