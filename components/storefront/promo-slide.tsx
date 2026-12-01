import type { ReactNode } from 'react';

/**
 * Um slide da faixa de promoção (formato da referência do dono): painel vermelho com recorte
 * diagonal, título grande entre linhas, frase curta e botão branco; a foto do lado. A foto tem
 * SEMPRE a proporção 4:3, no celular e no computador, então todos os slides ficam do mesmo
 * tamanho (envie fotos 4:3, por exemplo 1600×1200).
 */
export function PromoSlide({
  id,
  eyebrow,
  title,
  titleId,
  headingLevel = 3,
  subtitle,
  note,
  cta,
  media,
}: {
  id?: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  titleId?: string;
  headingLevel?: 2 | 3;
  subtitle?: ReactNode;
  note?: ReactNode;
  cta?: ReactNode;
  media: ReactNode;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <article
      id={id}
      aria-labelledby={titleId}
      className="grid overflow-hidden rounded-[var(--radius-card)] bg-brand-600 text-white shadow-[var(--shadow-float)] md:grid-cols-2"
    >
      <div className="relative aspect-[4/3] md:order-2">{media}</div>
      <div className="relative flex flex-col items-center justify-center px-6 py-10 text-center sm:px-10 md:pr-16 md:[clip-path:polygon(0_0,100%_0,90%_100%,0_100%)]">
        <Heading id={titleId} className="font-display tracking-tight">
          {eyebrow ? <span className="block text-2xl font-semibold italic text-gold sm:text-3xl">{eyebrow}</span> : null}
          <span className="mx-auto mt-3 block max-w-md border-y-2 border-white/70 py-2 text-balance text-4xl font-black leading-[0.95] sm:text-5xl lg:text-6xl">
            {title}
          </span>
        </Heading>
        {subtitle ? <div className="mt-4 text-base font-semibold sm:text-lg">{subtitle}</div> : null}
        {note ? <p className="mt-1 font-display text-base italic text-white/90 sm:text-lg">{note}</p> : null}
        {cta ? <div className="mt-6">{cta}</div> : null}
      </div>
    </article>
  );
}
