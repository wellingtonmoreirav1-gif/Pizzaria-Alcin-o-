import Link from 'next/link';
import { Suspense } from 'react';
import { getOperation } from '@/lib/catalog/queries';
import { BrandLockup } from './brand-logo';
import { HeaderActions } from './header-actions';
import { HeaderNav } from './header-nav';
import { StoreStatusFallback, StoreStatusPill } from './store-status';

/**
 * Cabeçalho flutuante de vidro: logo oficial (letreiro + personagem), atalhos, situação da
 * loja e ações (buscar, favoritos, conta/pedidos, carrinho e "Pedir agora"). No celular fica
 * enxuto (logo, situação e busca): favoritos, pedidos e carrinho vão na barra de baixo.
 */
export async function SiteHeader() {
  const { data: operation } = await getOperation();
  return (
    <header className="sticky top-0 z-40 px-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-4 md:pt-3">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-ink-900 focus:px-4 focus:py-2 focus:text-white"
      >
        Pular para o conteúdo
      </a>
      <div className="glass-strong mx-auto flex h-16 max-w-7xl items-center gap-2 rounded-[1.25rem] pl-2.5 pr-1.5 shadow-[0_18px_40px_-24px_rgb(0_0_0/0.9)] min-[360px]:gap-3 sm:pl-3 md:h-[4.5rem] md:rounded-[1.5rem] md:pr-2.5">
        <Link href="/" className="shrink-0 rounded-xl" aria-label={`${operation.settings.businessName}, página inicial`}>
          <BrandLockup className="h-11 md:h-14" />
        </Link>
        <HeaderNav />
        <div className="ml-auto hidden xl:block">
          <Suspense fallback={<StoreStatusFallback />}>
            <StoreStatusPill className="rounded-full bg-white/5 px-3 py-1.5 ring-1 ring-white/10" />
          </Suspense>
        </div>
        <div className="ml-auto flex items-center gap-1 xl:ml-2">
          <div className="md:hidden">
            <Suspense fallback={<StoreStatusFallback />}>
              <StoreStatusPill compact className="rounded-full bg-white/5 px-2.5 py-1 text-xs ring-1 ring-white/10" />
            </Suspense>
          </div>
          <HeaderActions />
        </div>
      </div>
    </header>
  );
}
