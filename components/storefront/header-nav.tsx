'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/cardapio', label: 'Cardápio', className: '' },
  { href: '/pizzas', label: 'Pizzas', className: 'hidden lg:block' },
  { href: '/lanches', label: 'Lanches', className: 'hidden lg:block' },
  { href: '/pratos', label: 'Pratos', className: 'hidden xl:block' },
  { href: '/cardapio?colecao=promocoes', label: 'Promoções', className: '' },
] as const;

function isActive(href: string, pathname: string | null, collection: string | null) {
  if (pathname === null) return false;
  const [path, query] = href.split('?');
  if (path !== pathname) return false;
  const wanted = query ? new URLSearchParams(query).get('colecao') : null;
  return wanted === collection;
}

function Links({ pathname, collection }: { pathname: string | null; collection: string | null }) {
  return (
    <ul className="flex items-center gap-0.5 text-[0.95rem] font-semibold">
      {LINKS.map((l) => {
        const active = isActive(l.href, pathname, collection);
        return (
          <li key={l.href} className={l.className}>
            <Link
              href={l.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'inline-flex h-11 items-center rounded-full px-3.5 transition-colors duration-150',
                active ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white',
              )}
            >
              {l.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ActiveLinks() {
  const pathname = usePathname();
  const params = useSearchParams();
  return <Links pathname={pathname} collection={params.get('colecao')} />;
}

/** Atalhos do computador. A página atual fica marcada (lida no navegador, fora do HTML estático). */
export function HeaderNav() {
  return (
    <nav aria-label="Principal" className="ml-2 hidden md:block lg:ml-4">
      <Suspense fallback={<Links pathname={null} collection={null} />}>
        <ActiveLinks />
      </Suspense>
    </nav>
  );
}
