'use client';

import Link from 'next/link';
import { Heart, Search, ShoppingBag, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatBRL } from '@/lib/money';
import { useCart } from '@/components/cart/cart-context';
import { buttonClasses } from '@/components/ui/button';
import { useFavorites } from './favorites-context';

/**
 * Ações do cabeçalho. No celular só a busca: favoritos, pedidos e carrinho ficam na barra
 * de baixo (BottomNav), ao alcance do polegar.
 */
export function HeaderActions() {
  const { count, hydrated, setDrawerOpen, lastAddedAt, estimatedTotal } = useCart();
  const favorites = useFavorites();
  const icon = 'relative grid size-11 place-items-center rounded-full text-white/85 transition-colors duration-150 hover:bg-white/10 hover:text-white';
  const items = hydrated ? count : 0;
  return (
    <div className="flex items-center gap-0.5">
      <Link href="/cardapio?buscar=1" className={icon} aria-label="Buscar no cardápio">
        <Search className="size-5" aria-hidden />
      </Link>
      <Link href="/favoritos" className={cn(icon, 'hidden md:grid')} aria-label={`Favoritos (${favorites.ids.size})`}>
        <Heart className="size-5" aria-hidden />
        {favorites.ids.size > 0 ? <span className="absolute right-2 top-2 size-2 rounded-full bg-brand-500 ring-2 ring-ink-950" /> : null}
      </Link>
      <Link href="/conta" className={cn(icon, 'hidden md:grid')} aria-label="Minha conta e pedidos">
        <User className="size-5" aria-hidden />
      </Link>
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        className="relative ml-1 hidden h-11 items-center gap-2 rounded-full bg-white/8 pl-3.5 pr-4 text-sm font-semibold text-white ring-1 ring-white/12 transition-colors duration-150 hover:bg-white/14 md:inline-flex"
        aria-label={`Abrir carrinho, ${items} ${items === 1 ? 'item' : 'itens'}`}
        data-testid="cart-button"
      >
        <ShoppingBag className="size-5" aria-hidden />
        <span
          key={lastAddedAt}
          className={cn(
            'grid min-w-5 place-items-center rounded-full bg-brand-600 px-1.5 text-xs tabular-nums',
            lastAddedAt > 0 && 'motion-safe:animate-[var(--animate-pop)]',
          )}
        >
          {items}
        </span>
        {items > 0 ? <span className="hidden tabular-nums text-gold lg:inline">{formatBRL(estimatedTotal)}</span> : null}
      </button>
      <Link
        href="/cardapio"
        className={buttonClasses('primary', 'md', 'ml-1.5 hidden h-11 rounded-full px-5 shadow-[0_10px_24px_-10px_rgb(216_48_48/0.8)] lg:inline-flex')}
      >
        Pedir agora
      </Link>
    </div>
  );
}
