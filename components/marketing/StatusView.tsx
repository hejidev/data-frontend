'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Wrench, XCircle } from 'lucide-react';
import { contentApi, ServiceStatus } from '@/lib/content-api';
import { timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';

const META = {
  operational: { label: 'Operational', Icon: CheckCircle2, cls: 'text-teal-600', bar: 'bg-teal-500' },
  degraded: { label: 'Degraded', Icon: AlertTriangle, cls: 'text-amber-600', bar: 'bg-amber-500' },
  outage: { label: 'Outage', Icon: XCircle, cls: 'text-red-600', bar: 'bg-red-500' },
  maintenance: { label: 'Maintenance', Icon: Wrench, cls: 'text-amber-600', bar: 'bg-amber-500' },
} as const;

function Row({ s }: { s: ServiceStatus }) {
  const m = META[s.status];
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border bg-card px-5 py-4">
      <div>
        <div className="font-medium">{s.label}</div>
        <div className="text-xs text-muted-foreground">
          {s.rate == null ? 'No recent orders' : `${(s.rate * 100).toFixed(1)}% success · last 24 hours`}
        </div>
      </div>
      <span className={cn('flex items-center gap-1.5 text-sm font-medium', m.cls)}>
        <m.Icon size={16} /> {m.label}
      </span>
    </div>
  );
}

export function StatusView() {
  const q = useQuery({ queryKey: ['public-status'], queryFn: contentApi.site.status, refetchInterval: 60_000 });
  const d = q.data;

  const all = [...(d?.services ?? []), ...(d?.networks ?? [])];
  const worst = d?.maintenance
    ? 'maintenance'
    : all.some((s) => s.status === 'outage') ? 'outage'
    : all.some((s) => s.status === 'degraded') ? 'degraded'
    : 'operational';
  const headline = {
    operational: 'All systems operational',
    degraded: 'Some services are slower than usual',
    outage: 'We are experiencing an outage',
    maintenance: 'Scheduled maintenance in progress',
  }[worst];

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <span className="text-xs font-semibold uppercase tracking-widest text-teal-700 dark:text-teal-300">Status</span>
      <h1 className="mt-3 font-(family-name:--font-display) text-4xl font-bold tracking-tight">System status</h1>

      {q.isLoading ? (
        <Skeleton className="mt-8 h-24 rounded-3xl" />
      ) : q.isError || !d ? (
        <p className="mt-8 rounded-2xl border p-6 text-sm text-muted-foreground">We couldn&apos;t load the status right now. Please refresh.</p>
      ) : (
        <>
          <div className={cn('mt-8 flex items-center gap-4 rounded-3xl border p-6', worst === 'operational' ? 'border-teal-500/40 bg-teal-600/10' : 'border-amber-500/40 bg-amber-500/10')}>
            {(() => { const M = META[worst]; return <M.Icon size={32} className={M.cls} />; })()}
            <div>
              <div className="text-xl font-semibold">{headline}</div>
              <div className="text-xs text-muted-foreground">Updated {timeAgo(d.updatedAt)}</div>
            </div>
          </div>

          <h2 className="mt-10 text-lg font-semibold">Services</h2>
          <div className="mt-3 space-y-2">{d.services.map((s) => <Row key={s.id} s={s} />)}</div>

          <h2 className="mt-10 text-lg font-semibold">Networks</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">{d.networks.map((s) => <Row key={s.id} s={s} />)}</div>

          <p className="mt-8 text-xs text-muted-foreground">
            Based on the success rate of real orders in the last 24 hours. Services with very few orders show as operational.
          </p>
        </>
      )}
    </div>
  );
}