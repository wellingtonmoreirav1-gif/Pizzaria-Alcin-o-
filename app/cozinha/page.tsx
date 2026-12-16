import { connection } from 'next/server';
import { requireStaff, PERMISSIONS } from '@/lib/auth/session';
import { getKitchenQueue } from '@/lib/salao/floor';
import { KitchenBoard } from '@/components/salao/kitchen-board';

export const metadata = { title: 'Cozinha' };

export default async function KitchenPage() {
  await requireStaff([...PERMISSIONS.kitchen]);
  await connection();
  const orders = await getKitchenQueue();
  return <KitchenBoard orders={orders} fetchedAt={new Date().toISOString()} />;
}
