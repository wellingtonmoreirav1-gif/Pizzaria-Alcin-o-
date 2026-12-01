'use client';

import Image from 'next/image';
import { CurvedEdge } from './curved-edge';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import type { CatalogProduct } from '@/types/catalog';
import { formatBRL } from '@/lib/money';
import { isProductOrderable, startingPrice } from '@/lib/pricing';
import { useNow } from '@/lib/use-now';
import { buttonClasses } from '@/components/ui/button';
import { useProductDialog } from './product-dialog';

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
 * Destaque da semana: foto grande do lanche ocupando a metade direita da tela e, à
 * esquerda, o nome e o botão de pedido (abre a janela do produto para escolher a quantidade).
 * Sem o produto no cardápio (ou indisponível), o botão leva à lista de lanches.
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
  const media = 'object-cover';

  return (
    // Faixa de promoção (inspirada na referência do dono): painel vermelho com recorte diagonal,
    // título grande entre linhas, botão branco e a foto do lado; bordas curvas em cima e embaixo.
    <section id="em-alta" aria-labelledby={titleId} className="faixa relative isolate overflow-hidden bg-brand-700 text-white">
      <CurvedEdge side="top" className="z-20" />
      <div className="relative lg:min-h-[34rem] xl:min-h-[38rem]">
        {/* Foto: em cima no celular; à direita no computador, por baixo do recorte do painel. */}
        <div className="relative aspect-[16/10] w-full lg:absolute lg:inset-y-0 lg:right-0 lg:aspect-auto lg:w-[58%]">
          <Image src={config.image} alt={config.imageAlt} fill sizes="(max-width: 1024px) 100vw, 58vw" className={media} />
          {config.video ? (
            <video
              ref={videoRef}
              muted
              loop
              playsInline
              preload="none"
              disablePictureInPicture
              aria-hidden
              className={`absolute inset-0 size-full opacity-0 transition-opacity duration-500 data-[ready=true]:opacity-100 ${media}`}
              data-testid="weekly-video"
            >
              <source src={config.video.mp4} type="video/mp4" />
              <source src={config.video.webm} type="video/webm" />
            </video>
          ) : null}
        </div>

        <div className="relative z-10 flex flex-col items-center justify-center bg-brand-600 px-6 pb-16 pt-10 text-center sm:px-10 lg:min-h-[34rem] lg:w-1/2 lg:py-20 lg:pr-24 lg:[clip-path:polygon(0_0,100%_0,86%_100%,0_100%)] xl:min-h-[38rem]">
          <h2 id={titleId} className="font-display tracking-tight">
            <span className="block text-2xl font-semibold italic text-gold sm:text-3xl">Destaque da semana:</span>
            <span className="mx-auto mt-4 block max-w-md border-y-2 border-white/70 py-3 text-balance text-5xl font-black leading-[0.95] sm:text-6xl xl:text-7xl">
              {config.title}
            </span>
          </h2>
          {price ? (
            <p className="mt-5 text-lg font-semibold sm:text-xl">
              Hoje por <span className="align-middle text-[1.75rem] font-black tabular-nums text-gold sm:text-3xl">{formatBRL(price.current)}</span>
            </p>
          ) : null}
          <p className="mt-1 font-display text-lg italic text-white/90">Feito na hora, do jeito do Alcinão.</p>
          <div className="mt-7">
            {product && orderable ? (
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
            )}
          </div>
        </div>
      </div>
      <CurvedEdge side="bottom" className="z-20" />
    </section>
  );
}
