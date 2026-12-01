import Image from 'next/image';
import { ArrowDown, MessageCircle } from 'lucide-react';
import { ButtonLink, buttonClasses } from '@/components/ui/button';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { cn } from '@/lib/utils';
import type { SiteSettings } from '@/types/settings';
import { HeroCover } from './hero-cover';

/** Título que vinha do cadastro inicial (não é mostrado). */
const LEGACY_TITLE = 'Seu próximo sabor favorito está aqui.';
const DEFAULT_TAGLINE = 'Pizza quentinha, direto do forno pra sua casa!';

const GLASS_BUTTON = 'border-white/45 bg-transparent text-white hover:border-white hover:bg-white/10';

/** Folha de manjericão desenhada (decoração; não é foto de produto). */
function Leaf({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 40" className={className} aria-hidden focusable="false">
      <path d="M2 22C14 4 40 0 62 12C46 32 20 38 2 22Z" fill="#3f8f3a" />
      <path d="M2 22C14 4 40 0 62 12C46 18 24 22 2 22Z" fill="#5aae4c" />
      <path d="M6 22C22 18 40 15 58 12" stroke="#2c6a29" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Azeitona preta desenhada (decoração). */
function Olive({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 32" className={className} aria-hidden focusable="false">
      <ellipse cx="20" cy="16" rx="18" ry="14" fill="#151211" />
      <ellipse cx="13" cy="10" rx="5" ry="3" fill="#4a4440" />
    </svg>
  );
}

/**
 * Capa (inspirada na referência do dono): frase em itálico e o logo centralizados, os botões
 * e, no meio, a FOTO PRINCIPAL enviada no painel (foto real da pizza do Alcinão), sobrepondo a
 * borda curva. Sem foto cadastrada, entra o personagem num disco da cor da página.
 * "Pedir agora" desce até as categorias. Uma frase própria em Configurações → Chamada principal
 * substitui a frase em itálico.
 */
export function Hero({ settings }: { settings: SiteSettings }) {
  const customTitle = settings.heroTitle && settings.heroTitle !== LEGACY_TITLE ? settings.heroTitle : null;
  const city = `${settings.city ?? 'São Bento'} (${settings.state ?? 'PB'})`;
  const photo = settings.heroImageUrl;
  return (
    <HeroCover overlap={Boolean(photo)}>
      <div className="flex flex-col items-center text-center">
        <p className="max-w-xl text-balance font-display text-xl italic text-white/90 sm:text-2xl">{customTitle ?? DEFAULT_TAGLINE}</p>
        <h1 className="mt-2 w-full max-w-[30rem] sm:max-w-[34rem]">
          <Image
            src="/hero/logo-alcinao.webp"
            alt="Pizzaria Alcinão"
            width={1200}
            height={719}
            loading="eager"
            fetchPriority="high"
            sizes="(max-width: 640px) 90vw, 544px"
            className="h-auto w-full drop-shadow-[0_12px_28px_rgba(0,0,0,0.45)] motion-safe:animate-title-in"
          />
          <span className="sr-only"> — pizzaria e churrascaria em {city}</span>
        </h1>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink href="#cardapio" size="lg" variant="dark">
            Pedir agora <ArrowDown className="size-5" aria-hidden />
          </ButtonLink>
          <a
            href={buildWhatsAppUrl(settings.whatsappNumber, 'Olá! Vim pelo site do Alcinão.')}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses('outline', 'lg', GLASS_BUTTON)}
          >
            <MessageCircle className="size-5" aria-hidden /> Falar no WhatsApp
          </a>
        </div>
        <p className="mt-4 flex items-center justify-center gap-2 text-sm text-white">
          <MessageCircle className="size-4" aria-hidden /> Pedido confirmado pela equipe no WhatsApp
        </p>

        {/* Foto principal (ou personagem) com folhas e azeitonas em volta. */}
        <div className={cn('relative mt-8 w-full', photo ? 'max-w-[36rem]' : 'max-w-[26rem] sm:max-w-[30rem]')}>
          <Leaf className="absolute -left-6 top-[18%] w-14 -rotate-12 sm:-left-16 sm:w-20" />
          <Olive className="absolute -left-2 top-[52%] w-7 sm:-left-10 sm:w-9" />
          <Olive className="absolute right-[6%] -top-4 w-6 sm:w-8" />
          <Leaf className="absolute -right-6 top-[38%] w-12 rotate-[160deg] sm:-right-16 sm:w-20" />
          <Olive className="absolute -right-1 top-[70%] w-6 sm:-right-8 sm:w-8" />
          {photo ? (
            <div className="relative aspect-square overflow-hidden rounded-full shadow-[0_30px_60px_-24px_rgb(0_0_0/0.6)]">
              <Image src={photo} alt="Pizza do Alcinão" fill sizes="(max-width: 640px) 90vw, 576px" priority className="object-cover" />
            </div>
          ) : (
            <div className="relative">
              <div
                className="absolute inset-x-[3%] bottom-[2%] aspect-square rounded-full bg-[var(--page-bg)] shadow-[0_24px_60px_-28px_rgb(0_0_0/0.55)] ring-8 ring-white/10"
                aria-hidden
              />
              <Image
                src="/hero/personagem.webp"
                alt=""
                width={1016}
                height={1100}
                loading="eager"
                sizes="(max-width: 640px) 80vw, 480px"
                className="relative mx-auto h-auto w-full"
              />
            </div>
          )}
        </div>
      </div>
    </HeroCover>
  );
}
