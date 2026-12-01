import { getActiveBanners, getApprovedReviews, getCatalog, getOperation } from '@/lib/catalog/queries';
import { Hero } from '@/components/storefront/hero';
import { PizzaBand } from '@/components/storefront/pizza-band';
import { HomeCategories, HomePromos } from '@/components/storefront/home-showcase';
import { Testimonials } from '@/components/storefront/testimonials';
import { StoryTimeline } from '@/components/storefront/story-timeline';
import { ClosingInfo } from '@/components/storefront/closing-info';
import { EmptyState, Notice } from '@/components/ui/feedback';
import { RestaurantJsonLd } from '@/components/storefront/json-ld';
import { WhatsAppCta } from '@/components/storefront/whatsapp-cta';

/**
 * Página inicial: capa (arte do Alcinão na madeira) → faixa da pizza (foto do painel) →
 * categorias (levam ao pedido passo a passo; o cardápio completo fica em /cardapio) →
 * carrossel de promoção (destaque da semana e banners) → "Bom saber" → comentários →
 * história → WhatsApp.
 */
export default async function HomePage() {
  const [{ data: catalog, error }, { data: operation }, banners, reviews] = await Promise.all([
    getCatalog(),
    getOperation(),
    getActiveBanners(),
    getApprovedReviews(),
  ]);
  const empty = catalog.products.length === 0 && !error;
  return (
    <>
      <RestaurantJsonLd settings={operation.settings} hours={operation.hours.hours} />
      <Hero settings={operation.settings} />
      <PizzaBand photoUrl={operation.settings.heroImageUrl} />
      {error ? (
        <div className="mx-auto max-w-3xl px-4 pt-8">
          <Notice tone="warning" title="Cardápio temporariamente indisponível">
            {error}
          </Notice>
        </div>
      ) : null}
      {empty ? (
        <div className="mx-auto max-w-3xl px-4 py-16">
          <EmptyState title="Cardápio em preparação">O cardápio completo será publicado em breve.</EmptyState>
        </div>
      ) : (
        <HomeCategories catalog={catalog} />
      )}
      {empty ? null : <HomePromos catalog={catalog} banners={banners} />}
      <ClosingInfo delivery={operation.settings.deliveryEnabled} hours={operation.hours.hours} />
      <Testimonials reviews={reviews} />
      <StoryTimeline />
      <WhatsAppCta settings={operation.settings} />
    </>
  );
}
