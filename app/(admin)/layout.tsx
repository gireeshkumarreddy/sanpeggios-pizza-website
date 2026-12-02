// The admin page's own page shell (/admin): its fonts and its stylesheet, nothing from the website or the ordering app.
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { fontVars } from '@/lib/fonts';
import '@/styles/admin/admin.css';

export const metadata: Metadata = {
  title: 'Sanpeggio’s admin',
  robots: { index: false, follow: false },
  icons: { icon: [{ url: '/assets/img/favicon.png', type: 'image/png' }], apple: '/assets/img/apple-touch-icon.png' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#FFF8EA' };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVars}>
      <body>
        {children}
        <noscript>This page needs JavaScript.</noscript>
      </body>
    </html>
  );
}
