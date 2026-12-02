import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { CatalogCategory, CatalogProduct } from '@/types/catalog';
import { MENU_GROUPS } from '@/lib/catalog/groups';

interface Band {
  key: string;
  title: string;
  description: string;
  href: string;
  /** Categorias da faixa, na ordem: a foto é a da primeira que tiver foto. */
  slugs: string[];
}

/** Faixas na ordem do cardápio: os grupos do pedido passo a passo, Calzones e Bebidas. */
const BANDS: Band[] = [
  ...MENU_GROUPS.slice(0, 1).map((g) => ({ key: g.key, title: g.title, description: g.description, href: g.path, slugs: g.slugs })),
  { key: 'calzones', title: 'Calzones', description: 'Recheados e assados na hora.', href: '/cardapio?categoria=calzones', slugs: ['calzones'] },
  ...MENU_GROUPS.slice(1).map((g) => ({ key: g.key, title: g.title, description: g.description, href: g.path, slugs: g.slugs })),
  { key: 'bebidas', title: 'Bebidas', description: 'Refrigerantes e sucos para acompanhar.', href: '/cardapio?categoria=bebidas', slugs: ['bebidas'] },
];

/**
 * Vitrine das categorias, depois dos produtos e do feed (longe dos atalhos, que já servem de
 * navegação rápida). Com foto (Painel → Fotos e logo → Fotos das categorias, 1290 × 480), a
 * faixa vai de ponta a ponta, com altura limitada no computador. Sem foto ainda, a categoria
 * vira um cartão compacto com o nome e quantas opções tem, para não esticar a página.
 */
export function CategoryBands({ categories, products }: { categories: CatalogCategory[]; products: CatalogProduct[] }) {
  const bands = BANDS.map((band) => {
    const ids = new Set(band.slugs.map((slug) => categories.find((c) => c.slug === slug)?.id).filter(Boolean));
    const count = products.filter((p) => ids.has(p.categoryId)).length;
    const imageUrl = band.slugs.map((slug) => categories.find((c) => c.slug === slug)?.imageUrl).find(Boolean) ?? null;
    return { ...band, count, imageUrl };
  }).filter((b) => b.count > 0);
  if (bands.length === 0) return null;
  const withPhoto = bands.filter((b) => b.imageUrl);
  const withoutPhoto = bands.filter((b) => !b.imageUrl);

  return (
    <section aria-labelledby="categorias-titulo" className="pt-12 sm:pt-16" data-testid="category-bands">
      <h2 id="categorias-titulo" className="mx-auto max-w-7xl px-4 font-display text-[1.75rem] font-extrabold leading-tight tracking-tight sm:px-6 sm:text-4xl">
        Escolha pela categoria
      </h2>
      {withPhoto.length > 0 ? (
        <div className="mt-5 flex flex-col gap-1.5 sm:gap-2">
          {withPhoto.map((band) => (
            <Link
              key={band.key}
              href={band.href}
              className="group relative block aspect-[1290/480] max-h-[24rem] w-full overflow-hidden bg-barbecue"
              data-testid="category-band"
            >
              <Image
                src={band.imageUrl!}
                alt=""
                fill
                sizes="100vw"
                className="object-cover transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
              <span className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/70 to-transparent" aria-hidden />
              <span className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-3 sm:inset-x-8 sm:bottom-6">
                <span className="font-display text-[clamp(1.5rem,5vw,3.25rem)] font-extrabold leading-none tracking-tight text-white">{band.title}</span>
                <span className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-bold text-barbecue transition-transform duration-200 ease-[var(--ease-out-soft)] group-hover:translate-x-0.5 sm:h-12 sm:px-6 sm:text-base">
                  Ver {band.title.toLowerCase()} <ArrowRight className="size-4" aria-hidden />
                </span>
              </span>
            </Link>
          ))}
        </div>
      ) : null}
      {withoutPhoto.length > 0 ? (
        <ul className="mx-auto mt-5 grid max-w-7xl grid-cols-2 gap-2.5 px-4 sm:gap-3 sm:px-6 lg:grid-cols-3">
          {withoutPhoto.map((band) => (
            <li key={band.key}>
              <Link
                href={band.href}
                className="group glass-card flex h-full min-h-24 items-center gap-3 rounded-[1.35rem] p-4 transition-colors duration-150 hover:bg-white/8 sm:min-h-28 sm:p-5"
                data-testid="category-band"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">{band.title}</span>
                  <span className="mt-0.5 line-clamp-2 text-sm text-white/65">
                    {band.count} {band.count === 1 ? 'opção' : 'opções'}
                    <span className="hidden sm:inline"> · {band.description}</span>
                  </span>
                </span>
                <ArrowRight
                  className="size-5 shrink-0 text-gold transition-transform duration-200 ease-[var(--ease-out-soft)] group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
