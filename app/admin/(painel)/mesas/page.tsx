import { connection } from 'next/server';
import { requireStaff, PERMISSIONS, can } from '@/lib/auth/session';
import { createSessionClient } from '@/lib/supabase/server';
import { Card, CheckboxField, PageHeader, SelectField, TextField } from '@/components/admin/fields';
import { ActionForm } from '@/components/admin/action-form';
import { Badge, EmptyState } from '@/components/ui/feedback';
import { TABLE_LABEL_MAX } from '@/lib/salao/tables';
import { archiveTable, createNumberedTables, savePrintSettings, saveTable } from './actions';

export const metadata = { title: 'Mesas e impressão' };

type DiningTable = { id: string; label: string; sort_order: number; is_active: boolean };
type OpenTab = { table_id: string; status: 'open' | 'closing' };

function TableFields({ t }: { t: DiningTable | null }) {
  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]">
      <TextField
        label="Número ou nome"
        name="label"
        required
        maxLength={TABLE_LABEL_MAX}
        defaultValue={t?.label}
        placeholder="Ex.: Mesa 1, Varanda 2"
        hint="É o que aparece para o garçom, na cozinha e na comanda impressa."
      />
      <TextField label="Ordem" name="sortOrder" type="number" defaultValue={t?.sort_order ?? 0} hint="Menor aparece antes." />
      {t ? <CheckboxField label="Ativa (aparece para os garçons)" name="isActive" defaultChecked={t.is_active} className="sm:col-span-2" /> : null}
    </div>
  );
}

export default async function TablesPage() {
  const ctx = await requireStaff([...PERMISSIONS.tables]);
  await connection();
  const supabase = await createSessionClient();
  const [tables, tabs, settings] = await Promise.all([
    supabase.from('dining_tables').select('id, label, sort_order, is_active').is('deleted_at', null).order('sort_order').order('label'),
    supabase.from('table_tabs').select('table_id, status').in('status', ['open', 'closing']),
    supabase.from('business_settings').select('print_paper_mm, auto_print_rounds').eq('id', 1).maybeSingle(),
  ]);
  const list = (tables.data ?? []) as DiningTable[];
  const busy = new Map(((tabs.data ?? []) as OpenTab[]).map((t) => [t.table_id, t.status]));
  const print = settings.data as { print_paper_mm: number; auto_print_rounds: boolean } | null;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Mesas e impressão"
        description="Mesas que os garçons escolhem no celular e que aparecem no painel do salão. Use os números ou nomes reais das mesas."
      />
      {tables.error ? (
        <p className="rounded-xl bg-warning-50 px-4 py-3 text-sm text-warning-600" role="alert">
          Não foi possível carregar as mesas. Se o banco ainda não recebeu a atualização do salão (migration de 16/12/2026), aplique-a e recarregue.
        </p>
      ) : null}

      {list.length === 0 && !tables.error ? (
        <EmptyState title="Nenhuma mesa cadastrada">Crie as mesas numeradas de uma vez abaixo ou cadastre uma por uma.</EmptyState>
      ) : (
        <ol className="grid gap-3 lg:grid-cols-2" aria-label="Mesas cadastradas">
          {list.map((t) => {
            const state = busy.get(t.id);
            return (
              <li key={t.id}>
                <Card
                  title={t.label}
                  actions={
                    state === 'closing' ? (
                      <Badge tone="warning">Conta pedida</Badge>
                    ) : state ? (
                      <Badge tone="brand">Ocupada</Badge>
                    ) : t.is_active ? (
                      <Badge tone="success">Livre</Badge>
                    ) : (
                      <Badge>Desativada</Badge>
                    )
                  }
                >
                  <ActionForm action={saveTable.bind(null, t.id)} size="sm">
                    <TableFields t={t} />
                  </ActionForm>
                  {state ? null : (
                    <div className="mt-2">
                      <ActionForm
                        action={archiveTable.bind(null, t.id)}
                        submitLabel="Remover mesa"
                        size="sm"
                        variant="ghost"
                        confirm={`Remover ${t.label}? O histórico das contas dela continua guardado.`}
                      />
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ol>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Criar várias mesas" description="Cria “Mesa 1”, “Mesa 2”… de uma vez. As que já existem são puladas.">
          <ActionForm action={createNumberedTables} submitLabel="Criar mesas" resetOnSuccess>
            <div className="grid gap-3 sm:grid-cols-3">
              <TextField label="Nome" name="prefix" defaultValue="Mesa" maxLength={14} />
              <TextField label="Da mesa" name="from" type="number" min={1} max={999} defaultValue={1} required />
              <TextField label="Até a mesa" name="to" type="number" min={1} max={999} required placeholder="Ex.: 12" />
            </div>
          </ActionForm>
        </Card>
        <Card title="Nova mesa">
          <ActionForm action={saveTable.bind(null, null)} submitLabel="Cadastrar mesa" resetOnSuccess>
            <TableFields t={null} />
          </ActionForm>
        </Card>
      </div>

      {can(ctx.role, 'settings') ? (
        <Card
          title="Impressão dos pedidos dos garçons"
          description="A impressora térmica fica ligada no computador do caixa. Cada pedido enviado pelos garçons sai impresso lá, sozinho, enquanto o painel do salão estiver aberto."
        >
          <ActionForm action={savePrintSettings} submitLabel="Salvar impressão">
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Largura do papel"
                name="paperMm"
                defaultValue={String(print?.print_paper_mm ?? 80)}
                hint="Meça o rolo: o largo tem 8 cm (80 mm) e o estreito, 5,8 cm (58 mm)."
              >
                <option value="80">80 mm (rolo largo)</option>
                <option value="58">58 mm (rolo estreito)</option>
              </SelectField>
              <CheckboxField label="Imprimir sozinho cada pedido dos garçons" name="autoPrint" defaultChecked={print?.auto_print_rounds ?? true} />
            </div>
          </ActionForm>
        </Card>
      ) : null}
    </div>
  );
}
