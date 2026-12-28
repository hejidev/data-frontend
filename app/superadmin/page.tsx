'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { lagosToday, naira } from '@/lib/format';
import { useSite } from '@/hooks/useSite';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

const LINKS: [string, string][] = [
  ['/superadmin/reports', 'Reports'], ['/admin/orders', 'Orders'], ['/admin/users', 'Customers'], ['/admin/transfers', 'Bank transfers'],
  ['/admin/plans', 'Plans & prices'], ['/superadmin/provider', 'VTU provider'], ['/superadmin/broadcast', 'Broadcast'], ['/superadmin/audit', 'Audit log'],
];

export default function SuperadminDashboard() {
  const site = useSite();
  const today = lagosToday(0);
  const todayQ = useQuery({ queryKey: ['dash-today'], queryFn: () => api.reports.summary(today, today), refetchInterval: 60_000 });
  const weekQ = useQuery({ queryKey: ['dash-week'], queryFn: () => api.reports.summary(lagosToday(-6), today), refetchInterval: 120_000 });
  const series = useQuery({ queryKey: ['dash-series'], queryFn: () => api.reports.timeseries(lagosToday(-13), today) });
  const vtu = useQuery({ queryKey: ['vtu-status'], queryFn: api.vtu.status, refetchInterval: 30_000 });
  const pending = useQuery({ queryKey: ['pending-users'], queryFn: api.users.pending, refetchInterval: 30_000 });
  const unverified = useQuery({ queryKey: ['unverified-users'], queryFn: api.users.unverified, refetchInterval: 30_000 });
  const transfers = useQuery({ queryKey: ['transfers-summary'], queryFn: api.transfers.summary, refetchInterval: 60_000 });

  const t = todayQ.data;
  const w = weekQ.data;
  const v = vtu.data;

  const alerts: { text: string; href: string; level: 'bad' | 'warn' }[] = [];
  if (site.maintenanceMode) alerts.push({ text: 'Maintenance mode is ON: customers cannot buy or fund', href: '/superadmin/settings', level: 'bad' });
  if (v?.provider === 'vtpass' && v.environment === 'sandbox' && v.isProduction) alerts.push({ text: 'VTpass is in SANDBOX while in production: nothing real is delivered', href: '/superadmin/provider', level: 'bad' });
  if (v?.balance != null && v.balance < v.lowBalanceThreshold) alerts.push({ text: `VTpass balance is low (${naira(v.balance)})`, href: '/superadmin/provider', level: 'bad' });
  if ((v?.needsReview ?? 0) > 0) alerts.push({ text: `${v!.needsReview} order(s) need manual review`, href: '/admin/orders', level: 'warn' });
  if ((v?.plansBelowCost ?? 0) > 0) alerts.push({ text: `${v!.plansBelowCost} plan(s) are priced below cost`, href: '/admin/plans', level: 'bad' });
  if ((transfers.data?.unmatched ?? 0) > 0) alerts.push({ text: `${transfers.data!.unmatched} bank transfer(s) need attention`, href: '/admin/transfers', level: 'warn' });
  if ((pending.data?.users.length ?? 0) > 0) alerts.push({ text: `${pending.data!.users.length} signup(s) awaiting approval`, href: '/superadmin/approvals', level: 'warn' });
  if ((unverified.data?.users.length ?? 0) > 0) alerts.push({ text: `${unverified.data!.users.length} signup(s) waiting for email verification`, href: '/superadmin/approvals', level: 'warn' });

  const kpis: [string, string, string][] = t && w
    ? [
        ['Revenue today', naira(t.revenue), `${t.orders.delivered} delivered orders`],
        ['Profit today', naira(t.profit), `7 days: ${naira(w.profit)}`],
        ['Success rate (7 days)', pct(w.successRate), `${w.orders.failed} failed or reversed`],
        ['Open orders now', String(t.orders.open), 'being processed'],
        ['Wallet liability', naira(t.walletLiabilityNaira), 'owed to customers'],
        ['New customers today', String(t.newUsers), `7 days: ${w.newUsers}`],
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">How {site.siteName} is doing right now.</p>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Needs your attention</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {vtu.isLoading ? <Skeleton className="h-10 rounded-lg" /> : alerts.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-teal-700 dark:text-teal-300"><CheckCircle2 size={16} /> All clear. Nothing needs your attention.</p>
          ) : alerts.map((a) => (
            <Link key={a.text} href={a.href} className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm transition hover:bg-accent ${a.level === 'bad' ? 'border-destructive/40 bg-destructive/5' : 'border-amber-500/40 bg-amber-500/5'}`}>
              <AlertTriangle size={15} className={a.level === 'bad' ? 'text-destructive' : 'text-amber-600'} /> {a.text}
            </Link>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {todayQ.isLoading || weekQ.isLoading
          ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)
          : kpis.map(([label, value, hint]) => (
              <Card key={label}>
                <CardHeader className="pb-1"><CardTitle className="text-sm font-normal text-muted-foreground">{label}</CardTitle></CardHeader>
                <CardContent><div className="text-2xl font-bold">{value}</div><div className="text-xs text-muted-foreground">{hint}</div></CardContent>
              </Card>
            ))}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Revenue and profit, last 14 days</CardTitle></CardHeader>
        <CardContent className="h-64">
          {series.isLoading ? <Skeleton className="h-full rounded-xl" /> : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series.data?.days ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.12} />
                <XAxis dataKey="day" tick={{ fill: 'currentColor', fontSize: 11 }} tickFormatter={(d: string) => d.slice(5)} />
                <YAxis tick={{ fill: 'currentColor', fontSize: 11 }} width={56} tickFormatter={(x: number) => (x >= 1000 ? `${Math.round(x / 1000)}k` : String(x))} />
                <Tooltip formatter={(x) => naira(Number(x))} contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12 }} />
                <Legend />
                <Bar dataKey="revenue" name="Revenue" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="profit" name="Profit" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} className="rounded-2xl border bg-card px-4 py-4 text-center text-sm font-medium transition hover:-translate-y-0.5 hover:border-teal-600 hover:shadow-md">{label}</Link>
        ))}
      </div>
    </div>
  );
}