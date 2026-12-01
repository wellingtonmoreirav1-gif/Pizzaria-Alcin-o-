import { GroupMenuPage, groupMetadata } from '@/components/storefront/group-menu-page';

export const metadata = groupMetadata('calzones');

export default function Page() {
  return <GroupMenuPage groupKey="calzones" />;
}
