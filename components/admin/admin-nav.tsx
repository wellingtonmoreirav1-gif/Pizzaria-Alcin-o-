'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  Armchair,
  BadgeCheck,
  ChefHat,
  BarChart3,
  CalendarClock,
  Camera,
  ClipboardList,
  Gauge,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Menu,
  MessageSquareQuote,
  Power,
  ScrollText,
  Settings,
  ShieldCheck,
  Tag,
  Tags,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BrandLockup } from '@/components/storefront/brand-logo';

const ICONS = {
  dashboard: Gauge,
  orders: ClipboardList,
  operation: Power,
  catalog: LayoutGrid,
  categories: Tags,
  promotions: Tag,
  banners: ImageIcon,
  hours: CalendarClock,
  delivery: Truck,
  reports: BarChart3,
  customers: Users,
  reviews: MessageSquareQuote,
  settings: Settings,
  team: ShieldCheck,
  audit: ScrollText,
  options: Layers,
  prices: BadgeCheck,
  photos: Camera,
  tables: Armchair,
  kitchen: ChefHat,
} as const;

export interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  /** Grupo do menu (Pedidos, Cardápio, Loja, Gestão). */
  section: string;
}

export function AdminNav({ items, userLabel, roleLabel, signOut }: { items: NavItem[]; userLabel: string; roleLabel: string; signOut: () => Promise<void> }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const sections = [...new Set(items.map((i) => i.section))];
  const nav = (
    <nav aria-label="Painel" className="space-y-5">
      {sections.map((section) => (
        <div key={section}>
          <p className="mb-1.5 px-3 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-white/35">{section}</p>
          <ul className="space-y-0.5">
            {items
              .filter((item) => item.section === section)
              .map((item) => {
                const Icon = ICONS[item.icon];
                const active = item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150',
                        active
                          ? 'bg-white/10 text-white before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-brand-500'
                          : 'text-white/65 hover:bg-white/5 hover:text-white',
                      )}
                    >
                      <Icon className={cn('size-4', active ? 'text-gold' : 'text-white/45')} aria-hidden /> {item.label}
                    </Link>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
    </nav>
  );
  const footer = (
    <div className="mt-6 space-y-2 border-t border-white/10 pt-4 text-xs text-white/60">
      <p className="truncate">{userLabel}</p>
      <p className="font-semibold text-white/80">{roleLabel}</p>
      <div className="flex gap-3">
        <Link href="/" className="underline hover:text-white">
          Ver site
        </Link>
        <form action={signOut}>
          <button type="submit" className="underline hover:text-white">
            Sair
          </button>
        </form>
      </div>
    </div>
  );
  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between bg-ink-950 px-4 py-3 text-white lg:hidden">
        <span className="flex items-center gap-2">
          <BrandLockup className="h-9" />
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-white/70">Painel</span>
        </span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="grid size-10 place-items-center rounded-lg hover:bg-white/10"
          aria-label="Abrir menu"
          aria-expanded={open}
        >
          <Menu className="size-5" aria-hidden />
        </button>
      </div>
      {open ? (
        <div className="fixed inset-0 z-40 bg-ink-950/60 lg:hidden" onClick={() => setOpen(false)}>
          <div className="h-full w-72 overflow-y-auto bg-ink-950 p-4 motion-safe:animate-[var(--animate-fade)]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mb-4 grid size-10 place-items-center rounded-lg text-white hover:bg-white/10"
              aria-label="Fechar menu"
            >
              <X className="size-5" aria-hidden />
            </button>
            {nav}
            {footer}
          </div>
        </div>
      ) : null}
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 overflow-y-auto bg-ink-950 bg-[radial-gradient(120%_40%_at_0%_0%,rgb(216_48_48/0.22),transparent_60%)] p-4 lg:block">
        <div className="mb-6 flex items-center gap-2 px-2">
          <BrandLockup className="h-12" />
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-white/70">Painel</span>
        </div>
        {nav}
        {footer}
      </aside>
    </>
  );
}
