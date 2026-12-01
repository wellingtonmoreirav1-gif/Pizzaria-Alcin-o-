import { GroupMenuPage, groupMetadata } from '@/components/storefront/group-menu-page';

export const metadata = groupMetadata('bebidas');

export default function Page() {
  return <GroupMenuPage groupKey="bebidas" />;
}
