import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { z } from 'zod';
import { requireStaff, PERMISSIONS } from '@/lib/auth/session';
import { getCatalog } from '@/lib/catalog/queries';
import { getTableTab } from '@/lib/salao/floor';
import { DRINK_CATEGORY } from '@/lib/catalog/groups';
import { StoreProviders } from '@/components/storefront/providers';
import { WaiterTable } from '@/components/salao/waiter-table';

export const metadata = { title: 'Mesa' };

export default async function WaiterTablePage({ params }: PageProps<'/garcom/mesa/[id]'>) {
  const ctx = await requireStaff([...PERMISSIONS.floor]);
  await connection();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [data, { data: catalog }] = await Promise.all([getTableTab(id), getCatalog()]);
  if (!data) notFound();
  // Mesmos auxiliares do site: bebidas oferecidas na janela do produto e sabores da pizza de 2 ou 3 sabores.
  const drinks = catalog.products.filter((p) => p.categorySlug === DRINK_CATEGORY);
  const pizzas = catalog.products.filter((p) => p.kind === 'pizza');
  return (
    // Um pedido em montagem por mesa, guardado no aparelho do garçom.
    <StoreProviders key={id} drinks={drinks} pizzas={pizzas} cartStorageKey={`alcinao:garcom:${id}:pedido`} addedTo="pedido">
      <WaiterTable data={data} catalog={catalog} userId={ctx.user.id} role={ctx.role} />
    </StoreProviders>
  );
}
