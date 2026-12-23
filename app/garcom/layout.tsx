import { Suspense } from 'react';
import Link from 'next/link';
import { LogOut } from 'lucide-react';
import { getStaffContext, ROLE_LABEL } from '@/lib/auth/session';
import { BrandLockup } from '@/components/storefront/brand-logo';
import { LiveRefresh } from '@/components/salao/live-refresh';
import { Skeleton } from '@/components/ui/feedback';
import { signOutAction } from './actions';

/**
 * Manifesto próprio: o ícone salvo na tela inicial do celular abre direto nesta tela
 * (o do site abre o cardápio). Fica em /apps/ porque /garcom* exige login e o
 * navegador busca o manifesto sem a sessão.
 */
export const metadata = {
  title: 'Mesas',
  robots: { index: false, follow: false },
  manifest: '/apps/garcom.webmanifest',
  appleWebApp: { capable: true, title: 'Garçom', statusBarStyle: 'black-translucent' as const },
};

/** Área do garçom no celular: tema escuro do site, barra curta no topo e tudo ao alcance do polegar. */
export default function WaiterLayout({ children }: LayoutProps<'/garcom'>) {
  return (
    <div className="theme-dark relative isolate min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4">
          <Link href="/garcom" className="flex items-center gap-2" aria-label="Mesas">
            <BrandLockup className="h-9 w-auto" priority={false} />
          </Link>
          <Suspense fallback={<Skeleton className="h-6 w-40" />}>
            <WhoAmI />
          </Suspense>
        </div>
      </header>
      <main id="conteudo" className="mx-auto max-w-3xl px-4 py-4">
        {children}
      </main>
    </div>
  );
}

async function WhoAmI() {
  const ctx = await getStaffContext();
  if (!ctx) return null;
  return (
    <div className="flex items-center gap-3">
      <LiveRefresh />
      <span className="hidden text-sm text-muted sm:inline">{ROLE_LABEL[ctx.role]}</span>
      {ctx.role !== 'waiter' ? (
        <Link href="/admin" className="text-sm font-semibold text-gold">
          Painel
        </Link>
      ) : null}
      <form action={signOutAction}>
        <button type="submit" className="grid size-11 place-items-center rounded-full hover:bg-mist" aria-label="Sair da conta">
          <LogOut className="size-5" aria-hidden />
        </button>
      </form>
    </div>
  );
}
