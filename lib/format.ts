export const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;

export function formatDate(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC', // avoids server/client hydration mismatches
  });
}

export function timeAgo(iso: string) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d < 7 ? `${d}d ago` : formatDate(iso);
}

/** YYYY-MM-DD for "today" in Nigeria. */
export function lagosToday(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(d);
}

/** WhatsApp click-to-chat link. Accepts 0803…, +234803… or 234803…. */
export function waLink(number: string, text?: string) {
  let d = number.replace(/\D/g, '');
  if (d.startsWith('0')) d = `234${d.slice(1)}`;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

/** YYYY-MM-DD of an ISO timestamp in Nigerian time. */
export function lagosDayOf(iso: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date(iso));
}