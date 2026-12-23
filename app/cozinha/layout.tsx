import { Suspense } from 'react';
import Link from 'next/link';
import { LogOut } from 'lucide-react';
import { getStaffContext } from '@/lib/auth/session';
import { BrandLockup } from '@/components/storefront/brand-logo';
import { Skeleton } from '@/components/ui/feedback';
import { signOutKitchen } from './actions';

/**
 * Manifesto próprio: o ícone salvo na tela inicial do celular abre direto nesta tela
 * (o do site abre o cardápio). Fica em /apps/ porque /cozinha* exige login e o
 * navegador busca o manifesto sem a sessão.
 */
export const metadata = {
  title: 'Cozinha',
  robots: { index: false, follow: false },
  manifest: '/apps/cozinha.webmanifest',
  appleWebApp: { capable: true, title: 'Cozinha', statusBarStyle: 'black-translucent' as const },
};

/** Tela da cozinha: tema escuro do site, letras grandes, pensada para tablet, notebook ou TV. */
export default function KitchenLayout({ children }: LayoutProps<'/cozinha'>) {
  return (
    <div className="theme-dark relative isolate min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[100rem] items-center justify-between gap-3 px-4">
          <Link href="/cozinha" className="flex items-center gap-3" aria-label="Cozinha">
            <BrandLockup className="h-9 w-auto" priority={false} />
            <span className="font-display text-xl font-extrabold">Cozinha</span>
          </Link>
          <Suspense fallback={<Skeleton className="h-6 w-24" />}>
            <HeaderActions />
          </Suspense>
        </div>
      </header>
      <main id="conteudo" className="mx-auto max-w-[100rem] px-4 py-4">
        {children}
      </main>
    </div>
  );
}

async function HeaderActions() {
  const ctx = await getStaffContext();
  if (!ctx) return null;
  return (
    <div className="flex items-center gap-2">
      {ctx.role !== 'kitchen' ? (
        <Link href="/admin" className="text-sm font-semibold text-gold">
          Painel
        </Link>
      ) : null}
      <form action={signOutKitchen}>
        <button type="submit" className="grid size-11 place-items-center rounded-full hover:bg-mist" aria-label="Sair da conta">
          <LogOut className="size-5" aria-hidden />
        </button>
      </form>
    </div>
  );
}
