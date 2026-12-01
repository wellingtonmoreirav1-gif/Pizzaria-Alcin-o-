'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import type { CatalogProduct } from '@/types/catalog';
import { formatBRL } from '@/lib/money';
import { isProductOrderable, startingPrice } from '@/lib/pricing';
import { useNow } from '@/lib/use-now';
import { buttonClasses } from '@/components/ui/button';
import { useProductDialog } from './product-dialog';
import { PromoSlide } from './promo-slide';

export interface WeeklyFeatureConfig {
  /** Nome em destaque (pode ser diferente do nome no cardápio). */
  title: string;
  /** Produto do cardápio que o botão abre. */
  productSlug: string;
  /** Imagem parada: aparece na hora e fica no lugar do vídeo para quem pede menos movimento. */
  image: string;
  imageAlt: string;
  /** Vídeo em loop, sem som (opcional). MP4 primeiro (mais leve); WebM para navegadores sem H.264. */
  video?: { mp4: string; webm: string };
}

/**
 * Destaque da semana: primeiro slide da faixa de promoção (foto/vídeo do lanche e o botão de
 * pedido, que abre a janela do produto). Sem o produto no cardápio (ou indisponível), o botão
 * leva à lista de lanches.
 */
export function WeeklyFeature({ config, product, fetchedAt }: { config: WeeklyFeatureConfig; product?: CatalogProduct; fetchedAt: string }) {
  const now = useNow(fetchedAt);
  const dialog = useProductDialog();
  const orderable = product ? isProductOrderable(product, now) : false;
  const price = product && orderable ? startingPrice(product, now) : null;
  const titleId = 'destaque-semana-titulo';
  const videoRef = useRef<HTMLVideoElement>(null);

  // O vídeo só baixa quando pelo menos metade dele aparece (no celular o destaque começa
  // na beirada da 1ª tela: baixar antes gastava o 4G de quem nem rolou) e pausa fora dela;
  // com "menos movimento" ou economia de dados fica só a imagem parada.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    if (reduce || saveData) return;
    const onPlaying = () => (video.dataset.ready = 'true');
    video.addEventListener('playing', onPlaying);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.intersectionRatio >= 0.5) {
          if (video.preload !== 'auto') {
            video.preload = 'auto';
            video.load();
          }
          video.play().catch(() => {});
        } else if (!entry.isIntersecting) video.pause();
      },
      { threshold: [0, 0.5] },
    );
    io.observe(video);
    return () => {
      io.disconnect();
      video.removeEventListener('playing', onPlaying);
    };
  }, []);
  const cta =
    product && orderable ? (
      // Link para a página do lanche (funciona antes de a página carregar); depois, abre a janela de pedido.
      <Link
        href={`/produto/${product.slug}`}
        onClick={(e) => {
          e.preventDefault();
          dialog.open(product, fetchedAt);
        }}
        className={buttonClasses('dark', 'lg', 'rounded-full shadow-[var(--shadow-float)]')}
      >
        Pedir agora <ArrowRight className="size-5" aria-hidden />
      </Link>
    ) : (
      <Link href="/cardapio?categoria=lanches-tradicionais" className={buttonClasses('dark', 'lg', 'rounded-full shadow-[var(--shadow-float)]')}>
        Pedir agora <ArrowRight className="size-5" aria-hidden />
      </Link>
    );

  return (
    <PromoSlide
      id="em-alta"
      titleId={titleId}
      headingLevel={2}
      eyebrow="Destaque da semana:"
      title={config.title}
      subtitle={
        price ? (
          <>
            Hoje por <span className="align-middle text-[1.75rem] font-black tabular-nums text-gold sm:text-3xl">{formatBRL(price.current)}</span>
          </>
        ) : null
      }
      note="Feito na hora, do jeito do Alcinão."
      cta={cta}
      media={
        <>
          <Image src={config.image} alt={config.imageAlt} fill sizes="(max-width: 768px) 92vw, 640px" className="object-cover" />
          {config.video ? (
            <video
              ref={videoRef}
              muted
              loop
              playsInline
              preload="none"
              disablePictureInPicture
              aria-hidden
              className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-500 data-[ready=true]:opacity-100"
              data-testid="weekly-video"
            >
              <source src={config.video.mp4} type="video/mp4" />
              <source src={config.video.webm} type="video/webm" />
            </video>
          ) : null}
        </>
      }
    />
  );
}
