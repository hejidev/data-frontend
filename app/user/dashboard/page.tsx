'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarClock, CheckCircle2, Circle, Gift, KeyRound, Layers, PhoneCall, Plus, Smartphone, Tv, Zap } from 'lucide-react';
import { api } from '@/lib/api';
import { lagosDayOf, lagosToday, naira, timeAgo } from '@/lib/format';
import { ORDER_STATUS, toneClass } from '@/lib/order-status';
import { cn } from '@/lib/utils';
import { useMe } from '@/hooks/useAuth';
import { useSite } from '@/hooks/useSite';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const ACTIONS = [
  { href: '/user/buy-data', label: 'Data', icon: Smartphone },
  { href: '/user/buy-airtime', label: 'Airtime', icon: PhoneCall },
  { href: '/user/electricity', label: 'Electricity', icon: Zap },
  { href: '/user/cable-tv', label: 'Cable TV', icon: Tv },
  { href: '/user/wallet', label: 'Fund wallet', icon: Plus },
  { href: '/user/tokens', label: 'My tokens', icon: KeyRound },
  { href: '/user/bulk', label: 'Bulk buy', icon: Layers },
{ href: '/user/scheduled', label: 'Scheduled', icon: CalendarClock },
];

function greeting() {
  const h = Number(new Date().toLocaleString('en-GB', { timeZone: 'Africa/Lagos', hour: 'numeric', hour12: false }));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function UserDashboardPage() {
  const { data: me } = useMe();
  const site = useSite();
  const wallet = useQuery({ queryKey: ['wallet'], queryFn: api.wallet.balance });
  const orders = useQuery({
    queryKey: ['orders-mine'],
    queryFn: api.orders.mine,
    refetchInterval: (q) => (q.state.data?.orders.some((o) => o.status === 'processing' || o.status === 'pending') ? 5000 : false),
  });

  const stats = useMemo(() => {
    const list = orders.data?.orders ?? [];
    const delivered = list.filter((o) => o.status === 'success');
    const month = lagosToday(0).slice(0, 7);
    const inMonth = delivered.filter((o) => lagosDayOf(o.createdAt).startsWith(month));
    const days = Array.from({ length: 14 }, (_, i) => lagosToday(i - 13));
    const byDay: Record<string, number> = Object.fromEntries(days.map((d) => [d, 0]));
    delivered.forEach((o) => {
      const d = lagosDayOf(o.createdAt);
      if (d in byDay) byDay[d] += o.amount;
    });
    return {
      monthSpend: inMonth.reduce((n, o) => n + o.amount, 0),
      monthOrders: inMonth.length,
      open: list.filter((o) => o.status === 'processing' || o.status === 'pending').length,
      chart: days.map((d) => ({ day: d.slice(5), spend: byDay[d] })),
      hasOrders: list.length > 0,
    };
  }, [orders.data]);

  const setup = [
    { done: !!me?.isEmailVerified, label: 'Verify your email', href: '/user/profile' },
    { done: !!me?.hasPin, label: 'Create a transaction PIN', href: '/user/security' },
    { done: (wallet.data?.balance ?? 0) > 0 || stats.hasOrders, label: 'Fund your wallet', href: '/user/wallet' },
    { done: !!me?.twoFactorEnabled, label: 'Turn on two-factor login', href: '/user/security' },
  ];
  const remaining = setup.filter((s) => !s.done);
  const first = me?.full_name?.split(' ')[0];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">{greeting()}{first ? `, ${first}` : ''} 👋</h1>
        <p className="text-muted-foreground">What would you like to do today?</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card className="overflow-hidden border-0 bg-gradient-to-br from-teal-700 via-teal-600 to-sky-600 text-white">
          <CardContent className="p-6 sm:p-8">
            <div className="text-sm text-teal-50/80">Wallet balance</div>
            <div className="mt-1 font-(family-name:--font-display) text-4xl font-bold">
              {wallet.isLoading ? <Skeleton className="h-10 w-40 bg-white/20" /> : naira(wallet.data?.balance ?? 0)}
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button asChild className="rounded-full bg-white text-teal-800 hover:bg-teal-50"><Link href="/user/wallet"><Plus size={16} /> Fund wallet</Link></Button>
              <Button asChild variant="outline" className="rounded-full border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"><Link href="/user/orders">Order history</Link></Button>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-4">
          <Card><CardHeader className="pb-1"><CardTitle className="text-sm font-normal text-muted-foreground">Spent this month</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{orders.isLoading ? '…' : naira(stats.monthSpend)}</div><div className="text-xs text-muted-foreground">{stats.monthOrders} delivered orders</div></CardContent></Card>
          <Card><CardHeader className="pb-1"><CardTitle className="text-sm font-normal text-muted-foreground">In progress</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{orders.isLoading ? '…' : stats.open}</div><div className="text-xs text-muted-foreground">orders being confirmed</div></CardContent></Card>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {ACTIONS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="group flex flex-col items-center gap-2 rounded-2xl border bg-card px-2 py-4 text-center transition hover:-translate-y-0.5 hover:border-teal-600 hover:shadow-md">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-600/10 text-teal-600 transition group-hover:bg-teal-600 group-hover:text-white"><Icon size={20} /></span>
            <span className="text-xs font-medium">{label}</span>
          </Link>
        ))}
      </div>

      {remaining.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Finish setting up ({setup.length - remaining.length}/{setup.length})</CardTitle></CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {setup.map((s) => (
              <Link key={s.label} href={s.href} className={cn('flex items-center gap-3 rounded-xl border px-4 py-3 text-sm transition hover:bg-accent', s.done && 'opacity-60')}>
                {s.done ? <CheckCircle2 size={18} className="text-teal-600" /> : <Circle size={18} className="text-muted-foreground" />}
                <span className={s.done ? 'line-through' : 'font-medium'}>{s.label}</span>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Spending, last 14 days</CardTitle></CardHeader>
          <CardContent className="h-56">
            {orders.isLoading ? <Skeleton className="h-full rounded-xl" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.12} />
                  <XAxis dataKey="day" tick={{ fill: 'currentColor', fontSize: 10 }} interval={1} />
                  <YAxis tick={{ fill: 'currentColor', fontSize: 10 }} width={44} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                  <Tooltip formatter={(v) => naira(Number(v))} contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12 }} />
                  <Bar dataKey="spend" name="Spent" fill="#0d9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Recent orders</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {orders.isLoading && <Skeleton className="h-40 rounded-xl" />}
            {(orders.data?.orders ?? []).slice(0, 5).map((o) => {
              const meta = ORDER_STATUS[o.status] ?? { label: o.status, tone: 'wait' as const };
              const title = o.bill ? `${o.bill.serviceName} · ${o.bill.billersCode}` : `${o.provider} ${o.type === 'data' ? o.dataSize ?? 'data' : 'airtime'} · ${o.phoneNumber}`;
              return (
                <Link key={o._id} href={`/user/orders/${o._id}`} className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-sm transition hover:bg-accent">
                  <div className="min-w-0"><div className="truncate font-medium">{title}</div><div className="text-xs text-muted-foreground">{timeAgo(o.createdAt)}</div></div>
                  <div className="shrink-0 text-right"><div className="font-semibold">{naira(o.amount)}</div><span className={cn('rounded-full px-2 py-0.5 text-[10px] font-medium', toneClass[meta.tone])}>{meta.label}</span></div>
                </Link>
              );
            })}
            {!orders.isLoading && !stats.hasOrders && <p className="py-8 text-center text-sm text-muted-foreground">No orders yet. Your purchases will show up here.</p>}
          </CardContent>
        </Card>
      </div>

      {site.referralEnabled && (
        <Link href="/user/referrals" className="flex items-center gap-4 rounded-3xl border bg-gradient-to-r from-teal-600/10 to-sky-500/10 p-5 transition hover:shadow-md">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white"><Gift size={22} /></span>
          <div><div className="font-semibold">Earn {naira(site.referralRewardNaira)} for every friend you invite</div><div className="text-sm text-muted-foreground">Share your link and get paid when they make their first purchase.</div></div>
        </Link>
      )}
    </div>
  );
}