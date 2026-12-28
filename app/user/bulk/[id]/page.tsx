'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, RotateCw, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError, BulkItemStatus, api } from '@/lib/api';
import { naira } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const LABEL: Record<BulkItemStatus, string> = {
  queued: 'Waiting', processing: 'Sending…', success: 'Delivered', failed: 'Failed · refunded', pending: 'Confirming…', cancelled: 'Cancelled',
};
const TONE: Record<BulkItemStatus, string> = {
  queued: 'bg-muted text-muted-foreground',
  processing: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  success: 'bg-teal-600/15 text-teal-700 dark:text-teal-300',
  failed: 'bg-destructive/10 text-destructive',
  pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  cancelled: 'bg-muted text-muted-foreground',
};

// Spreadsheet formulas are neutralised so the file is safe to open in Excel.
const cell = (v: unknown) => {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export default function BulkDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ['bulk', id],
    queryFn: () => api.bulk.get(id),
    refetchInterval: (query) => {
      const d = query.state.data;
      if (!d) return false;
      const c = d.counts;
      return d.batch.status === 'processing' || c.queued + c.processing + c.pending > 0 ? 5000 : false;
    },
  });

  const cancel = useMutation({
    mutationFn: () => api.bulk.cancel(id),
    onSuccess: (r) => { toast.success(`${r.cancelled} purchase(s) stopped`); qc.invalidateQueries({ queryKey: ['bulk', id] }); },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Failed'),
  });

  if (q.isLoading) return <div className="mx-auto max-w-3xl space-y-4"><Skeleton className="h-32 rounded-3xl" /><Skeleton className="h-64 rounded-3xl" /></div>;
  if (q.isError || !q.data) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <h1 className="text-xl font-bold">Not found</h1>
        <Button asChild variant="outline" className="mt-4 rounded-full"><Link href="/user/bulk">Back to bulk purchases</Link></Button>
      </div>
    );
  }

  const { batch, counts, items } = q.data;
  const finished = counts.success + counts.failed + counts.cancelled;
  const pct = Math.round((finished / Math.max(1, batch.totalCount)) * 100);
  const redo = counts.failed + counts.cancelled;

  function download() {
    const lines = ['number,phone,network,amount,status,note', ...items.map((i) => [i.index + 1, i.phone, i.network, i.amount, i.status, i.error ?? ''].map(cell).join(','))];
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `bulk-${id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/user/bulk" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft size={14} /> Bulk purchases</Link>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-(family-name:--font-display) text-2xl font-bold capitalize">{batch.kind} · {batch.totalCount} numbers</h1>
              <p className="text-sm text-muted-foreground">{batch.network}{batch.planName ? ` · ${batch.planName}` : ''} · {naira(batch.totalAmount)} · {new Date(batch.createdAt).toLocaleString('en-NG')}</p>
            </div>
            <Badge variant="secondary" className={cn(batch.status === 'processing' && 'bg-amber-500/15 text-amber-700 dark:text-amber-300')}>{batch.status === 'processing' ? 'Running' : 'Finished'}</Badge>
          </div>

          <div>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${pct}%` }} /></div>
            <div className="mt-1 text-xs text-muted-foreground">{finished} of {batch.totalCount} done{counts.pending ? ` · ${counts.pending} being confirmed by the network` : ''}</div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([['Delivered', counts.success, 'text-teal-600'], ['In progress', counts.queued + counts.processing + counts.pending, 'text-amber-600'], ['Failed', counts.failed, 'text-destructive'], ['Cancelled', counts.cancelled, 'text-muted-foreground']] as const).map(([l, n, c]) => (
              <div key={l} className="rounded-xl border p-3 text-center"><div className={cn('text-2xl font-bold', c)}>{n}</div><div className="text-xs text-muted-foreground">{l}</div></div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {counts.queued > 0 && <Button size="sm" variant="outline" className="rounded-full" disabled={cancel.isPending} onClick={() => confirm('Stop the purchases that have not started yet?') && cancel.mutate()}><XCircle size={14} /> Cancel the rest</Button>}
            {redo > 0 && batch.status === 'completed' && <Button asChild size="sm" className="rounded-full bg-teal-600 text-white hover:bg-teal-700"><Link href={`/user/bulk?from=${id}`}><RotateCw size={14} /> Retry {redo} failed</Link></Button>}
            <Button size="sm" variant="outline" className="rounded-full" onClick={download}><Download size={14} /> Download results</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="max-h-128 overflow-auto p-0">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted/80 text-left text-xs uppercase tracking-wide text-muted-foreground backdrop-blur">
              <tr><th className="px-4 py-2">#</th><th className="px-4 py-2">Phone</th><th className="px-4 py-2 text-right">Amount</th><th className="px-4 py-2">Status</th></tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.index} className="border-t">
                  <td className="px-4 py-2 text-muted-foreground">{i.index + 1}</td>
                  <td className="px-4 py-2 font-mono text-xs">{i.phone}<span className="ml-1 text-muted-foreground">{i.network}</span></td>
                  <td className="px-4 py-2 text-right">{naira(i.amount)}</td>
                  <td className="px-4 py-2">
                    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', TONE[i.status])}>{LABEL[i.status]}</span>
                    {i.error && <div className="mt-0.5 text-[11px] text-muted-foreground">{i.error}</div>}
                    {i.orderId && <Link href={`/user/orders/${i.orderId}`} className="ml-2 text-[11px] text-teal-600 underline">receipt</Link>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}