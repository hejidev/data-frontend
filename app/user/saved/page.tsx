'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError, api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const GROUPS = [
  ['phone', 'Phone numbers'],
  ['meter', 'Electricity meters'],
  ['smartcard', 'TV smartcards'],
] as const;

export default function SavedPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['beneficiaries'], queryFn: api.beneficiaries.list });
  const remove = useMutation({
    mutationFn: (id: string) => api.beneficiaries.remove(id),
    onSuccess: () => { toast.success('Removed'); qc.invalidateQueries({ queryKey: ['beneficiaries'] }); },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Failed'),
  });
  const all = q.data?.beneficiaries ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">Saved numbers</h1>
        <p className="text-muted-foreground">Numbers you saved while buying. Tap one on any buy page to fill it in.</p>
      </div>
      {q.isLoading && <Skeleton className="h-32 rounded-3xl" />}
      {GROUPS.map(([kind, title]) => {
        const rows = all.filter((b) => b.kind === kind);
        if (!rows.length) return null;
        return (
          <Card key={kind}>
            <CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {rows.map((b) => (
                <div key={b._id} className="flex items-center justify-between rounded-xl border px-4 py-3 text-sm">
                  <div>
                    <div className="font-medium">{b.label}</div>
                    <div className="font-mono text-xs text-muted-foreground">{b.value}{b.network ? ` · ${b.network}` : ''}{b.meterType ? ` · ${b.meterType}` : ''}</div>
                  </div>
                  <Button size="icon" variant="ghost" aria-label={`Remove ${b.label}`} disabled={remove.isPending} onClick={() => confirm(`Remove ${b.label}?`) && remove.mutate(b._id)}>
                    <Trash2 size={16} />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        );
      })}
      {!q.isLoading && all.length === 0 && (
        <Card><CardContent className="flex flex-col items-center p-10 text-center text-muted-foreground">
          <Bookmark className="text-teal-600" size={32} />
          <p className="mt-3 text-sm">Nothing saved yet. Tick &ldquo;Save this for next time&rdquo; when you buy.</p>
        </CardContent></Card>
      )}
    </div>
  );
}