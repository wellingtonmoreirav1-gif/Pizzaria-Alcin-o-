'use client';

/* eslint-disable @next/next/no-img-element -- prévia da imagem inteira com a área de recorte por cima: precisa do tamanho original do arquivo. */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Crosshair, ImageUp, Monitor, Smartphone, Trash2 } from 'lucide-react';
import { BANNER_MAX_SIDE, BANNER_SIZES, ratioAdvice, type BannerFocus, type BannerTarget } from '@/lib/banners';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useImageUpload } from '../use-image-upload';

/**
 * Área que aparece no banner (em % da imagem inteira), igual ao `object-fit: cover` com
 * `object-position` do site: a foto cobre o espaço e só as sobras são cortadas.
 */
function cropBox(natural: { w: number; h: number } | null, target: BannerTarget, focus: BannerFocus) {
  if (!natural) return null;
  const size = BANNER_SIZES[target];
  const targetRatio = size.width / size.height;
  const imageRatio = natural.w / natural.h;
  const w = imageRatio > targetRatio ? targetRatio / imageRatio : 1;
  const h = imageRatio > targetRatio ? 1 : imageRatio / targetRatio;
  return { left: (1 - w) * (focus.x / 100) * 100, top: (1 - h) * (focus.y / 100) * 100, width: w * 100, height: h * 100 };
}

/**
 * Imagem do banner para um formato (computador ou celular): envio, enquadramento e avisos.
 * - Envia para o Supabase Storage (pasta banners/), guardada de vez.
 * - Toque/clique na foto (ou use os controles) para escolher o ponto que fica no centro;
 *   a moldura clara mostra exatamente o que aparece no carrossel.
 * - `fallbackUrl`: sem imagem própria do celular, enquadra a do computador.
 */
export function BannerImageField({
  target,
  url,
  fallbackUrl,
  focus,
  onUrl,
  onFocus,
  optional,
  title,
}: {
  target: BannerTarget;
  url: string;
  fallbackUrl?: string;
  focus: BannerFocus;
  onUrl: (url: string) => void;
  onFocus: (focus: BannerFocus) => void;
  optional?: boolean;
  /** Título do campo (padrão: "Imagem para computador/celular"). */
  title?: string;
}) {
  const size = BANNER_SIZES[target];
  const { upload, busy, error } = useImageUpload('banners', BANNER_MAX_SIDE);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const shown = url || fallbackUrl || '';

  // A foto pode terminar de carregar antes da página ficar interativa (o onLoad não dispara).
  useEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth) setNatural({ w: el.naturalWidth, h: el.naturalHeight });
  }, [shown]);
  const box = cropBox(natural, target, focus);
  const advice = url && natural ? ratioAdvice(natural.w, natural.h, target) : null;
  const Icon = target === 'mobile' ? Smartphone : Monitor;
  const id = `banner-${target}`;

  function pick(e: ReactPointerEvent<HTMLDivElement>) {
    const rect = frame.current?.getBoundingClientRect();
    if (!rect) return;
    onFocus({
      x: Math.round(Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100))),
      y: Math.round(Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100))),
    });
  }

  return (
    <fieldset className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-describedby={`${id}-ajuda`}>
      <legend className="flex items-center gap-2 px-1 text-sm font-bold text-ink-900">
        <Icon className="size-4 text-brand-600" aria-hidden />
        {title ?? `Imagem para ${target === 'mobile' ? 'celular' : 'computador'}`}
        {optional ? <span className="font-normal text-muted">(opcional)</span> : <span className="text-brand-600">*</span>}
      </legend>
      <p id={`${id}-ajuda`} className="text-xs text-muted">
        Recomendado:{' '}
        <strong className="text-ink-900">
          {size.width} × {size.height} px
        </strong>{' '}
        · JPG, PNG ou WebP até 5 MB.
        {target === 'mobile' && !url ? ' Sem imagem própria, o celular mostra a do computador recortada (escolha o enquadramento abaixo).' : ''}
      </p>

      {shown ? (
        <div className="space-y-2">
          <div
            ref={frame}
            className="relative mx-auto w-fit max-w-full cursor-crosshair touch-none overflow-hidden rounded-xl bg-ink-950"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              pick(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e);
            }}
          >
            {/* biome-ignore lint/performance/noImgElement: imagem inteira com o tamanho original, para desenhar a área de recorte */}
            <img
              ref={img}
              src={shown}
              alt={`Imagem para ${target === 'mobile' ? 'celular' : 'computador'}`}
              className="block max-h-64 w-auto max-w-full select-none"
              draggable={false}
              onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            />
            {box ? (
              <>
                {/* Escurece o que será cortado; a moldura é o que aparece no site. */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute rounded-md ring-2 ring-white shadow-[0_0_0_9999px_rgb(0_0_0/0.55)]"
                  style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%` }}
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-brand-600 text-white ring-2 ring-white"
                  style={{ left: `${focus.x}%`, top: `${focus.y}%` }}
                >
                  <Crosshair className="size-4" />
                </span>
              </>
            ) : null}
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Crosshair className="size-3.5" aria-hidden /> Toque na parte mais importante (o prato) para centralizar. A área clara é o que aparece.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-800">
              Horizontal ({focus.x}%)
              <input
                type="range"
                min={0}
                max={100}
                value={focus.x}
                onChange={(e) => onFocus({ ...focus, x: Number(e.target.value) })}
                className="accent-brand-600"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-800">
              Vertical ({focus.y}%)
              <input
                type="range"
                min={0}
                max={100}
                value={focus.y}
                onChange={(e) => onFocus({ ...focus, y: Number(e.target.value) })}
                className="accent-brand-600"
              />
            </label>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="grid w-full place-items-center gap-2 rounded-xl border-2 border-dashed border-line bg-mist/60 px-4 py-8 text-center text-sm text-muted transition-colors hover:border-brand-600 hover:text-ink-900"
          style={{ aspectRatio: target === 'mobile' ? undefined : `${BANNER_SIZES[target].width} / ${BANNER_SIZES[target].height}` }}
        >
          <ImageUp className="size-7 text-brand-600" aria-hidden />
          <span>
            <strong className="block text-ink-900">Escolher imagem</strong>
            {size.width} × {size.height} px
          </span>
        </button>
      )}

      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label={`Enviar imagem para ${target === 'mobile' ? 'celular' : 'computador'}`}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const result = await upload(file);
          if (result) {
            setNatural({ w: result.width, h: result.height });
            onUrl(result.url);
            onFocus({ x: 50, y: 50 });
          }
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" loading={busy} onClick={() => input.current?.click()}>
          <ImageUp className="size-4" aria-hidden /> {busy ? 'Enviando…' : url ? 'Trocar imagem' : 'Enviar imagem'}
        </Button>
        {url ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onUrl('')}>
            <Trash2 className="size-4" aria-hidden /> Remover
          </Button>
        ) : null}
        {natural && url ? (
          <span className="text-xs text-muted">
            Enviada: {natural.w} × {natural.h} px
          </span>
        ) : null}
      </div>
      {advice ? (
        <p className={cn('rounded-lg bg-warning-50 px-3 py-2 text-xs font-medium text-warning-600')} role="status">
          {advice}
        </p>
      ) : null}
      {error ? (
        <p className="text-xs font-semibold text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
