/* eslint-disable @next/next/no-img-element -- <img> com as props do getImageProps (otimizadas pelo next/image), para o recorte por ponto de foco e a troca computador/celular. */
import { getImageProps } from 'next/image';
import { ArrowRight } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { BANNER_SIZES, bannerAlt, focusToObjectPosition, mobileImageOf } from '@/lib/banners';
import { cn } from '@/lib/utils';
import type { PublicBanner } from '@/types/settings';

export type BannerSlideData = Pick<PublicBanner, 'title' | 'body' | 'imageUrl' | 'mobileImageUrl' | 'imageAlt' | 'focus' | 'mobileFocus' | 'ctaLabel'>;

/** Ilustrações em SVG e arquivos locais pequenos não passam pela otimização de imagens. */
const unoptimized = (src: string) => src.endsWith('.svg') || src.startsWith('blob:') || src.startsWith('data:');

/**
 * Um banner do carrossel. É o MESMO componente na página inicial e na prévia do painel,
 * para a equipe ver exatamente o que o cliente vai ver.
 *
 * - `mode="auto"` (loja): <picture> escolhe a imagem do computador ou do celular pelo
 *   tamanho da tela; só a imagem certa é baixada.
 * - `mode="desktop" | "mobile"` (prévia do painel): força um dos formatos.
 * - `mode="destaque"`: a imagem larga da seção "Destaques" (1101 × 353), igual em qualquer tela.
 *
 * A foto sempre COBRE o espaço (object-fit: cover) a partir do ponto de foco escolhido no
 * painel: nada é esticado nem distorcido, só as bordas são cortadas. O texto muda de
 * posição pelo tamanho do próprio banner (container query), não da tela.
 */
export function BannerSlide({
  banner,
  mode = 'auto',
  priority = false,
  ctaTone = 'brand',
}: {
  banner: BannerSlideData;
  /** destaque = seção "Destaques": uma imagem só (1101 × 353) em qualquer tela, inteira. */
  mode?: 'auto' | 'desktop' | 'mobile' | 'destaque';
  priority?: boolean;
  /** Botão vermelho (carrossel do topo) ou claro (feed: 3 fotos lado a lado não disputam com o "+" dos produtos). */
  ctaTone?: 'brand' | 'light';
}) {
  const alt = bannerAlt(banner);
  const mobileSrc = mobileImageOf(banner);
  const style = {
    '--pos-d': focusToObjectPosition(banner.focus),
    // Sem imagem própria do celular, o recorte do celular usa o foco do celular sobre a foto do computador.
    '--pos-m': focusToObjectPosition(banner.mobileFocus),
  } as CSSProperties;
  const hasText = Boolean(banner.title || banner.body || banner.ctaLabel);
  const loading = priority ? 'eager' : 'lazy';
  const imgClass = 'absolute inset-0 size-full object-cover';

  let image: ReactNode = null;
  if (mode === 'auto' && banner.imageUrl && mobileSrc) {
    const common = { alt, sizes: '(min-width: 1536px) 1440px, 100vw' } as const;
    const desktop = getImageProps({ ...common, ...BANNER_SIZES.desktop, src: banner.imageUrl, unoptimized: unoptimized(banner.imageUrl) }).props;
    const mobile = getImageProps({ ...common, ...BANNER_SIZES.mobile, src: mobileSrc, unoptimized: unoptimized(mobileSrc) }).props;
    const { srcSet: mobileSrcSet, width: _w, height: _h, style: _s, ...rest } = mobile;
    image = (
      <picture>
        <source media="(min-width: 768px)" srcSet={desktop.srcSet ?? desktop.src} sizes={desktop.sizes} />
        <img
          {...rest}
          srcSet={mobileSrcSet}
          loading={loading}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          alt={alt}
          className={cn(imgClass, '[object-position:var(--pos-m)] md:[object-position:var(--pos-d)]')}
        />
      </picture>
    );
  } else {
    const src = mode === 'mobile' ? mobileSrc : banner.imageUrl;
    if (src) {
      const { width, height } = mode === 'mobile' ? BANNER_SIZES.mobile : mode === 'destaque' ? BANNER_SIZES.destaque : BANNER_SIZES.desktop;
      const {
        width: _w,
        height: _h,
        style: _s,
        ...props
      } = getImageProps({
        alt,
        src,
        width,
        height,
        sizes: mode === 'destaque' ? '(min-width: 1280px) 1232px, 100vw' : mode === 'mobile' ? '360px' : '720px',
        unoptimized: unoptimized(src),
      }).props;
      image = (
        // biome-ignore lint/performance/noImgElement: props geradas por getImageProps (otimização do next/image) com recorte por ponto de foco
        <img
          {...props}
          alt={alt}
          loading={loading}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          className={cn(imgClass, mode === 'mobile' ? '[object-position:var(--pos-m)]' : '[object-position:var(--pos-d)]')}
        />
      );
    }
  }

  return (
    <div className="@container relative isolate size-full overflow-hidden bg-ink-900 text-white" style={style}>
      {image ?? <div className="grain absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,rgb(216_48_48/0.45),transparent_60%)]" aria-hidden />}
      {hasText ? (
        <>
          {/* Sombra só onde fica o texto: embaixo no formato alto, à esquerda no largo. */}
          <div
            aria-hidden
            className="absolute inset-0 bg-[linear-gradient(to_top,rgb(28_13_14/0.92)_0%,rgb(28_13_14/0.55)_38%,transparent_68%)] @[42rem]:bg-[linear-gradient(to_right,rgb(28_13_14/0.9)_0%,rgb(28_13_14/0.55)_36%,transparent_66%)]"
          />
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-3 p-5 pb-12 @[22rem]:p-6 @[22rem]:pb-14 @[42rem]:inset-y-0 @[42rem]:right-auto @[42rem]:w-[58%] @[42rem]:justify-center @[42rem]:gap-4 @[42rem]:p-12 @[64rem]:pl-16">
            {banner.title ? (
              <p className="font-display text-[clamp(1.6rem,8cqw,2.4rem)] font-extrabold leading-[1.05] tracking-tight text-balance [text-shadow:0_2px_18px_rgb(0_0_0/0.45)] @[42rem]:text-[clamp(2rem,4.6cqw,4.2rem)]">
                {banner.title}
              </p>
            ) : null}
            {banner.body ? <p className="max-w-[34ch] text-[0.95rem] leading-snug text-white/85 @[42rem]:text-lg">{banner.body}</p> : null}
            {banner.ctaLabel ? (
              <span
                className={cn(
                  'mt-1 inline-flex h-12 items-center gap-2 rounded-full px-6 text-[0.95rem] font-bold transition-colors duration-150',
                  ctaTone === 'light'
                    ? 'bg-white text-barbecue group-hover/slide:bg-fish'
                    : 'bg-brand-600 text-white shadow-[0_12px_28px_-10px_rgb(216_48_48/0.9)] group-hover/slide:bg-brand-700',
                )}
              >
                {banner.ctaLabel}
                <ArrowRight className="size-4" aria-hidden />
              </span>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}
