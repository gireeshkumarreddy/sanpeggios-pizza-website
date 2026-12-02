// Every address of the ordering app: /order, /order/deals, /order/bag, /order/checkout, /order/menu/wings,
// /order/confirmed/1042, /order/track/1042 … The server draws the screen with the latest CMS content (kept 10 seconds).
import { cookies } from 'next/headers';
import { content } from '@/lib/cms/store';
import OrderApp from '@/components/order/OrderApp';

export const revalidate = 10;

export default async function OrderPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params;
  const cms = await content();
  const topH = Math.max(0, Math.min(2000, parseInt((await cookies()).get('sp_top')?.value || '0', 10) || 0));   // room for this visitor's personal block (see Menu)
  return <OrderApp cms={cms} path={'/order' + (slug && slug.length ? '/' + slug.map(encodeURIComponent).join('/') : '')} topH={topH} />;
}
