import type { Metadata } from 'next';
import { StatusView } from '@/components/marketing/StatusView';
import { getSiteSettings } from '@/lib/server-api';

export async function generateMetadata(): Promise<Metadata> {
  const { siteName } = await getSiteSettings();
  return { title: 'System status', description: `Live service status for ${siteName}.` };
}

export default function StatusPage() {
  return <StatusView />;
}