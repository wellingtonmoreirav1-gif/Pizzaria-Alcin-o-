import Image from 'next/image';

/**
 * Banner da marca: aparece no carrossel enquanto a equipe não cadastra banners no painel
 * (e depois some sozinho). Logo oficial completa sobre o fundo preto texturizado da arte
 * do restaurante, com um brilho vermelho atrás do personagem. Sem promoção inventada.
 */
export function BrandSlide({ city, priority, tagline }: { city: string; priority?: boolean; tagline?: string | null }) {
  return (
    <div className="@container relative isolate size-full overflow-hidden bg-[#0b0b0b] text-white">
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
        className="absolute inset-0 -z-10 bg-[radial-gradient(70%_60%_at_70%_55%,rgb(200_16_46/0.45),transparent_70%),radial-gradient(ellipse_80%_80%_at_50%_50%,transparent_40%,rgb(0_0_0/0.7)_100%)]"
      />
      <div className="flex size-full flex-col items-center justify-center gap-5 px-6 pb-16 text-center @[42rem]:flex-row @[42rem]:justify-between @[42rem]:gap-10 @[42rem]:px-14 @[42rem]:pb-6 @[42rem]:text-left">
        <div className="order-2 flex max-w-md flex-col items-center gap-3 @[42rem]:order-1 @[42rem]:items-start">
          <p className="rounded-full bg-white/8 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-gold ring-1 ring-white/10">
            Pizzaria e Churrascaria · {city}
          </p>
          {tagline ? (
            // Frase própria de Painel → Configurações → Chamada principal.
            <p className="font-display text-[clamp(1.5rem,7.4cqw,2.2rem)] font-extrabold leading-[1.08] tracking-tight text-balance @[42rem]:text-[clamp(2rem,4cqw,3.6rem)]">
              {tagline}
            </p>
          ) : (
            <p className="font-display text-[clamp(1.5rem,7.4cqw,2.2rem)] font-extrabold leading-[1.08] tracking-tight text-balance @[42rem]:text-[clamp(2rem,4cqw,3.6rem)]">
              Pizza quentinha, lanche na chapa e <span className="text-gold">churrasco de verdade.</span>
            </p>
          )}
          <span className="mt-1 inline-flex h-12 items-center rounded-full bg-brand-600 px-6 text-[0.95rem] font-bold text-white shadow-[0_12px_28px_-10px_rgb(200_16_46/0.9)] transition-colors duration-150 group-hover/slide:bg-brand-500">
            Ver o cardápio
          </span>
        </div>
        <Image
          src="/marca/logo-alcinao-completa.webp"
          alt="Pizzaria Alcinão"
          width={1181}
          height={575}
          sizes="(min-width: 768px) 46vw, 88vw"
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          className="order-1 h-auto w-[min(88%,26rem)] drop-shadow-[0_18px_40px_rgb(0_0_0/0.6)] @[42rem]:order-2 @[42rem]:w-[48%] @[42rem]:max-w-[40rem]"
        />
      </div>
    </div>
  );
}
