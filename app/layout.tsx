import type { Metadata, Viewport } from 'next';
import { Manrope, Sora } from 'next/font/google';
import './globals.css';
import { Toaster } from 'sonner';
import { ReferralCapture } from '@/components/ReferralCapture';
import { SiteChrome } from '@/components/SiteChrome';
import { getSiteSettings } from '@/lib/server-api';
import { Providers } from './providers';
import SiteShell from './components/SiteShell';
import { MaintenanceBanner } from '@/components/MaintenanceBanner';

const sora = Sora({ subsets: ['latin'], variable: '--font-display' });
const manrope = Manrope({ subsets: ['latin'], variable: '--font-body' });

const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export async function generateMetadata(): Promise<Metadata> {
  const { siteName } = await getSiteSettings();
  return {
    metadataBase: new URL(siteUrl),
    applicationName: siteName,
    title: { default: `${siteName} — Buy Data, Airtime & Pay Bills in Nigeria`, template: `%s | ${siteName}` },
    description: `Buy cheap MTN, Airtel, Glo and 9mobile data and airtime, pay electricity and cable TV, all from one secure ${siteName} wallet.`,
    appleWebApp: { capable: true, title: siteName, statusBarStyle: 'black-translucent' },
    openGraph: {
      type: 'website',
      siteName,
      title: `${siteName} — Buy Data, Airtime & Pay Bills in Nigeria`,
      description: 'One wallet for data, airtime, electricity and cable TV. No USSD.',
    },
    twitter: { card: 'summary_large_image' },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#041628' },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const site = await getSiteSettings();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: site.siteName,
        legalName: site.legalName || undefined,
        url: siteUrl,
        email: site.supportEmail || undefined,
        telephone: site.supportPhone || undefined,
        areaServed: 'NG',
      },
      { '@type': 'WebSite', name: site.siteName, url: siteUrl },
    ],
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${sora.variable} ${manrope.variable} min-h-screen bg-background font-(family-name:--font-body) text-foreground antialiased`}
      >
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
        <Providers initialSite={site}>
          <SiteChrome>
            <MaintenanceBanner />
            <SiteShell>{children}</SiteShell>
          </SiteChrome>
          <Toaster richColors position="top-right" />
          <ReferralCapture />
        </Providers>
      </body>
    </html>
  );
}