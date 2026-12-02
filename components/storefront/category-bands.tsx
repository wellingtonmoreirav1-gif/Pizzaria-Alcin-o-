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
 * Faixas largas de ponta a ponta, uma por categoria, logo abaixo dos atalhos. A foto vem de
 * Painel → Fotos e logo → Fotos das categorias (1290 × 480). Sem foto, a faixa mostra o nome
 * da categoria sobre o fundo da marca. Toda a faixa leva à categoria.
 */
export function CategoryBands({ categories, products }: { categories: CatalogCategory[]; products: CatalogProduct[] }) {
  const bands = BANDS.map((band) => {
    const cats = band.slugs.map((slug) => categories.find((c) => c.slug === slug)).filter((c): c is CatalogCategory => Boolean(c));
    const hasProducts = cats.some((c) => products.some((p) => p.categoryId === c.id));
    return { ...band, hasProducts, imageUrl: cats.find((c) => c.imageUrl)?.imageUrl ?? null };
  }).filter((b) => b.hasProducts);
  if (bands.length === 0) return null;

  return (
    <section aria-label="Categorias" className="mt-8 flex flex-col gap-1.5 sm:mt-12 sm:gap-2" data-testid="category-bands">
      {bands.map((band) => (
        <Link
          key={band.key}
          href={band.href}
          aria-label={`Ver ${band.title.toLowerCase()}`}
          className="group relative block aspect-[1290/480] w-full overflow-hidden bg-barbecue"
          data-testid="category-band"
        >
          {band.imageUrl ? (
            <Image
              src={band.imageUrl}
              alt=""
              fill
              sizes="100vw"
              className="object-cover transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-[1.03]"
            />
          ) : (
            // Sem foto ainda: nome da categoria sobre o fundo da marca.
            <div className="absolute inset-0 flex flex-col justify-center gap-1 bg-[radial-gradient(60%_120%_at_100%_50%,rgb(216_48_48/0.45),transparent_70%),radial-gradient(40%_90%_at_0%_100%,rgb(222_153_78/0.18),transparent_70%)] px-6 sm:px-12 lg:px-20">
              <div className="grain absolute inset-0 opacity-40" aria-hidden />
              <p className="relative font-display text-[clamp(1.9rem,7vw,5.5rem)] font-extrabold leading-none tracking-tight">{band.title}</p>
              <p className="relative hidden max-w-xl text-white/75 sm:block sm:text-lg">{band.description}</p>
            </div>
          )}
          <span className="absolute bottom-3 right-3 inline-flex h-10 items-center gap-1.5 rounded-full bg-brand-600 px-4 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgb(216_48_48/0.9)] transition-colors duration-150 group-hover:bg-brand-700 sm:bottom-6 sm:right-8 sm:h-12 sm:px-6 sm:text-base">
            Ver {band.title.toLowerCase()} <ArrowRight className="size-4" aria-hidden />
          </span>
        </Link>
      ))}
    </section>
  );
}
