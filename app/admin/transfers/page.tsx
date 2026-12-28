'use client';

import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError, api } from '@/lib/api';
import { naira } from '@/lib/format';
import { useMe } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

const FILTERS = ['', 'credited', 'unmatched', 'pending'] as const;

export default function TransfersPage() {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const isSuper = me?.role === 'superadmin';
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<(typeof FILTERS)[number]>('');
  const [q, setQ] = useState('');

  const summary = useQuery({ queryKey: ['transfers-summary'], queryFn: api.transfers.summary, refetchInterval: 30000 });
  const list = useQuery({
    queryKey: ['transfers', page, status, q],
    queryFn: () => api.transfers.list({ page, status, q }),
    placeholderData: keepPreviousData,
  });

  const assign = useMutation({
    mutationFn: ({ id, email }: { id: string; email: string }) => api.transfers.assign(id, email),
    onSuccess: () => {
      toast.success('Credited to the customer');
      qc.invalidateQueries({ queryKey: ['transfers'] });
      qc.invalidateQueries({ queryKey: ['transfers-summary'] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Failed'),
  });

  const s = summary.data;
  const cards: [string, string, string][] = s
    ? [
        ['Accounts', String(s.accounts.active), `${s.accounts.pending} pending · ${s.accounts.failed} failed · limit ${s.accounts.limit}`],
        ['Received today', naira(s.today.amount), `${s.today.count} transfers`],
        ['Received in total', naira(s.total.amount), `${s.total.count} transfers`],
        ['Needs attention', String(s.unmatched), 'unmatched or unfinished'],
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">Bank transfers</h1>
        <p className="text-muted-foreground">Money received through customers&apos; personal account numbers.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summary.isLoading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)
          : cards.map(([label, value, hint]) => (
              <Card key={label} className={cn(label === 'Needs attention' && Number(value) > 0 && 'border-amber-500/50')}>
                <CardHeader className="pb-1"><CardTitle className="text-sm font-normal text-muted-foreground">{label}</CardTitle></CardHeader>
                <CardContent><div className="text-2xl font-bold">{value}</div><div className="text-xs text-muted-foreground">{hint}</div></CardContent>
              </Card>
            ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button key={f || 'all'} onClick={() => { setStatus(f); setPage(1); }} className={cn('rounded-full border px-4 py-1.5 text-sm capitalize', status === f ? 'border-teal-600 bg-teal-600 text-white' : 'hover:bg-accent')}>
            {f || 'All'}
          </button>
        ))}
        <Input placeholder="Reference, sender or account…" value={q} onChange={(e) => { setQ(e.target.value.trim()); setPage(1); }} className="w-64" />
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr><th className="px-4 py-3">When</th><th className="px-4 py-3">Sender</th><th className="px-4 py-3">Account</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3 text-right">Credited</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody>
              {list.isLoading && Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={7} className="p-2"><Skeleton className="h-9 rounded-lg" /></td></tr>)}
              {(list.data?.deposits ?? []).map((d) => (
                <tr key={d._id} className="border-b last:border-b-0">
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted-foreground">{new Date(d.paidAt ?? d.createdAt).toLocaleString('en-NG')}</td>
                  <td className="px-4 py-2.5"><div>{d.senderName ?? '—'}</div><div className="font-mono text-[11px] text-muted-foreground">{d.senderBank}</div></td>
                  <td className="px-4 py-2.5 font-mono text-xs">{d.accountNumber ?? '—'}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{naira(d.amount)}</td>
                  <td className="px-4 py-2.5 text-right">{d.status === 'credited' ? naira(d.credited) : '—'}{d.fee > 0 && d.status === 'credited' ? <div className="text-[11px] text-muted-foreground">fee {naira(d.fee)}</div> : null}</td>
                  <td className="px-4 py-2.5">
                    {d.email ?? (
                      isSuper && d.status !== 'credited' ? (
                        <Button size="sm" variant="outline" disabled={assign.isPending} onClick={() => {
                          const email = prompt(`Credit ${naira(d.amount)} to which customer? Enter their email:`);
                          if (email) assign.mutate({ id: d._id, email });
                        }}>Assign to customer</Button>
                      ) : '—'
                    )}
                  </td>
                  <td className="px-4 py-2.5"><Badge variant={d.status === 'credited' ? 'secondary' : 'destructive'} className="capitalize">{d.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.isLoading && !list.data?.deposits.length && <p className="p-10 text-center text-sm text-muted-foreground">No transfers yet.</p>}
        </CardContent>
      </Card>

      {(list.data?.pages ?? 0) > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="icon" className="rounded-full" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft size={16} /></Button>
          <span className="text-sm text-muted-foreground">Page {page} of {list.data?.pages}</span>
          <Button variant="outline" size="icon" className="rounded-full" disabled={page >= (list.data?.pages ?? 1)} onClick={() => setPage((p) => p + 1)}><ChevronRight size={16} /></Button>
        </div>
      )}
    </div>
  );
}