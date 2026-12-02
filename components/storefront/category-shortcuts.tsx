import Link from 'next/link';
import { BadgePercent, CookingPot, CupSoda, Drumstick, Flame, Pizza, Sandwich, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CategoryShortcut {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** Destaque: Promoções em vinho com ícone vermelho, Mais vendidos em amarelo. */
  tone?: 'brand' | 'gold';
}

/** Atalhos do cardápio na página inicial, na ordem pedida pelo dono. */
export const HOME_SHORTCUTS: CategoryShortcut[] = [
  { key: 'pizzas', label: 'Pizzas', href: '/pizzas', icon: Pizza },
  { key: 'lanches', label: 'Lanches', href: '/lanches', icon: Sandwich },
  { key: 'petiscos', label: 'Petiscos da casa', href: '/petiscos', icon: Drumstick },
  { key: 'pratos', label: 'Pratos', href: '/pratos', icon: CookingPot },
  { key: 'bebidas', label: 'Bebidas', href: '/cardapio?categoria=bebidas', icon: CupSoda },
  { key: 'promocoes', label: 'Promoções', href: '/cardapio?colecao=promocoes', icon: BadgePercent, tone: 'brand' },
  { key: 'mais-vendidos', label: 'Mais vendidos', href: '/cardapio?colecao=mais-vendidos', icon: Flame, tone: 'gold' },
];

/**
 * Atalhos em "ladrilhos" de vidro com ícone (como nos apps de delivery). No celular rolam
 * de lado; no computador ficam numa linha só.
 */
export function CategoryShortcuts({ items = HOME_SHORTCUTS }: { items?: CategoryShortcut[] }) {
  return (
    <nav aria-label="Categorias do cardápio" className="-mx-4 sm:mx-0">
      <ul className="flex snap-x gap-2.5 overflow-x-auto px-4 pb-2 pt-1 scrollbar-none sm:grid sm:grid-cols-7 sm:gap-3 sm:overflow-visible sm:px-0">
        {items.map(({ key, label, href, icon: Icon, tone }) => (
          <li key={key} className="shrink-0 snap-start">
            <Link
              href={href}
              className="group flex w-[5.6rem] flex-col items-center gap-2 rounded-[1.35rem] p-2.5 pb-3 text-center transition-colors duration-150 hover:bg-white/5 sm:w-full"
            >
              <span
                className={cn(
                  'grid size-16 place-items-center rounded-[1.25rem] bg-veg ring-1 ring-white/8 shadow-[0_14px_30px_-18px_rgb(0_0_0/0.9)] transition-transform duration-200 ease-[var(--ease-out-soft)] group-hover:-translate-y-0.5 group-active:scale-[0.97] sm:size-[4.5rem]',
                  tone === 'brand' && 'bg-barbecue ring-brand-600/50',
                  tone === 'gold' && 'bg-gold ring-gold/40',
                )}
              >
                <Icon
                  className={cn('size-7 sm:size-8', tone === 'brand' ? 'text-brand-500' : tone === 'gold' ? 'text-ink-950' : 'text-gold')}
                  strokeWidth={1.9}
                  aria-hidden
                />
              </span>
              <span className="text-[0.8rem] font-semibold leading-tight text-white/90 sm:text-sm">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
