import Image from 'next/image';
import { cn } from '@/lib/utils';

/**
 * Comidas do banner da marca (imagens enviadas pelo dono em 02/12/2026, recortadas com fundo
 * transparente em public/marca/banner/). Posições em % do próprio banner: a primeira linha
 * vale para o formato alto (celular) e a com `@[42rem]:` para o largo (computador).
 * Decorativas: o nome do banner já é lido pelo carrossel.
 */
const FOOD = [
  {
    src: '/marca/banner/pizza.webp',
    width: 1000,
    height: 923,
    sizes: '(min-width: 768px) 34vw, 80vw',
    className: 'left-[13%] top-[34%] w-[74%] @[42rem]:left-[51%] @[42rem]:top-[6%] @[42rem]:w-[33%] z-10 drop-shadow-[0_24px_40px_rgb(0_0_0/0.7)]',
  },
  {
    src: '/marca/banner/refrigerante.webp',
    width: 631,
    height: 700,
    sizes: '(min-width: 768px) 16vw, 36vw',
    className: '-left-[3%] top-[60%] w-[36%] @[42rem]:left-[42%] @[42rem]:top-[40%] @[42rem]:w-[15%] z-20 drop-shadow-[0_18px_30px_rgb(0_0_0/0.65)]',
  },
  {
    src: '/marca/banner/hamburguer.webp',
    width: 608,
    height: 455,
    sizes: '(min-width: 768px) 24vw, 46vw',
    className: '-right-[4%] top-[66%] w-[48%] @[42rem]:right-[3%] @[42rem]:top-[44%] @[42rem]:w-[25%] z-20 drop-shadow-[0_18px_30px_rgb(0_0_0/0.65)]',
  },
  {
    src: '/marca/banner/manjericao-1.webp',
    width: 181,
    height: 219,
    sizes: '120px',
    className: 'left-[4%] top-[29%] w-[12%] -rotate-12 @[42rem]:left-[47%] @[42rem]:top-[8%] @[42rem]:w-[5.5%] z-0',
  },
  {
    src: '/marca/banner/manjericao-2.webp',
    width: 141,
    height: 223,
    sizes: '100px',
    className: 'right-[5%] top-[31%] w-[10%] rotate-12 @[42rem]:right-[7%] @[42rem]:top-[9%] @[42rem]:w-[4.5%] z-0',
  },
  {
    src: '/marca/banner/manjericao-3.webp',
    width: 136,
    height: 147,
    sizes: '90px',
    // Folha "perto da câmera", desfocada: dá profundidade.
    className: 'left-[44%] top-[88%] w-[11%] rotate-45 blur-[1.5px] @[42rem]:left-[70%] @[42rem]:top-[80%] @[42rem]:w-[5%] z-30',
  },
  {
    src: '/marca/banner/manjericao-4.webp',
    width: 143,
    height: 187,
    sizes: '90px',
    className: 'hidden @[42rem]:block @[42rem]:left-[88%] @[42rem]:top-[34%] @[42rem]:w-[4%] -rotate-[20deg] z-0 opacity-90',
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
          className={cn('pointer-events-none absolute h-auto select-none', f.className)}
          draggable={false}
        />
      ))}
    </div>
  );
}
