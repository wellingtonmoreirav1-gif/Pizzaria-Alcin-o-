import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { can, getSessionUser, getStaffContext, type PERMISSIONS, ROLE_LABEL } from '@/lib/auth/session';
import { createSessionClient } from '@/lib/supabase/server';
import { AdminNav, type NavItem } from '@/components/admin/admin-nav';
import { Skeleton } from '@/components/ui/feedback';

/** Painel é 100% dinâmico (depende da sessão): navegações podem aguardar o servidor. */
export const instant = false;

const ITEMS: (NavItem & { area: keyof typeof PERMISSIONS })[] = [
  { href: '/admin', label: 'Início', icon: 'dashboard', section: 'Pedidos', area: 'orders' },
  { href: '/admin/pedidos', label: 'Pedidos', icon: 'orders', section: 'Pedidos', area: 'orders' },
  { href: '/admin/salao', label: 'Salão', icon: 'tables', section: 'Pedidos', area: 'salon' },
  { href: '/garcom', label: 'Atender mesas', icon: 'tables', section: 'Pedidos', area: 'floor' },
  { href: '/cozinha', label: 'Cozinha', icon: 'kitchen', section: 'Pedidos', area: 'kitchen' },
  { href: '/admin/operacao', label: 'Operação do dia', icon: 'operation', section: 'Pedidos', area: 'operation' },
  { href: '/admin/cardapio', label: 'Cardápio', icon: 'catalog', section: 'Cardápio', area: 'catalog' },
  { href: '/admin/categorias', label: 'Categorias', icon: 'categories', section: 'Cardápio', area: 'catalog' },
  { href: '/admin/fotos', label: 'Fotos e logo', icon: 'photos', section: 'Cardápio', area: 'catalog' },
  { href: '/admin/opcoes', label: 'Bordas e molhos', icon: 'options', section: 'Cardápio', area: 'catalog' },
  { href: '/admin/precos', label: 'Conferência de preços', icon: 'prices', section: 'Cardápio', area: 'catalog' },
  { href: '/admin/promocoes', label: 'Promoções', icon: 'promotions', section: 'Cardápio', area: 'catalog' },
  { href: '/admin/banners', label: 'Gerenciar banners', icon: 'banners', section: 'Loja', area: 'banners' },
  { href: '/admin/mesas', label: 'Mesas e impressão', icon: 'tables', section: 'Loja', area: 'tables' },
  { href: '/admin/horarios', label: 'Horários', icon: 'hours', section: 'Loja', area: 'hours' },
  { href: '/admin/entrega', label: 'Entrega e pagamento', icon: 'delivery', section: 'Loja', area: 'delivery' },
  { href: '/admin/configuracoes', label: 'Configurações', icon: 'settings', section: 'Loja', area: 'settings' },
  { href: '/admin/relatorios', label: 'Relatórios', icon: 'reports', section: 'Gestão', area: 'reports' },
  { href: '/admin/clientes', label: 'Clientes', icon: 'customers', section: 'Gestão', area: 'customers' },
  { href: '/admin/avaliacoes', label: 'Avaliações', icon: 'reviews', section: 'Gestão', area: 'reviews' },
  { href: '/admin/equipe', label: 'Equipe', icon: 'team', section: 'Gestão', area: 'team' },
  { href: '/admin/auditoria', label: 'Auditoria', icon: 'audit', section: 'Gestão', area: 'audit' },
];

async function signOut() {
  'use server';
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect('/admin/login');
}

export default function PanelLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Suspense fallback={<div className="hidden h-screen w-72 bg-ink-950 lg:block" />}>
        <Shell />
      </Suspense>
      <main id="conteudo" className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-10">
        <Suspense fallback={<Skeleton className="h-96" />}>{children}</Suspense>
      </main>
    </div>
  );
}

async function Shell() {
  const user = await getSessionUser();
  if (!user) redirect('/admin/login');
  const ctx = await getStaffContext();
  if (!ctx) redirect('/admin/sem-permissao');
  // Garçom e cozinha não usam o painel: vão direto para a tela deles.
  if (ctx.role === 'waiter') redirect('/garcom');
  if (ctx.role === 'kitchen') redirect('/cozinha');
  const items = ITEMS.filter((i) => can(ctx.role, i.area)).map(({ area: _area, ...rest }) => rest);
  return <AdminNav items={items} userLabel={ctx.user.email ?? ''} roleLabel={ROLE_LABEL[ctx.role]} signOut={signOut} />;
}
