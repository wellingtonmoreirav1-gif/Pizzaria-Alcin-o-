'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { ActionError, bool, check, int, runAdminAction, str, type ActionResult } from '@/lib/admin/action';
import { PERMISSIONS } from '@/lib/auth/session';
import { normalizeTableLabel, numberedTableLabels, TABLE_LABEL_MAX } from '@/lib/salao/tables';

const roles = [...PERMISSIONS.tables];
type SessionClient = Parameters<Parameters<typeof runAdminAction>[1]>[1];

function labelOf(form: FormData): string {
  const label = normalizeTableLabel(str(form, 'label') ?? '');
  if (!label) throw new ActionError('Informe o número ou o nome da mesa.');
  if (label.length > TABLE_LABEL_MAX) throw new ActionError(`O nome da mesa pode ter no máximo ${TABLE_LABEL_MAX} caracteres.`);
  return label;
}

/** Mesa com conta aberta não pode ser desativada nem arquivada (a comanda ficaria sem mesa). */
async function assertNoOpenTab(db: SessionClient, id: string) {
  const { count } = await db.from('table_tabs').select('id', { count: 'exact', head: true }).eq('table_id', id).in('status', ['open', 'closing']);
  if ((count ?? 0) > 0) throw new ActionError('Esta mesa está com a conta aberta. Feche ou cancele a comanda antes.');
}

export async function saveTable(id: string | null, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAdminAction(roles, async (_ctx, db) => {
    const fields = { label: labelOf(form), sort_order: int(form, 'sortOrder'), is_active: bool(form, 'isActive') };
    if (id) {
      if (!z.uuid().safeParse(id).success) throw new ActionError('Registro inválido.');
      if (!fields.is_active) await assertNoOpenTab(db, id);
      check(await db.from('dining_tables').update(fields).eq('id', id).is('deleted_at', null));
    } else {
      check(await db.from('dining_tables').insert({ ...fields, is_active: true }));
    }
    revalidatePath('/admin/mesas');
    return 'Mesa salva.';
  });
}

/** Cria "Mesa 1" … "Mesa N" de uma vez, pulando as que já existem. */
export async function createNumberedTables(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAdminAction(roles, async (_ctx, db) => {
    const labels = numberedTableLabels(int(form, 'from', 1), int(form, 'to', 0), str(form, 'prefix') ?? 'Mesa');
    if (labels === null) throw new ActionError('Escolha um intervalo válido (até 100 mesas por vez).');
    const { data } = check(await db.from('dining_tables').select('label').is('deleted_at', null));
    const taken = new Set((data ?? []).map((t: { label: string }) => t.label.trim().toLowerCase()));
    const fresh = labels.filter((l) => !taken.has(l.toLowerCase()));
    if (fresh.length === 0) return { ok: true, message: 'Essas mesas já estavam cadastradas.' };
    const base = int(form, 'from', 1);
    check(await db.from('dining_tables').insert(fresh.map((label, i) => ({ label, sort_order: base + i, is_active: true }))));
    revalidatePath('/admin/mesas');
    return `${fresh.length} ${fresh.length === 1 ? 'mesa criada' : 'mesas criadas'}.`;
  });
}

export async function archiveTable(id: string, _prev: ActionResult | null, _form: FormData): Promise<ActionResult> {
  return runAdminAction(roles, async (_ctx, db) => {
    if (!z.uuid().safeParse(id).success) throw new ActionError('Registro inválido.');
    await assertNoOpenTab(db, id);
    check(await db.from('dining_tables').update({ deleted_at: new Date().toISOString(), is_active: false }).eq('id', id));
    revalidatePath('/admin/mesas');
    return 'Mesa removida. O histórico das contas dela continua guardado.';
  });
}

export async function savePrintSettings(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAdminAction(
    [...PERMISSIONS.settings],
    async (_ctx, db) => {
      const paper = int(form, 'paperMm');
      if (paper !== 58 && paper !== 80) throw new ActionError('Escolha a largura do papel: 58 ou 80 mm.');
      check(
        await db
          .from('business_settings')
          .update({ print_paper_mm: paper, auto_print_rounds: bool(form, 'autoPrint') })
          .eq('id', 1),
      );
      revalidatePath('/admin/mesas');
      return 'Impressão salva.';
    },
    ['settings'],
  );
}
