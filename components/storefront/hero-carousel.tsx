'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { isBannerLive } from '@/lib/banners';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';

export interface HeroSlide {
  id: string;
  /** Nome do slide para leitores de tela (título do banner ou texto alternativo). */
  label: string;
  /** Destino ao tocar no banner: página do site ("/...") ou endereço https externo. */
  href?: string | null;
  content: ReactNode;
  /** Período do banner: fora dele o banner some sozinho (conferido a cada minuto). */
  startsAt?: string | null;
  endsAt?: string | null;
  /** Slide reserva (banner da marca): só aparece quando não há banner no ar. */
  fallback?: boolean;
}

/** Tempo de cada banner na tela. */
const INTERVAL_MS = 6500;
/** Quanto do banner (fração da largura) é preciso arrastar para trocar. */
const SWIPE_THRESHOLD = 0.18;

/**
 * Carrossel principal da página inicial (banners do Painel → Gerenciar banners).
 *
 * - Passa sozinho a cada 6,5 s, com a barrinha do indicador mostrando o tempo; pausa quando
 *   a pessoa passa o mouse, toca, foca um botão, a aba fica escondida ou o carrossel sai da
 *   tela. Botão de pausar (exigência de acessibilidade para conteúdo que se move sozinho).
 * - Setas, indicadores, teclado (← →) e deslizar com o dedo (o rolar da página continua
 *   funcionando: só o gesto horizontal move o carrossel).
 * - Movimento só com transform; com "reduzir movimento" no aparelho não passa sozinho e a
 *   troca é instantânea.
 */
export function HeroCarousel({ slides: allSlides, fetchedAt, label = 'Destaques e promoções' }: { slides: HeroSlide[]; fetchedAt: string; label?: string }) {
  const now = useNow(fetchedAt);
  const live = allSlides.filter((s) => !s.fallback && isBannerLive({ startsAt: s.startsAt ?? null, endsAt: s.endsAt ?? null }, now));
  // O destaque é sempre UMA imagem (pedido do dono, 04/12/2026): o primeiro banner no ar, na
  // ordem do painel. Sem banner no ar, entra o banner da marca.
  const slides = live.length > 0 ? live.slice(0, 1) : allSlides.filter((s) => s.fallback);
  const isBanner = live.length > 0;
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [dragging, setDragging] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ id: -1, startX: 0, startY: 0, dx: 0, axis: null as 'x' | 'y' | null, t: 0 });
  const movedRef = useRef(false);

  const go = useCallback((next: number) => setIndex(((next % count) + count) % count), [count]);
  // Um banner saiu do ar enquanto a página estava aberta: volta para um que existe.
  if (index >= count && count > 0) setIndex(0);

  // "Reduzir movimento", aba escondida e carrossel fora da tela pausam a passagem automática.
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMedia = () => setReducedMotion(media.matches);
    onMedia();
    media.addEventListener('change', onMedia);
    const onVisibility = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisibility);
    const root = rootRef.current;
    const observer = root
      ? new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting) && document.visibilityState === 'visible'), { threshold: 0.35 })
      : null;
    if (root) observer?.observe(root);
    if (root) root.dataset.ready = 'true';
    return () => {
      media.removeEventListener('change', onMedia);
      document.removeEventListener('visibilitychange', onVisibility);
      observer?.disconnect();
    };
  }, []);

  const playing = count > 1 && !userPaused && !hovered && !focused && visible && !reducedMotion && !dragging;

  function onPointerDown(e: ReactPointerEvent) {
    if (count < 2 || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, dx: 0, axis: null, t: performance.now() };
    movedRef.current = false;
  }

  function onPointerMove(e: ReactPointerEvent) {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (d.axis === null) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (d.axis === 'y') return;
      viewportRef.current?.setPointerCapture(e.pointerId);
      setDragging(true);
    }
    if (d.axis !== 'x') return;
    movedRef.current = true;
    d.dx = dx;
    const width = viewportRef.current?.clientWidth ?? 1;
    // Nas pontas, o banner resiste um pouco (sem "sair" da faixa).
    const edge = (index === 0 && dx > 0) || (index === count - 1 && dx < 0) ? 0.35 : 1;
    if (trackRef.current) trackRef.current.style.transform = `translate3d(calc(${-index * 100}% + ${dx * edge}px), 0, 0)`;
    if (Math.abs(dx) > width) d.dx = Math.sign(dx) * width;
  }

  function onPointerEnd(e: ReactPointerEvent) {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    drag.current.id = -1;
    if (d.axis !== 'x') return;
    const width = viewportRef.current?.clientWidth ?? 1;
    const velocity = Math.abs(d.dx) / Math.max(1, performance.now() - d.t);
    const passed = Math.abs(d.dx) > width * SWIPE_THRESHOLD || (velocity > 0.5 && Math.abs(d.dx) > 30);
    if (trackRef.current) trackRef.current.style.transform = '';
    setDragging(false);
    // Pelo dedo não dá a volta (nas pontas o banner só resiste); setas e tempo dão a volta.
    const target = index + (d.dx < 0 ? 1 : -1);
    if (passed && target >= 0 && target < count) go(target);
  }

  if (count === 0) return null;

  return (
    <section
      ref={rootRef}
      aria-roledescription="carrossel"
      aria-label={label}
      data-testid="hero-carousel"
      className="relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(index + 1);
        else if (e.key === 'ArrowLeft') go(index - 1);
      }}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: arrastar com o dedo é um atalho; setas, indicadores e teclado fazem o mesmo */}
      <div
        ref={viewportRef}
        className={cn(
          'relative w-full touch-pan-y select-none overflow-hidden bg-ink-900 shadow-[0_30px_80px_-40px_rgb(0_0_0/0.95)] ring-1 ring-white/8',
          // Banner do painel: 1101 × 353 em qualquer tela, a arte inteira (nada é cortado).
          isBanner
            ? 'aspect-[1101/353] rounded-[1.1rem] sm:rounded-[1.5rem] md:rounded-[2rem]'
            : 'aspect-[4/5] max-h-[calc(var(--app-h-stable)*0.72)] rounded-[1.75rem] md:aspect-[1920/700] md:max-h-none md:rounded-[2rem]',
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={(e) => {
          // Depois de arrastar, soltar o dedo não abre o banner.
          if (movedRef.current) {
            e.preventDefault();
            e.stopPropagation();
            movedRef.current = false;
          }
        }}
        onDragStart={(e) => e.preventDefault()}
      >
        <div
          ref={trackRef}
          aria-live={playing ? 'off' : 'polite'}
          className={cn('flex size-full', !dragging && 'transition-transform duration-700 ease-[var(--ease-out-soft)] motion-reduce:transition-none')}
          style={{ transform: `translate3d(${-index * 100}%, 0, 0)` }}
        >
          {slides.map((slide, i) => {
            const active = i === index;
            const inner = (
              <div
                className={cn(
                  'size-full transition-transform duration-[1200ms] ease-[var(--ease-out-soft)] motion-reduce:transition-none',
                  // O banner que chega "assenta" de leve (1,04 → 1); nada começa do zero.
                  active ? 'scale-100' : 'scale-[1.04]',
                )}
              >
                {slide.content}
              </div>
            );
            const external = slide.href?.startsWith('https://');
            return (
              // biome-ignore lint/a11y/useSemanticElements: padrão de carrossel do WAI-ARIA (cada banner é um grupo com nome "1 de 3")
              <div
                key={slide.id}
                role="group"
                aria-roledescription="banner"
                aria-label={`${i + 1} de ${count}: ${slide.label}`}
                inert={!active}
                className="relative size-full shrink-0 overflow-hidden"
              >
                {slide.href ? (
                  external ? (
                    <a href={slide.href} target="_blank" rel="noopener noreferrer" className="group/slide block size-full" draggable={false}>
                      {inner}
                    </a>
                  ) : (
                    <Link href={slide.href} className="group/slide block size-full" draggable={false}>
                      {inner}
                    </Link>
                  )
                ) : (
                  inner
                )}
              </div>
            );
          })}
        </div>

        {count > 1 ? (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 md:inset-x-5 md:bottom-5">
            {/* biome-ignore lint/a11y/useSemanticElements: grupo de botões do carrossel, sem formulário */}
            <div className="glass pointer-events-auto flex items-center gap-1 rounded-full px-2 py-1.5" role="group" aria-label="Escolher banner">
              {slides.map((slide, i) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Ir para o banner ${i + 1} de ${count}`}
                  aria-current={i === index ? 'true' : undefined}
                  className="group/dot grid h-6 place-items-center px-1"
                >
                  <span
                    className={cn(
                      'relative block h-1.5 overflow-hidden rounded-full bg-white transition-opacity duration-200',
                      i === index ? 'w-7 opacity-100 [background-color:rgb(255_255_255/0.3)]' : 'w-1.5 opacity-45 group-hover/dot:opacity-80',
                    )}
                  >
                    {i === index ? (
                      <span
                        key={`${index}-${reducedMotion}`}
                        className="absolute inset-0 origin-left rounded-full bg-gold"
                        style={
                          reducedMotion || count < 2
                            ? undefined
                            : {
                                animation: `carousel-progress ${INTERVAL_MS}ms linear forwards`,
                                animationPlayState: playing ? 'running' : 'paused',
                              }
                        }
                        onAnimationEnd={() => go(index + 1)}
                      />
                    ) : null}
                  </span>
                </button>
              ))}
            </div>
            <div className="pointer-events-auto flex items-center gap-1.5">
              {reducedMotion ? null : (
                <button
                  type="button"
                  onClick={() => setUserPaused((p) => !p)}
                  className="glass grid size-10 place-items-center rounded-full text-white transition-colors duration-150 hover:bg-white/15"
                  aria-label={userPaused ? 'Continuar passagem automática' : 'Pausar passagem automática'}
                  aria-pressed={userPaused}
                >
                  {userPaused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
                </button>
              )}
              <button
                type="button"
                onClick={() => go(index - 1)}
                className="glass grid size-10 place-items-center rounded-full text-white transition-colors duration-150 hover:bg-white/15 md:size-11"
                aria-label="Banner anterior"
              >
                <ChevronLeft className="size-5" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => go(index + 1)}
                className="glass grid size-10 place-items-center rounded-full text-white transition-colors duration-150 hover:bg-white/15 md:size-11"
                aria-label="Próximo banner"
              >
                <ChevronRight className="size-5" aria-hidden />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
