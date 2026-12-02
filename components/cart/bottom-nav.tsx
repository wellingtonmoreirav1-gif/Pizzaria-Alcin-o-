'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, House, ReceiptText, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { formatBRL } from '@/lib/money';
import { cn } from '@/lib/utils';
import { useFavorites } from '@/components/storefront/favorites-context';
import { useCart } from './cart-context';

/** Telas com barra de ação própria embaixo (produto, finalização, pedido): a navegação some. */
const HIDDEN_ON = ['/checkout', '/pedido', '/produto'];

/**
 * Navegação de baixo no celular, como num aplicativo de delivery: Início, Cardápio, Favoritos,
 * Pedidos e o carrinho (com o total quando há itens). Fica acima da barra do sistema.
 */
export function BottomNav() {
  const pathname = usePathname();
  const { count, estimatedTotal, hydrated, setDrawerOpen, lastAddedAt } = useCart();
  const favorites = useFavorites();
  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;
  const items = hydrated ? count : 0;

  const links = [
    { href: '/', label: 'Início', icon: House, active: pathname === '/' },
    { href: '/cardapio', label: 'Cardápio', icon: UtensilsCrossed, active: ['/cardapio', '/pizzas', '/lanches', '/petiscos', '/pratos'].includes(pathname) },
    { href: '/favoritos', label: 'Favoritos', icon: Heart, active: pathname === '/favoritos', dot: favorites.ids.size > 0 },
    { href: '/conta', label: 'Pedidos', icon: ReceiptText, active: pathname.startsWith('/conta') },
  ];

  return (
    <nav
      aria-label="Navegação do aplicativo"
      data-bottom-nav
      className="fixed inset-x-0 bottom-[var(--app-bottom-gap)] z-30 px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <ul className="glass-strong mx-auto flex max-w-md items-stretch gap-0.5 rounded-[1.4rem] p-1.5 shadow-[0_-8px_40px_-12px_rgb(0_0_0/0.9)]">
        {links.map(({ href, label, icon: Icon, active, dot }) => (
          <li key={href} className="min-w-0 flex-1">
            <Link
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-[0.7rem] font-semibold transition-colors duration-150',
                active ? 'bg-white/8 text-gold' : 'text-white/65',
              )}
            >
              <Icon className={cn('size-[1.35rem]', active && 'fill-gold/15')} strokeWidth={active ? 2.4 : 2} aria-hidden />
              <span className="max-w-full truncate">{label}</span>
              {dot ? <span className="absolute right-[calc(50%-0.95rem)] top-2.5 size-2 rounded-full bg-brand-500 ring-2 ring-ink-950" aria-hidden /> : null}
            </Link>
          </li>
        ))}
        <li className={cn('min-w-0', items > 0 ? 'flex-[1.6]' : 'flex-1')}>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={`Abrir carrinho, ${items} ${items === 1 ? 'item' : 'itens'}`}
            className={cn(
              'relative flex h-14 w-full items-center justify-center gap-1.5 rounded-2xl text-[0.7rem] font-semibold transition-colors duration-150',
              items > 0 ? 'bg-brand-600 px-2 text-white shadow-[0_10px_24px_-10px_rgb(216_48_48/0.9)]' : 'flex-col gap-0.5 text-white/65',
            )}
          >
            <span className="relative">
              <ShoppingBag className="size-[1.35rem]" aria-hidden />
              {items > 0 ? (
                <span
                  key={lastAddedAt}
                  className="absolute -right-2 -top-1.5 grid min-w-[1.1rem] place-items-center rounded-full bg-gold px-1 text-[0.65rem] font-bold leading-[1.1rem] text-ink-950 motion-safe:animate-[var(--animate-pop)]"
                >
                  {items}
                </span>
              ) : null}
            </span>
            {items > 0 ? <span className="truncate text-[0.8rem] font-bold tabular-nums">{formatBRL(estimatedTotal)}</span> : <span>Carrinho</span>}
          </button>
        </li>
      </ul>
    </nav>
  );
}
