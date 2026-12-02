'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { ActionError, bool, check, localDateTime, runAdminAction, str, type ActionResult } from '@/lib/admin/action';
import { PERMISSIONS } from '@/lib/auth/session';
import { isAllowedImageUrl } from '@/lib/uploads';
import { BANNER_LIMITS, clampFocus, isValidBannerHref, moveInOrder, toPlacement } from '@/lib/banners';

const roles = [...PERMISSIONS.banners];
const uuid = (id: string) => {
  if (!z.uuid().safeParse(id).success) throw new ActionError('Registro inválido.');
  return id;
};

function limited(form: FormData, key: keyof typeof BANNER_LIMITS, label: string) {
  const value = str(form, key);
  if (value && value.length > BANNER_LIMITS[key]) throw new ActionError(`${label}: no máximo ${BANNER_LIMITS[key]} caracteres.`);
  return value;
}

export async function saveBanner(id: string | null, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAdminAction(
    roles,
    async (_ctx, db) => {
      const title = limited(form, 'title', 'Título');
      const body = limited(form, 'body', 'Descrição');
      const ctaLabel = limited(form, 'ctaLabel', 'Texto do botão');
      const imageAlt = limited(form, 'imageAlt', 'Texto alternativo');
      const href = str(form, 'ctaHref');
      if (!isValidBannerHref(href)) throw new ActionError('Link deve começar com / (página do site) ou https://');
      if (ctaLabel && !href) throw new ActionError('Informe o link de destino para o botão.');
      const imageUrl = str(form, 'imageUrl');
      const mobileImageUrl = str(form, 'mobileImageUrl');
      const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (!isAllowedImageUrl(imageUrl, base) || !isAllowedImageUrl(mobileImageUrl, base)) throw new ActionError('Imagem não permitida.');
      if (!imageUrl && !title) throw new ActionError('Envie a imagem do banner (ou escreva um título).');
      if (mobileImageUrl && !imageUrl) throw new ActionError('Envie também a imagem para computador.');
      const startsAt = localDateTime(form, 'startsAt');
      const endsAt = localDateTime(form, 'endsAt');
      if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) throw new ActionError('A data final deve ser depois da inicial.');
      const placement = toPlacement(str(form, 'placement'));
      const fields = {
        placement,
        title,
        body,
        image_url: imageUrl,
        mobile_image_url: mobileImageUrl,
        image_alt: imageAlt,
        image_focus_x: clampFocus(str(form, 'focusX')),
        image_focus_y: clampFocus(str(form, 'focusY')),
        mobile_focus_x: clampFocus(str(form, 'mobileFocusX')),
        mobile_focus_y: clampFocus(str(form, 'mobileFocusY')),
        cta_label: ctaLabel,
        cta_href: href,
        starts_at: startsAt,
        ends_at: endsAt,
        is_active: bool(form, 'isActive'),
      };
      if (id) {
        check(await db.from('banners').update(fields).eq('id', uuid(id)));
      } else {
        // Banner novo entra no fim do carrossel (ou do feed).
        const { data: last } = check(
          await db.from('banners').select('sort_order').eq('placement', placement).order('sort_order', { ascending: false }).limit(1),
        );
        check(await db.from('banners').insert({ ...fields, sort_order: (last?.[0]?.sort_order ?? -1) + 1 }));
      }
      revalidatePath('/admin/banners');
      return id ? 'Banner atualizado.' : 'Banner publicado.';
    },
    ['banners'],
  );
}

export async function deleteBanner(id: string, _prev: ActionResult | null, _form: FormData): Promise<ActionResult> {
  return runAdminAction(
    roles,
    async (_ctx, db) => {
      check(await db.from('banners').delete().eq('id', uuid(id)));
      revalidatePath('/admin/banners');
      return 'Banner excluído.';
    },
    ['banners'],
  );
}

export async function setBannerActive(id: string, active: boolean, _prev: ActionResult | null, _form: FormData): Promise<ActionResult> {
  return runAdminAction(
    roles,
    async (_ctx, db) => {
      check(await db.from('banners').update({ is_active: active }).eq('id', uuid(id)));
      revalidatePath('/admin/banners');
      return active ? 'Banner ativado: aparece no carrossel.' : 'Banner desativado: saiu do carrossel.';
    },
    ['banners'],
  );
}

/** Sobe (-1) ou desce (+1) o banner uma posição dentro do mesmo local (carrossel ou feed). Regrava a ordem (0, 1, 2…) sem empates. */
export async function moveBanner(id: string, direction: -1 | 1, _prev: ActionResult | null, _form: FormData): Promise<ActionResult> {
  return runAdminAction(
    roles,
    async (_ctx, db) => {
      const { data: all } = check(await db.from('banners').select('id, sort_order, placement').order('sort_order').order('created_at'));
      const place = (all ?? []).find((b) => b.id === id)?.placement;
      const data = (all ?? []).filter((b) => b.placement === place);
      const current = data.map((b) => b.id as string);
      const next = moveInOrder(current, uuid(id), direction);
      const byId = new Map(data.map((b) => [b.id as string, b.sort_order as number]));
      for (const [position, bannerId] of next.entries()) {
        if (byId.get(bannerId) !== position) check(await db.from('banners').update({ sort_order: position }).eq('id', bannerId));
      }
      revalidatePath('/admin/banners');
      return 'Ordem atualizada.';
    },
    ['banners'],
  );
}
