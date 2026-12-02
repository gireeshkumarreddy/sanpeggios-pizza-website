// The home address opens the menu of the ordering app (as it does today).
import { cookies } from 'next/headers';
import { content } from '@/lib/cms/store';
import OrderApp from '@/components/order/OrderApp';

export const revalidate = 10;

export default async function Home() {
  const cms = await content();
  const topH = Math.max(0, Math.min(2000, parseInt((await cookies()).get('sp_top')?.value || '0', 10) || 0));   // room for this visitor's personal block (see Menu)
  return <OrderApp cms={cms} path="/order" topH={topH} />;
}
