import Image from 'next/image';
import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

/**
 * Comidas do banner da marca (imagens enviadas pelo dono em 02/12/2026, recortadas com fundo
 * transparente em public/marca/banner/). Posições em % do próprio banner: a primeira linha
 * vale para o formato alto (celular) e a com `@[42rem]:` para o largo (computador).
 * Decorativas: o nome do banner já é lido pelo carrossel. Ficam abaixo da logo, separadas
 * dela, flutuando (`float`: duração e atraso em segundos de cada uma).
 */
const FOOD = [
  {
    src: '/marca/banner/pizza.webp',
    width: 1000,
    height: 923,
    sizes: '(min-width: 768px) 34vw, 80vw',
    className: 'left-[18%] top-[41%] w-[64%] @[42rem]:left-[53%] @[42rem]:top-[9%] @[42rem]:w-[31%] z-10 drop-shadow-[0_30px_40px_rgb(0_0_0/0.7)]',
    float: { duration: 6.5, delay: 0 },
  },
  {
    src: '/marca/banner/refrigerante.webp',
    width: 631,
    height: 700,
    sizes: '(min-width: 768px) 16vw, 36vw',
    className: 'left-[1%] top-[63%] w-[31%] @[42rem]:left-[47%] @[42rem]:top-[44%] @[42rem]:w-[13%] z-20 drop-shadow-[0_24px_30px_rgb(0_0_0/0.65)]',
    float: { duration: 5.5, delay: -1.8 },
  },
  {
    src: '/marca/banner/hamburguer.webp',
    width: 608,
    height: 455,
    sizes: '(min-width: 768px) 24vw, 46vw',
    className: '-right-[2%] top-[70%] w-[43%] @[42rem]:right-[3%] @[42rem]:top-[46%] @[42rem]:w-[24%] z-20 drop-shadow-[0_24px_30px_rgb(0_0_0/0.65)]',
    float: { duration: 6, delay: -3.2 },
  },
  {
    src: '/marca/banner/manjericao-1.webp',
    width: 181,
    height: 219,
    sizes: '120px',
    className: 'left-[5%] top-[43%] w-[11%] -rotate-12 @[42rem]:left-[48%] @[42rem]:top-[10%] @[42rem]:w-[5.5%] z-0',
    float: { duration: 5, delay: -0.6 },
  },
  {
    src: '/marca/banner/manjericao-2.webp',
    width: 141,
    height: 223,
    sizes: '100px',
    className: 'right-[5%] top-[46%] w-[9%] rotate-12 @[42rem]:right-[7%] @[42rem]:top-[11%] @[42rem]:w-[4.5%] z-0',
    float: { duration: 5.8, delay: -2.4 },
  },
  {
    src: '/marca/banner/manjericao-3.webp',
    width: 136,
    height: 147,
    sizes: '90px',
    // Folha "perto da câmera", desfocada: dá profundidade.
    className: 'left-[46%] top-[89%] w-[10%] rotate-45 blur-[1.5px] @[42rem]:left-[70%] @[42rem]:top-[82%] @[42rem]:w-[5%] z-30',
    float: { duration: 4.6, delay: -1.2 },
  },
  {
    src: '/marca/banner/manjericao-4.webp',
    width: 143,
    height: 187,
    sizes: '90px',
    className: 'hidden @[42rem]:block @[42rem]:left-[88%] @[42rem]:top-[36%] @[42rem]:w-[4%] -rotate-[20deg] z-0 opacity-90',
    float: { duration: 5.2, delay: -3.6 },
  },
] as const;

/**
 * Banner da marca: aparece no carrossel enquanto a equipe não cadastra banners no painel
 * (e depois some sozinho). Logo oficial completa e uma composição com pizza, refrigerante,
 * hambúrguer e folhas de manjericão, sobre o fundo preto texturizado da arte do restaurante.
 * Sem promoção inventada: o banner inteiro leva ao cardápio.
 */
export function BrandSlide({ priority }: { priority?: boolean }) {
  return (
    <div className="@container relative isolate size-full overflow-hidden bg-[#1c0d0e] text-white">
      <Image
        src="/hero/fundo-preto.webp"
        alt=""
        fill
        sizes="100vw"
        className="-z-10 object-cover opacity-90"
        loading={priority ? 'eager' : 'lazy'}
        aria-hidden
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(60%_45%_at_50%_62%,rgb(216_48_48/0.5),transparent_70%),radial-gradient(ellipse_85%_85%_at_50%_50%,transparent_40%,rgb(0_0_0/0.75)_100%)] @[42rem]:bg-[radial-gradient(40%_70%_at_70%_50%,rgb(216_48_48/0.5),transparent_70%),radial-gradient(ellipse_85%_85%_at_50%_50%,transparent_40%,rgb(0_0_0/0.75)_100%)]"
      />
      <Image
        src="/marca/logo-alcinao-completa.webp"
        alt="Pizzaria Alcinão"
        width={1181}
        height={575}
        sizes="(min-width: 768px) 40vw, 80vw"
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        className="absolute left-[11%] top-[5%] z-10 h-auto w-[78%] drop-shadow-[0_18px_40px_rgb(0_0_0/0.6)] @[42rem]:left-[5%] @[42rem]:top-1/2 @[42rem]:w-[38%] @[42rem]:-translate-y-1/2"
      />
      {FOOD.map((f) => (
        <Image
          key={f.src}
          src={f.src}
          alt=""
          aria-hidden
          width={f.width}
          height={f.height}
          sizes={f.sizes}
          loading={priority ? 'eager' : 'lazy'}
          // "Levitando" (pedido do dono): sobe e desce devagar, cada uma no seu ritmo. Só transform;
          // com "reduzir movimento" no aparelho fica parada.
          className={cn(
            'pointer-events-none absolute h-auto select-none animate-[levitate_var(--float-d)_var(--ease-float)_infinite] motion-reduce:animate-none',
            f.className,
          )}
          style={{ '--float-d': `${f.float.duration}s`, animationDelay: `${f.float.delay}s` } as CSSProperties}
          draggable={false}
        />
      ))}
    </div>
  );
}
