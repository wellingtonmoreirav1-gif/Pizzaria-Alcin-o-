'use client';

import { startTransition, useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Monitor, Smartphone } from 'lucide-react';
import { BANNER_LIMITS, type BannerFormValues } from '@/lib/banners';
import { Button, ButtonLink } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { BannerSlide } from '@/components/storefront/banner-slide';
import { CheckboxField, TextField } from '../fields';
import type { FormAction } from '../action-form';
import { BannerImageField } from './banner-image-field';
import { ScaledPreview } from './scaled-preview';

/** Atalhos de destino (o campo aceita qualquer página do site ou endereço https). */
const QUICK_LINKS = [
  { label: 'Cardápio completo', href: '/cardapio' },
  { label: 'Promoções', href: '/cardapio?colecao=promocoes' },
  { label: 'Mais vendidos', href: '/cardapio?colecao=mais-vendidos' },
  { label: 'Pizzas', href: '/pizzas' },
  { label: 'Lanches', href: '/lanches' },
  { label: 'Petiscos', href: '/petiscos' },
  { label: 'Pratos', href: '/pratos' },
  { label: 'Bebidas', href: '/cardapio?categoria=bebidas' },
];

/**
 * Criar ou editar um banner do carrossel: imagens (computador e celular) com enquadramento,
 * textos opcionais, link de destino, ativo e período. A prévia ao lado usa o MESMO
 * componente do site, então o que aparece aqui é o que o cliente vai ver.
 */
export function BannerEditor({
  action,
  initial,
  products,
  isNew,
}: {
  action: FormAction;
  initial: BannerFormValues;
  products: { name: string; slug: string }[];
  isNew: boolean;
}) {
  const [v, setV] = useState(initial);
  const set = <K extends keyof BannerFormValues>(key: K, value: BannerFormValues[K]) => setV((current) => ({ ...current, [key]: value }));
  const toast = useToast();
  const router = useRouter();
  const [state, formAction, pending] = useActionState<Awaited<ReturnType<FormAction>> | null, FormData>(async (prev, form) => {
    const result = await action(prev, form);
    toast(result.message, result.ok ? 'success' : 'error');
    return result;
  }, null);

  useEffect(() => {
    if (state?.ok) router.push('/admin/banners');
  }, [state, router]);

  const feed = v.placement === 'feed';
  const destaque = v.placement === 'destaque';
  const preview = {
    title: v.title.trim() || null,
    body: v.body.trim() || null,
    imageUrl: v.imageUrl || null,
    mobileImageUrl: v.mobileImageUrl || null,
    imageAlt: v.imageAlt.trim() || null,
    focus: v.focus,
    mobileFocus: v.mobileFocus,
    ctaLabel: v.ctaLabel.trim() || null,
  };

  return (
    <form
      className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      <input type="hidden" name="placement" value={v.placement} />
      <input type="hidden" name="imageUrl" value={v.imageUrl} />
      {/* No feed (1080 × 1350) e nos Destaques (1101 × 353) a imagem é uma só: não há outra para o celular. */}
      <input type="hidden" name="mobileImageUrl" value={feed || destaque ? '' : v.mobileImageUrl} />
      <input type="hidden" name="focusX" value={v.focus.x} />
      <input type="hidden" name="focusY" value={v.focus.y} />
      <input type="hidden" name="mobileFocusX" value={v.mobileFocus.x} />
      <input type="hidden" name="mobileFocusY" value={v.mobileFocus.y} />

      <div className="space-y-5">
        <fieldset className="grid gap-2 rounded-2xl border border-line bg-white p-4 sm:grid-cols-3">
          <legend className="px-1 text-sm font-bold text-ink-900">Onde aparece</legend>
          {(
            [
              ['carrossel', 'Carrossel do topo', 'Imagem grande no topo da página inicial.'],
              ['destaque', 'Destaques', 'Uma imagem larga (1101 × 353), inteira no computador e no celular.'],
              ['feed', 'Feed de fotos', 'Uma das 3 fotos do feed, no meio da página inicial.'],
            ] as const
          ).map(([value, label, hint]) => (
            <label
              key={value}
              className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-line p-3 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50"
            >
              <input
                type="radio"
                name="placementChoice"
                checked={v.placement === value}
                onChange={() => set('placement', value)}
                className="mt-1 accent-brand-600"
              />
              <span>
                <span className="block font-semibold">{label}</span>
                <span className="block text-xs text-muted">{hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {destaque ? (
          <BannerImageField
            target="destaque"
            title="Imagem dos Destaques"
            url={v.imageUrl}
            focus={v.focus}
            onUrl={(url) => set('imageUrl', url)}
            onFocus={(f) => set('focus', f)}
          />
        ) : feed ? (
          <BannerImageField
            target="mobile"
            title="Foto do feed"
            url={v.imageUrl}
            focus={v.focus}
            onUrl={(url) => set('imageUrl', url)}
            onFocus={(f) => set('focus', f)}
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <BannerImageField target="desktop" url={v.imageUrl} focus={v.focus} onUrl={(url) => set('imageUrl', url)} onFocus={(f) => set('focus', f)} />
            <BannerImageField
              target="mobile"
              optional
              url={v.mobileImageUrl}
              fallbackUrl={v.imageUrl}
              focus={v.mobileFocus}
              onUrl={(url) => set('mobileImageUrl', url)}
              onFocus={(f) => set('mobileFocus', f)}
            />
          </div>
        )}

        <fieldset className="grid gap-3 rounded-2xl border border-line bg-white p-4 md:grid-cols-2">
          <legend className="px-1 text-sm font-bold text-ink-900">Textos do banner (todos opcionais)</legend>
          <p className="text-xs text-muted md:col-span-2">
            Se a imagem já tem o texto escrito na arte, deixe em branco. Os textos aparecem por cima da foto, com sombra para dar leitura.
          </p>
          <TextField
            label={`Título (${v.title.length}/${BANNER_LIMITS.title})`}
            name="title"
            value={v.title}
            onChange={(e) => set('title', e.target.value)}
            maxLength={BANNER_LIMITS.title}
            placeholder="Ex.: Pizza grande + refri"
            className="md:col-span-2"
          />
          <TextField
            label={`Descrição (${v.body.length}/${BANNER_LIMITS.body})`}
            name="body"
            value={v.body}
            onChange={(e) => set('body', e.target.value)}
            maxLength={BANNER_LIMITS.body}
            placeholder="Ex.: Só às sextas, até as 23h"
            className="md:col-span-2"
          />
          <TextField
            label="Texto do botão"
            name="ctaLabel"
            value={v.ctaLabel}
            onChange={(e) => set('ctaLabel', e.target.value)}
            maxLength={BANNER_LIMITS.ctaLabel}
            placeholder="Ex.: Pedir agora"
            hint="Sem texto, o banner inteiro continua clicável se tiver link."
          />
          <div className="flex flex-col gap-1">
            <TextField
              label="Link de destino"
              name="ctaHref"
              value={v.ctaHref}
              onChange={(e) => set('ctaHref', e.target.value)}
              placeholder="/cardapio?colecao=promocoes"
              list="banner-links"
              hint="Página do site (começa com /) ou endereço https://"
            />
            <datalist id="banner-links">
              {QUICK_LINKS.map((l) => (
                <option key={l.href} value={l.href}>
                  {l.label}
                </option>
              ))}
              {products.map((p) => (
                <option key={p.slug} value={`/produto/${p.slug}`}>
                  {p.name}
                </option>
              ))}
            </datalist>
          </div>
          <fieldset className="flex flex-wrap gap-1.5 md:col-span-2">
            <legend className="sr-only">Atalhos de destino</legend>
            {QUICK_LINKS.map((l) => (
              <button
                key={l.href}
                type="button"
                onClick={() => set('ctaHref', l.href)}
                aria-pressed={v.ctaHref === l.href}
                className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-ink-800 transition-colors hover:border-ink-800 aria-pressed:border-brand-600 aria-pressed:bg-brand-50 aria-pressed:text-brand-700"
              >
                {l.label}
              </button>
            ))}
          </fieldset>
          <TextField
            label="Texto alternativo da imagem"
            name="imageAlt"
            value={v.imageAlt}
            onChange={(e) => set('imageAlt', e.target.value)}
            maxLength={BANNER_LIMITS.imageAlt}
            placeholder="Ex.: Pizza de calabresa saindo do forno"
            hint="Lido para quem usa leitor de tela. Descreva a foto."
            className="md:col-span-2"
          />
        </fieldset>

        <fieldset className="grid gap-3 rounded-2xl border border-line bg-white p-4 md:grid-cols-2">
          <legend className="px-1 text-sm font-bold text-ink-900">Publicação</legend>
          <CheckboxField
            label="Ativo (aparece no site)"
            name="isActive"
            checked={v.isActive}
            onChange={(e) => set('isActive', e.target.checked)}
            className="md:col-span-2"
          />
          <TextField
            label="Exibir a partir de (opcional)"
            name="startsAt"
            type="datetime-local"
            value={v.startsAt}
            onChange={(e) => set('startsAt', e.target.value)}
          />
          <TextField
            label="Exibir até (opcional)"
            name="endsAt"
            type="datetime-local"
            value={v.endsAt}
            onChange={(e) => set('endsAt', e.target.value)}
            hint="Ofertas vencidas saem do ar sozinhas."
          />
        </fieldset>

        {state && !state.ok ? (
          <p className="text-sm font-semibold text-brand-700" role="alert">
            {state.message}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={pending} disabled={pending}>
            {pending ? 'Salvando…' : isNew ? 'Publicar banner' : 'Salvar alterações'}
          </Button>
          <ButtonLink href="/admin/banners" variant="ghost">
            Cancelar
          </ButtonLink>
        </div>
      </div>

      {/* Prévia: o mesmo banner do site, nos dois formatos (no feed, a foto 4:5; nos Destaques, a imagem larga). */}
      <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start" aria-label="Prévia do banner">
        {destaque ? (
          <>
            <div className="rounded-2xl bg-ink-950 p-4 text-white">
              <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-white/60">
                <Monitor className="size-4" aria-hidden /> Prévia no computador
              </p>
              {/* Largura real da seção num computador (1232 px), reduzida para caber aqui. */}
              <div className="overflow-hidden rounded-xl ring-1 ring-white/10">
                <ScaledPreview width={1232} height={395}>
                  <BannerSlide banner={preview} mode="destaque" />
                </ScaledPreview>
              </div>
            </div>
            <div className="rounded-2xl bg-ink-950 p-4 text-white">
              <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-white/60">
                <Smartphone className="size-4" aria-hidden /> Prévia no celular
              </p>
              <div className="mx-auto w-[min(100%,15.5rem)] rounded-[2rem] bg-black p-2 ring-1 ring-white/15">
                {/* Largura da seção num celular comum (390 px menos as margens): a mesma imagem, inteira. */}
                <div className="overflow-hidden rounded-[1.1rem]">
                  <ScaledPreview width={358} height={115}>
                    <BannerSlide banner={preview} mode="destaque" />
                  </ScaledPreview>
                </div>
              </div>
            </div>
          </>
        ) : feed ? (
          <div className="rounded-2xl bg-ink-950 p-4 text-white">
            <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-white/60">
              <Smartphone className="size-4" aria-hidden /> Prévia no feed
            </p>
            <div className="mx-auto w-[min(100%,15.5rem)] overflow-hidden rounded-[1.5rem]">
              <ScaledPreview width={390} height={488}>
                <BannerSlide banner={{ ...preview, mobileImageUrl: null, mobileFocus: v.focus }} mode="mobile" />
              </ScaledPreview>
            </div>
          </div>
        ) : (
          <>
            <div className="rounded-2xl bg-ink-950 p-4 text-white">
              <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-white/60">
                <Monitor className="size-4" aria-hidden /> Prévia no computador
              </p>
              {/* Banner no tamanho real de um computador (1280 px), reduzido para caber aqui. */}
              <div className="overflow-hidden rounded-xl ring-1 ring-white/10">
                <ScaledPreview width={1280} height={467}>
                  <BannerSlide banner={preview} mode="desktop" />
                </ScaledPreview>
              </div>
            </div>
            <div className="rounded-2xl bg-ink-950 p-4 text-white">
              <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-white/60">
                <Smartphone className="size-4" aria-hidden /> Prévia no celular
              </p>
              <div className="mx-auto w-[min(100%,15.5rem)] rounded-[2rem] bg-black p-2 ring-1 ring-white/15">
                {/* Banner no tamanho de um celular comum (390 px de largura), reduzido. */}
                <div className="overflow-hidden rounded-[1.5rem]">
                  <ScaledPreview width={390} height={488}>
                    <BannerSlide banner={preview} mode="mobile" />
                  </ScaledPreview>
                </div>
              </div>
            </div>
          </>
        )}
      </aside>
    </form>
  );
}
