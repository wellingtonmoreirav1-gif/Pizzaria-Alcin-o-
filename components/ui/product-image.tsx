import Image from 'next/image';
import { ImageIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Foto do produto com espaço reservado (sem saltos de layout). Quando ainda não há
 * foto cadastrada, mostra uma arte neutra — NUNCA uma foto de outro produto.
 */
export function ProductImage({
  src,
  alt,
  name,
  sizes = '(max-width: 640px) 50vw, 25vw',
  priority,
  className,
  notice = 'label',
}: {
  src: string | null;
  alt: string | null;
  name: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
  /** Aviso de imagem ilustrativa: texto (janela do produto) ou só um ícone (cartões da lista). */
  notice?: 'label' | 'icon';
}) {
  return (
    <div className={cn('relative aspect-[4/3] overflow-hidden bg-ink-900', className)}>
      {src ? (
        <Image
          src={src}
          alt={alt ?? name}
          fill
          sizes={sizes}
          loading={priority ? 'eager' : undefined}
          // Ilustrações provisórias em SVG (public/images/products) não passam pela otimização.
          unoptimized={src.endsWith('.svg')}
          className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
      ) : null}
      {/* Ilustração provisória: o aviso fica legível aqui, não escrito dentro do desenho. O texto
          alternativo da foto já diz que é ilustrativa; nos cartões basta um ícone discreto. */}
      {src?.startsWith('/images/products/') ? (
        notice === 'icon' ? (
          <span
            aria-hidden
            title="Imagem ilustrativa"
            className="pointer-events-none absolute bottom-2 left-2 grid size-6 place-items-center rounded-full bg-black/55 text-white/85 backdrop-blur-sm"
          >
            <ImageIcon className="size-3.5" />
          </span>
        ) : (
          <span
            aria-hidden
            className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/65 px-2.5 py-1 text-[0.7rem] font-semibold leading-none text-white/90 backdrop-blur-sm"
          >
            Imagem ilustrativa
          </span>
        )
      ) : null}
      {src ? null : (
        <div className="grain absolute inset-0 grid place-items-center" role="img" aria-label={`Foto de ${name} em breve`}>
          <svg viewBox="0 0 120 120" className="w-1/3 text-brand-600/80" aria-hidden>
            <circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" strokeWidth="5" />
            <circle cx="60" cy="60" r="38" fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth="3" strokeDasharray="4 7" />
            <path d="M60 60 L60 10 A50 50 0 0 1 103 35 Z" fill="currentColor" fillOpacity=".9" />
            <circle cx="45" cy="70" r="5" fill="currentColor" fillOpacity=".5" />
            <circle cx="72" cy="78" r="4" fill="currentColor" fillOpacity=".5" />
            <circle cx="62" cy="44" r="3.5" fill="#fff" fillOpacity=".5" />
          </svg>
          <span className="absolute bottom-2 left-0 right-0 text-center text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-white/75">
            Foto em breve
          </span>
        </div>
      )}
    </div>
  );
}
