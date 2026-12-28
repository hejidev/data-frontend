'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import Link from 'next/link';
import { ApiError, ResellerRow, api } from '@/lib/api';
import { naira, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

const FILTERS = ['', 'pending', 'active', 'suspended', 'rejected'] as const;

function Row({ r, onSave, busy }: { r: ResellerRow; onSave: (d: { status?: 'active' | 'suspended' | 'rejected'; discountPercent?: number; dailyLimitNaira?: number }) => void; busy: boolean }) {
  const [discount, setDiscount] = useState(String(r.discountPercent));
  const [limit, setLimit] = useState(String(r.dailyLimitNaira));
  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="font-semibold">{r.businessName}</div>
            <div className="text-sm text-muted-foreground"><Link href={`/admin/users/${r.userId}`} className="hover:underline">{r.email}</Link> · applied {timeAgo(r.createdAt)} · {r.keys} active key(s)</div>
          </div>
          <Badge variant={r.status === 'active' ? 'secondary' : r.status === 'pending' ? 'outline' : 'destructive'} className={cn(r.status === 'active' && 'bg-teal-600/15 text-teal-700 dark:text-teal-300')}>{r.status}</Badge>
        </div>
        <p className="rounded-xl bg-muted/40 p-3 text-sm">{r.useCase}</p>
        <div className="grid gap-3 sm:grid-cols-[120px_180px_1fr] sm:items-end">
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Discount %</label><Input type="number" min={0} max={30} step="0.5" value={discount} onChange={(e) => setDiscount(e.target.value)} /></div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Daily limit (₦)</label><Input type="number" min={0} value={limit} onChange={(e) => setLimit(e.target.value)} /></div>
          <div className="flex flex-wrap gap-2">
            {r.status !== 'active' && <Button size="sm" className="bg-teal-600 text-white hover:bg-teal-700" disabled={busy} onClick={() => onSave({ status: 'active', discountPercent: Number(discount), dailyLimitNaira: Number(limit) })}>{r.status === 'pending' ? 'Approve' : 'Reactivate'}</Button>}
            {r.status === 'active' && <Button size="sm" variant="outline" disabled={busy} onClick={() => onSave({ discountPercent: Number(discount), dailyLimitNaira: Number(limit) })}>Save terms</Button>}
            {r.status === 'active' && <Button size="sm" variant="outline" className="text-destructive" disabled={busy} onClick={() => confirm('Suspend this reseller? Their keys stop working immediately.') && onSave({ status: 'suspended' })}>Suspend</Button>}
            {r.status === 'pending' && <Button size="sm" variant="ghost" disabled={busy} onClick={() => confirm('Reject this application?') && onSave({ status: 'rejected' })}>Reject</Button>}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">The discount never takes a price below your cost. Current limit: {naira(r.dailyLimitNaira)} a day.</p>
      </CardContent>
    </Card>
  );
}

export default function ResellersPage() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<(typeof FILTERS)[number]>('pending');
  const q = useQuery({ queryKey: ['resellers', status], queryFn: () => api.resellers.list(status), refetchInterval: 30_000 });
  const update = useMutation({
    mutationFn: ({ userId, data }: { userId: string; data: Parameters<typeof api.resellers.update>[1] }) => api.resellers.update(userId, data),
    onSuccess: () => { toast.success('Saved'); qc.invalidateQueries({ queryKey: ['resellers'] }); },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Failed'),
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">Resellers</h1>
        <p className="text-muted-foreground">Approve API access, set discounts and daily limits.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => <button key={f || 'all'} onClick={() => setStatus(f)} className={cn('rounded-full border px-4 py-1.5 text-sm capitalize', status === f ? 'border-teal-600 bg-teal-600 text-white' : 'hover:bg-accent')}>{f || 'All'}</button>)}
      </div>
      {q.isLoading && <Skeleton className="h-40 rounded-3xl" />}
      {q.data?.resellers.map((r) => <Row key={r.userId} r={r} busy={update.isPending} onSave={(data) => update.mutate({ userId: r.userId, data })} />)}
      {!q.isLoading && !q.data?.resellers.length && <p className="rounded-2xl border p-10 text-center text-sm text-muted-foreground">No resellers here.</p>}
    </div>
  );
}