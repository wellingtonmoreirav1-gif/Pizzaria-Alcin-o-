/* eslint-disable @next/next/no-img-element -- miniaturas pequenas da lista; a prévia completa usa o componente do site. */
import Link from 'next/link';
import { connection } from 'next/server';
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Monitor, Pencil, Smartphone, Star } from 'lucide-react';
import { requireStaff, PERMISSIONS } from '@/lib/auth/session';
import { createSessionClient } from '@/lib/supabase/server';
import {
  BANNER_SIZES,
  EMPTY_BANNER,
  FEED_LIMIT,
  clampFocus,
  focusToObjectPosition,
  isBannerLive,
  toPlacement,
  type BannerFormValues,
  type BannerPlacement,
} from '@/lib/banners';
import { PageHeader, toLocalInput } from '@/components/admin/fields';
import { ActionForm } from '@/components/admin/action-form';
import { BannerEditor } from '@/components/admin/banners/banner-editor';
import { ButtonLink } from '@/components/ui/button';
import { Badge, EmptyState } from '@/components/ui/feedback';
import { deleteBanner, moveBanner, saveBanner, setBannerActive } from './actions';

export const metadata = { title: 'Gerenciar banners' };

type Banner = {
  id: string;
  title: string | null;
  body: string | null;
  image_url: string | null;
  mobile_image_url: string | null;
  image_alt: string | null;
  image_focus_x: number | null;
  image_focus_y: number | null;
  mobile_focus_x: number | null;
  mobile_focus_y: number | null;
  cta_label: string | null;
  cta_href: string | null;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  sort_order: number;
  /** Ausente enquanto o banco não recebe a migration de 01/12/2026. */
  placement?: string | null;
};

function toForm(b: Banner): BannerFormValues {
  return {
    placement: toPlacement(b.placement),
    title: b.title ?? '',
    body: b.body ?? '',
    imageUrl: b.image_url ?? '',
    mobileImageUrl: b.mobile_image_url ?? '',
    imageAlt: b.image_alt ?? '',
    focus: { x: clampFocus(b.image_focus_x), y: clampFocus(b.image_focus_y) },
    mobileFocus: { x: clampFocus(b.mobile_focus_x), y: clampFocus(b.mobile_focus_y) },
    ctaLabel: b.cta_label ?? '',
    ctaHref: b.cta_href ?? '',
    isActive: b.is_active,
    startsAt: toLocalInput(b.starts_at),
    endsAt: toLocalInput(b.ends_at),
  };
}

const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza', dateStyle: 'short', timeStyle: 'short' });

function statusOf(b: Banner, now: Date) {
  if (!b.is_active) return { label: 'Desativado', tone: 'neutral' as const };
  if (isBannerLive({ startsAt: b.starts_at, endsAt: b.ends_at }, now)) return { label: 'No ar', tone: 'success' as const };
  if (b.starts_at && new Date(b.starts_at) > now) return { label: `Agendado · ${fmt(b.starts_at)}`, tone: 'warning' as const };
  return { label: 'Vencido', tone: 'neutral' as const };
}

/** Orientação visual das medidas, sempre visível no topo da seção. */
function SizeGuide() {
  return (
    <section aria-labelledby="medidas" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <h2 id="medidas" className="text-sm font-bold text-ink-900">
        Tamanhos recomendados das imagens
      </h2>
      <div className="mt-3 flex flex-wrap items-end gap-6">
        <figure className="flex flex-col gap-2">
          <div className="grid aspect-[1920/700] w-60 place-items-center rounded-lg border-2 border-dashed border-brand-600/60 bg-brand-50 text-brand-700">
            <Monitor className="size-6" aria-hidden />
          </div>
          <figcaption className="text-sm">
            <strong>Computador</strong>: {BANNER_SIZES.desktop.width} × {BANNER_SIZES.desktop.height} px
          </figcaption>
        </figure>
        <figure className="flex flex-col gap-2">
          <div className="grid aspect-[1080/1350] w-24 place-items-center rounded-lg border-2 border-dashed border-gold/70 bg-gold-soft text-gold">
            <Smartphone className="size-6" aria-hidden />
          </div>
          <figcaption className="text-sm">
            <strong>Celular</strong>: {BANNER_SIZES.mobile.width} × {BANNER_SIZES.mobile.height} px <span className="text-muted">(opcional)</span>
            <span className="block text-muted">Fotos do feed: mesmo tamanho.</span>
          </figcaption>
        </figure>
        <figure className="flex flex-col gap-2">
          <div className="grid aspect-[1101/353] w-48 place-items-center rounded-lg border-2 border-dashed border-ink-800/40 bg-mist text-ink-800">
            <Star className="size-6" aria-hidden />
          </div>
          <figcaption className="text-sm">
            <strong>Destaques</strong>: {BANNER_SIZES.destaque.width} × {BANNER_SIZES.destaque.height} px
            <span className="block text-muted">Uma imagem só, inteira no computador e no celular.</span>
          </figcaption>
        </figure>
        <ul className="min-w-60 flex-1 list-disc space-y-1 pl-5 text-sm text-muted">
          <li>JPG, PNG ou WebP, até 5 MB. As fotos são guardadas no armazenamento do site (Supabase).</li>
          <li>Enviou só a imagem do computador? O celular mostra a mesma foto recortada; escolha o enquadramento.</li>
          <li>As imagens nunca são esticadas: só as sobras das bordas são cortadas. Deixe textos da arte longe das bordas.</li>
          <li>
            A seção <strong>Destaques</strong> mostra uma imagem só: a primeira ativa da lista. No celular ela aparece inteira, menor: use letras grandes na
            arte.
          </li>
          <li>Use apenas promoções reais, com preço e prazo combinados com a equipe.</li>
        </ul>
      </div>
    </section>
  );
}

export default async function BannersPage({ searchParams }: PageProps<'/admin/banners'>) {
  await requireStaff([...PERMISSIONS.banners]);
  await connection();
  const params = await searchParams;
  const editId = typeof params.editar === 'string' ? params.editar : null;
  const creating = params.novo === '1';
  const supabase = await createSessionClient();
  const [{ data, error }, { data: productRows }] = await Promise.all([
    supabase.from('banners').select('*').order('sort_order').order('created_at'),
    supabase.from('products').select('name, slug').is('deleted_at', null).eq('is_active', true).order('name'),
  ]);
  const banners = (data ?? []) as Banner[];
  const products = (productRows ?? []) as { name: string; slug: string }[];
  const editing = editId ? banners.find((b) => b.id === editId) : null;
  const now = new Date();
  const liveCount = banners.filter((b) => statusOf(b, now).tone === 'success').length;

  if (creating || editing) {
    return (
      <div className="space-y-5">
        <PageHeader
          title={editing ? 'Editar banner' : 'Novo banner'}
          description="Envie a imagem, escolha o enquadramento e confira a prévia antes de publicar."
          actions={
            <ButtonLink href="/admin/banners" variant="outline" size="sm">
              Voltar para a lista
            </ButtonLink>
          }
        />
        <BannerEditor
          key={editing?.id ?? 'novo'}
          action={saveBanner.bind(null, editing?.id ?? null)}
          initial={editing ? toForm(editing) : { ...EMPTY_BANNER, placement: toPlacement(params.local) }}
          products={products}
          isNew={!editing}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Gerenciar banners"
        description={`Carrossel do topo, Destaques e feed de fotos da página inicial, na ordem abaixo. ${liveCount} no ar agora.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/admin/banners?novo=1&local=destaque" variant="outline">
              <Star className="size-4" aria-hidden /> Nova imagem dos Destaques
            </ButtonLink>
            <ButtonLink href="/admin/banners?novo=1&local=feed" variant="outline">
              <ImagePlus className="size-4" aria-hidden /> Nova foto do feed
            </ButtonLink>
            <ButtonLink href="/admin/banners?novo=1">
              <ImagePlus className="size-4" aria-hidden /> Novo banner
            </ButtonLink>
          </div>
        }
      />
      <SizeGuide />
      {error ? (
        <p className="rounded-xl bg-warning-50 px-4 py-3 text-sm text-warning-600" role="alert">
          Não foi possível carregar os banners. Se o banco ainda não recebeu a atualização dos banners (migration de 01/12/2026), aplique-a e recarregue.
        </p>
      ) : null}
      {banners.length === 0 && !error ? (
        <EmptyState title="Nenhum banner cadastrado">Clique em “Novo banner” para colocar a primeira promoção no carrossel da página inicial.</EmptyState>
      ) : (
        (['carrossel', 'destaque', 'feed'] as const).map((place) => {
          const list = banners.filter((b) => toPlacement(b.placement) === place);
          return (
            <section key={place} aria-labelledby={`lista-${place}`} className="space-y-3">
              <h2 id={`lista-${place}`} className="flex flex-wrap items-baseline gap-x-2 font-display text-xl font-bold">
                {PLACE_LABEL[place].title}
                <span className="text-sm font-normal text-muted">{PLACE_LABEL[place].hint}</span>
              </h2>
              {list.length ? (
                <BannerList banners={list} now={now} label={`${PLACE_LABEL[place].title}, na ordem do site`} wide={place === 'destaque'} />
              ) : (
                <p className="rounded-2xl border border-dashed border-line bg-white px-4 py-5 text-sm text-muted">{PLACE_LABEL[place].empty}</p>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}

const PLACE_LABEL: Record<BannerPlacement, { title: string; hint: string; empty: string }> = {
  carrossel: {
    title: 'Carrossel do topo',
    hint: 'Imagens grandes no topo da página inicial.',
    empty: 'Nenhum banner no carrossel: o site mostra o banner da marca.',
  },
  destaque: {
    title: 'Destaques',
    hint: 'Uma imagem larga só (a primeira ativa), na seção Destaques.',
    empty: 'Nenhuma imagem: a seção Destaques mostra os produtos marcados como destaque.',
  },
  feed: {
    title: 'Feed de fotos',
    hint: `As ${FEED_LIMIT} primeiras no ar aparecem no lugar do antigo "Destaque da semana".`,
    empty: 'Nenhuma foto no feed: o site mostra fotos da casa (X Frango, pratos e churrasco).',
  },
};

function BannerList({ banners, now, label, wide }: { banners: Banner[]; now: Date; label: string; wide?: boolean }) {
  return (
    <ol className="space-y-3" aria-label={label}>
      {banners.map((b, i) => {
        const status = statusOf(b, now);
        const name = b.title ?? b.image_alt ?? 'Banner sem título';
        return (
          <li key={b.id} className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-3 shadow-[var(--shadow-card)] sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink-900 text-sm font-bold text-white">
                <span className="sr-only">Posição </span>
                {i + 1}
              </span>
              <div className={`relative ${wide ? 'aspect-[1101/353]' : 'aspect-[1920/700]'} w-44 shrink-0 overflow-hidden rounded-xl bg-ink-900 sm:w-56`}>
                {b.image_url ? (
                  // biome-ignore lint/performance/noImgElement: miniatura pequena da lista, com o recorte escolhido
                  <img
                    src={b.image_url}
                    alt=""
                    className="size-full object-cover"
                    style={{ objectPosition: focusToObjectPosition({ x: clampFocus(b.image_focus_x), y: clampFocus(b.image_focus_y) }) }}
                    loading="lazy"
                  />
                ) : (
                  <span className="grid size-full place-items-center px-2 text-center text-xs text-white/70">Sem imagem</span>
                )}
                {b.mobile_image_url ? (
                  <span className="absolute bottom-1 right-1 inline-flex items-center gap-1 rounded-full bg-black/70 px-1.5 py-0.5 text-[0.65rem] font-semibold text-white">
                    <Smartphone className="size-3" aria-hidden /> celular
                  </span>
                ) : null}
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate font-semibold">{name}</p>
                <Badge tone={status.tone}>{status.label}</Badge>
              </div>
              {b.body ? <p className="line-clamp-1 text-sm text-muted">{b.body}</p> : null}
              <p className="text-xs text-muted">
                {b.cta_href ? (
                  <>
                    Leva para <code className="rounded bg-mist px-1">{b.cta_href}</code>
                  </>
                ) : (
                  'Sem link'
                )}
                {b.ends_at ? ` · até ${fmt(b.ends_at)}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <ActionForm
                action={moveBanner.bind(null, b.id, -1)}
                submitLabel={
                  <>
                    <ArrowUp className="size-4" aria-hidden />
                    <span className="sr-only">Subir {name}</span>
                  </>
                }
                size="sm"
                variant="outline"
                inline
              />
              <ActionForm
                action={moveBanner.bind(null, b.id, 1)}
                submitLabel={
                  <>
                    <ArrowDown className="size-4" aria-hidden />
                    <span className="sr-only">Descer {name}</span>
                  </>
                }
                size="sm"
                variant="outline"
                inline
              />
              <ActionForm
                action={setBannerActive.bind(null, b.id, !b.is_active)}
                submitLabel={
                  b.is_active ? (
                    <>
                      <EyeOff className="size-4" aria-hidden /> Desativar
                    </>
                  ) : (
                    <>
                      <Eye className="size-4" aria-hidden /> Ativar
                    </>
                  )
                }
                size="sm"
                variant="outline"
                inline
              />
              <Link
                href={`/admin/banners?editar=${b.id}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-ink-900 px-3 text-sm font-semibold text-white hover:bg-ink-800"
              >
                <Pencil className="size-4" aria-hidden /> Editar
              </Link>
              <ActionForm
                action={deleteBanner.bind(null, b.id)}
                submitLabel="Excluir"
                size="sm"
                variant="ghost"
                confirm="Excluir este banner? A imagem sai do carrossel."
                inline
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
