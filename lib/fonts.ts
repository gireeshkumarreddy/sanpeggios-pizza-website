// The two brand faces, served from this site (no request to Google at page load, no font swap jump).
import { Bebas_Neue, Inter } from 'next/font/google';

export const bebas = Bebas_Neue({ weight: '400', subsets: ['latin'], display: 'swap', variable: '--font-bebas' });
export const inter = Inter({ weight: ['400', '500', '600', '700'], subsets: ['latin'], display: 'swap', variable: '--font-inter' });
export const fontVars = `${bebas.variable} ${inter.variable}`;
