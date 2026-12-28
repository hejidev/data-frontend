'use client';

import Link from 'next/link';
import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Clock, Download, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { API_URL, ApiError, api } from '@/lib/api';
import { naira } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { BankTransferCard } from '@/components/wallet/BankTransferCard';

const PRESETS = [500, 1000, 2000, 5000, 10000];
const KINDS = ['all', 'funding', 'purchase', 'refund', 'referral', 'adjustment'] as const;

export default function WalletPage() {
  const [amount, setAmount] = useState('1000');
  const [kind, setKind] = useState<(typeof KINDS)[number]>('all');
  const [page, setPage] = useState(1);
  const [redirecting, setRedirecting] = useState(false);

  const wallet = useQuery({ queryKey: ['wallet'], queryFn: api.wallet.balance });
  const txs = useQuery({ queryKey: ['wallet-txs'], queryFn: api.wallet.transactions });
  const ledger = useQuery({
    queryKey: ['wallet-ledger', page, kind],
    queryFn: () => api.wallet.ledger({ page, kind }),
    placeholderData: keepPreviousData,
  });

  const value = Number(amount);
  const fund = useMutation({
    mutationFn: () => api.wallet.fund(value),
    onSuccess: (data) => {
      setRedirecting(true);
      toast.success('Taking you to Paystack…');
      window.location.href = data.authorizationUrl;
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Could not start the payment'),
  });

  // A payment started in the last 2 hours that hasn't been credited yet.
  const pending = (txs.data?.transactions ?? []).filter(
    (t) => t.type === 'wallet_funding' && t.status === 'pending' && Date.now() - new Date(t.createdAt).getTime() < 2 * 3_600_000
  );

  async function exportCsv() {
    try {
      const res = await fetch(`${API_URL}/wallet/ledger/export.csv`, { credentials: 'include' });
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = 'wallet-statement.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Could not export. Please try again.');
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">Wallet</h1>
        <p className="text-muted-foreground">Fund your wallet and see every naira that moves.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_1.2fr]">
        <Card className="border-0 bg-gradient-to-br from-teal-700 to-sky-600 text-white">
          <CardContent className="p-6">
            <div className="text-sm text-teal-50/80">Available balance</div>
            <div className="mt-1 font-(family-name:--font-display) text-4xl font-bold">
              {wallet.isLoading ? <Skeleton className="h-10 w-36 bg-white/20" /> : naira(wallet.data?.balance ?? 0)}
            </div>
            {wallet.data?.balance !== undefined && (wallet.data as { isLocked?: boolean }).isLocked && (
              <p className="mt-3 rounded-lg bg-black/25 px-3 py-2 text-xs">Your wallet is locked. Please contact support.</p>
            )}
          </CardContent>
        </Card>

        <BankTransferCard />
        
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Pay with card</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((a) => (
                <button key={a} onClick={() => setAmount(String(a))} className={cn('rounded-full border px-3 py-1.5 text-sm transition', value === a ? 'border-teal-600 bg-teal-600/10' : 'hover:bg-accent')}>
                  {naira(a)}
                </button>
              ))}
            </div>
            <Input type="number" min={100} value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount in naira" />
            <Button
              className="h-11 w-full rounded-full bg-teal-600 text-white hover:bg-teal-700"
              disabled={!Number.isFinite(value) || value < 100 || fund.isPending || redirecting}
              onClick={() => fund.mutate()}
            >
              {fund.isPending || redirecting ? <><Loader2 size={16} className="animate-spin" /> Please wait…</> : `Pay ${Number.isFinite(value) && value >= 100 ? naira(value) : ''} with Paystack`}
            </Button>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck size={13} className="text-teal-600" /> Secured by Paystack. We never see your card details.</p>
          </CardContent>
        </Card>
      </div>

      {pending.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <span className="flex items-center gap-2"><Clock size={16} className="shrink-0 text-amber-600" /> A payment of {naira(pending[0].amount)} is still being confirmed. If you paid, it will be credited automatically.</span>
          <Button asChild size="sm" variant="outline" className="rounded-full"><Link href={`/payment/callback?reference=${pending[0].reference}`}>Check status</Link></Button>
        </div>
      )}

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">Statement</CardTitle>
          <Button variant="outline" size="sm" className="rounded-full" onClick={exportCsv}><Download size={14} /> Export CSV</Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <button key={k} onClick={() => { setKind(k); setPage(1); }} className={cn('rounded-full border px-3 py-1 text-xs capitalize', kind === k ? 'border-teal-600 bg-teal-600 text-white' : 'hover:bg-accent')}>
                {k}
              </button>
            ))}
          </div>

          <div className={cn('space-y-2', ledger.isPlaceholderData && 'opacity-60 transition-opacity')}>
            {ledger.isLoading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}
            {(ledger.data?.entries ?? []).map((e, i) => (
              <div key={i} className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', e.type === 'credit' ? 'bg-teal-600/10 text-teal-600' : 'bg-muted text-muted-foreground')}>
                    {e.type === 'credit' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{e.description}</div>
                    <div className="text-xs text-muted-foreground">{new Date(e.createdAt).toLocaleString('en-NG')}</div>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className={cn('text-sm font-semibold', e.type === 'credit' && 'text-teal-600')}>{e.type === 'credit' ? '+' : '−'}{naira(e.amount)}</div>
                  <div className="text-xs text-muted-foreground">Bal. {naira(e.balanceAfter)}</div>
                </div>
              </div>
            ))}
            {!ledger.isLoading && !ledger.data?.entries.length && <p className="py-8 text-center text-sm text-muted-foreground">No transactions yet.</p>}
          </div>

          {(ledger.data?.pages ?? 0) > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button variant="outline" size="icon" className="rounded-full" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft size={16} /></Button>
              <span className="text-sm text-muted-foreground">Page {page} of {ledger.data?.pages}</span>
              <Button variant="outline" size="icon" className="rounded-full" disabled={page >= (ledger.data?.pages ?? 1)} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight size={16} /></Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}