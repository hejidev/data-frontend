import type { MetadataRoute } from 'next';
import { getSiteSettings } from '@/lib/server-api';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { siteName } = await getSiteSettings();
  return {
    name: `${siteName} — Data, Airtime & Bills`,
    short_name: siteName.slice(0, 12),
    description: 'Buy data and airtime, pay electricity and cable TV from one wallet.',
    start_url: '/user/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#041628',
    theme_color: '#0f766e',
    icons: [
      { src: '/pwa/192', sizes: '192x192', type: 'image/png' },
      { src: '/pwa/512', sizes: '512x512', type: 'image/png' },
      { src: '/pwa/512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}