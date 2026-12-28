'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, MessageCircle, X } from 'lucide-react';
import { waLink } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useSite } from '@/hooks/useSite';

const TONES = {
  info: { cls: 'bg-sky-500/15 text-sky-900 dark:text-sky-200', Icon: Info },
  warning: { cls: 'bg-amber-500/20 text-amber-900 dark:text-amber-200', Icon: AlertTriangle },
  success: { cls: 'bg-teal-600/15 text-teal-900 dark:text-teal-200', Icon: CheckCircle2 },
} as const;

function AnnouncementBar() {
  const { announcementEnabled, announcementText, announcementTone, announcementLink } = useSite();
  const [dismissed, setDismissed] = useState<string | null>(null);

  useEffect(() => {
    try { setDismissed(localStorage.getItem('announcement-dismissed')); } catch { /* storage unavailable */ }
  }, []);

  if (!announcementEnabled || !announcementText || dismissed === announcementText) return null;
  const { cls, Icon } = TONES[announcementTone] ?? TONES.info;

  const text = <span className="font-medium">{announcementText}</span>;
  return (
    <div role="status" className={cn('relative flex items-center justify-center gap-2 px-10 py-2.5 text-center text-sm', cls)}>
      <Icon size={15} className="shrink-0" />
      {announcementLink ? (
        <Link href={announcementLink} className="underline-offset-2 hover:underline">{text}</Link>
      ) : text}
      <button
        aria-label="Dismiss"
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 opacity-60 hover:opacity-100"
        onClick={() => {
          setDismissed(announcementText);
          try { localStorage.setItem('announcement-dismissed', announcementText); } catch { /* ignore */ }
        }}
      >
        <X size={14} />
      </button>
    </div>
  );
}

function WhatsAppButton() {
  const { supportWhatsapp, siteName } = useSite();
  const pathname = usePathname();
  if (!supportWhatsapp || pathname.startsWith('/admin') || pathname.startsWith('/superadmin')) return null;
  return (
    <a
      href={waLink(supportWhatsapp, `Hello ${siteName}, I need help with…`)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-black/20 transition hover:scale-105 print:hidden"
    >
      <MessageCircle size={26} />
    </a>
  );
}

export function SiteChrome({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AnnouncementBar />
      {children}
      <WhatsAppButton />
    </>
  );
}