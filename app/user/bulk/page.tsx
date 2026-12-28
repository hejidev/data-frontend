'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layers, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { naira, timeAgo } from '@/lib/format';
import { purchaseErrorToast } from '@/lib/purchase-errors';
import { cn } from '@/lib/utils';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { usePinPrompt } from '@/components/PinDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { detectNetwork } from '@/lib/network-detect';

const PHONE = /^(0|\+?234)[789][01]\d{8}$/;
const NETWORKS = ['MTN', 'AIRTEL', 'GLO', '9MOBILE'];
const MAX_ROWS = 100;
const selectCls = 'h-9 w-full rounded-md border bg-background px-3 text-sm';

type Row = { line: number; text: string; phone: string; amount?: number; network?: string; error?: string; duplicate?: boolean; hint?: string; };

/** One purchase per line: "phone", "phone, amount" or "phone, amount, network". */
function parse(text: string, kind: 'airtime' | 'data', defaultAmount: number, network: string): Row[] {
  const seen = new Set<string>();
  return text
    .split(/\r?\n/)
    .map((t, i) => ({ t: t.trim(), line: i + 1 }))
    .filter((x) => x.t && !/^phone/i.test(x.t))
    .map(({ t, line }) => {
      const parts = t.split(/[\s,;]+/).filter(Boolean);
      const phone = parts[0] ?? '';
      const row: Row = { line, text: t, phone };
      if (!PHONE.test(phone)) row.error = 'Not a valid Nigerian phone number';
      if (kind === 'airtime') {
        const amount = parts[1] ? Number(parts[1].replace(/[₦,]/g, '')) : defaultAmount;
        if (!row.error && (!Number.isInteger(amount) || amount < 50 || amount > 50000)) row.error = 'Amount must be a whole number from ₦50 to ₦50,000';
        row.amount = amount;
        const net = parts[2]?.toUpperCase();
        if (net) {
          if (NETWORKS.includes(net)) row.network = net;
          else if (!row.error) row.error = `Unknown network "${parts[2]}"`;
        } else if (network !== 'AUTO') {
          row.network = network;
        } else {
          const guess = detectNetwork(phone);
          const used = kind === 'airtime' ? row.network : network;
          if (!row.error && guess && used && guess !== used) row.hint = `Looks like ${guess}`;
          if (guess) row.network = guess;
          else if (!row.error) row.error = "Can't tell the network. Add it, like: 08031234567, 200, MTN";
        }
      }
      const norm = phone.replace(/^\+?234/, '0');
      if (!row.error) {
        if (seen.has(norm)) row.duplicate = true;
        seen.add(norm);
      }
      return row;
    });
}

export default function BulkPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const idem = useIdempotencyKey();
  const { ask, dialog } = usePinPrompt();
  const fileRef = useRef<HTMLInputElement>(null);

  const [kind, setKind] = useState<'airtime' | 'data'>('airtime');

  const [network, setNetwork] = useState('AUTO');
  const effNetwork = kind === 'data' && network === 'AUTO' ? 'MTN' : network;
  const [planId, setPlanId] = useState('');
  const [defaultAmount, setDefaultAmount] = useState('100');
  const [text, setText] = useState('');

  const wallet = useQuery({ queryKey: ['wallet'], queryFn: api.wallet.balance });
  const history = useQuery({ queryKey: ['bulk-list'], queryFn: api.bulk.list });
  const plans = useQuery({ queryKey: ['data-plans', effNetwork], queryFn: () => api.dataPlans(effNetwork), staleTime: 5 * 60_000 });


  // "Retry failed" arrives as /user/bulk?from=<batch id>
  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get('from');
    if (!from) return;
    api.bulk
      .get(from)
      .then(({ batch, items }) => {
        const redo = items.filter((i) => i.status === 'failed' || i.status === 'cancelled');
        setKind(batch.kind);
        setNetwork(batch.kind === 'airtime' ? 'AUTO' : batch.network);
        if (batch.planId) setPlanId(batch.planId);
        setText(redo.map((i) => (batch.kind === 'airtime' ? `${i.phone}, ${i.amount}, ${i.network}` : i.phone)).join('\n'));
      })
      .catch(() => undefined);
  }, []);

  const rows = parse(text, kind, Number(defaultAmount) || 0, kind === 'data' ? effNetwork : network);
  const valid = rows.filter((r) => !r.error);
  const invalid = rows.filter((r) => r.error);
  const plan = plans.data?.plans.find((p) => p._id === planId);
  const total = kind === 'data' ? valid.length * (plan?.price ?? 0) : valid.reduce((n, r) => n + (r.amount ?? 0), 0);
  const balance = wallet.data?.balance ?? 0;
  const short = Math.max(0, total - balance);
  const tooMany = rows.length > MAX_ROWS;
  const ready = valid.length > 0 && invalid.length === 0 && !tooMany && (kind === 'airtime' || !!plan) && total > 0 && total <= 200000;

  const create = useMutation({
    mutationFn: (pin: string) =>
      api.bulk.create(
        {
          kind,
          network: effNetwork,
          planId: kind === 'data' ? planId : undefined,
          rows: valid.map((r) => (kind === 'airtime' ? { phone: r.phone, amount: r.amount, network: r.network } : { phone: r.phone })),
        },
        idem.get(),
        pin
      ),
    onSuccess: (r) => {
      idem.rotate();
      toast.success('Started. You can watch the progress here.');
      ['wallet', 'bulk-list'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      router.push(`/user/bulk/${r.id}`);
    },
    onError: (e) => purchaseErrorToast(e, router),
  });

  async function submit() {
    const pin = await ask();
    if (pin) create.mutate(pin);
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 200_000) return void toast.error('That file is too large. Use up to 100 rows.');
    const content = await file.text();
    setText((t) => (t.trim() ? `${t.trim()}\n${content.trim()}` : content.trim()));
    e.target.value = '';
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">Bulk purchase</h1>
        <p className="text-muted-foreground">Buy airtime or data for up to {MAX_ROWS} numbers at once. Perfect for staff, family or customers.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Layers size={17} className="text-teal-600" /> New bulk purchase</CardTitle>
          <CardDescription>Failed purchases are refunded to your wallet automatically.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
            {(['airtime', 'data'] as const).map((k) => (
              <button key={k} onClick={() => setKind(k)} className={cn('rounded-full py-2 text-sm font-medium capitalize', kind === k ? 'bg-teal-600 text-white' : 'text-muted-foreground')}>{k}</button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{kind === 'airtime' ? 'Default network' : 'Network'}</Label>
              <select className={selectCls} value={effNetwork} onChange={(e) => { setNetwork(e.target.value); setPlanId(''); }}>
                {kind === 'airtime' && <option value="AUTO">Auto-detect (recommended)</option>}
                {NETWORKS.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            {kind === 'airtime' ? (
              <div className="space-y-1.5"><Label>Default amount (₦)</Label><Input type="number" min={50} max={50000} value={defaultAmount} onChange={(e) => setDefaultAmount(e.target.value)} /></div>
            ) : (
              <div className="space-y-1.5">
                <Label>Data plan</Label>
                <select className={selectCls} value={planId} onChange={(e) => setPlanId(e.target.value)}>
                  <option value="">{plans.isLoading ? 'Loading plans…' : 'Choose a plan'}</option>
                  {plans.data?.plans.map((p) => <option key={p._id} value={p._id}>{p.name} · {naira(p.price)}</option>)}
                </select>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Numbers ({rows.length}/{MAX_ROWS})</Label>
              <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => fileRef.current?.click()}><Upload size={14} /> Upload CSV</Button>
              <input ref={fileRef} type="file" accept=".csv,.txt,text/csv,text/plain" className="hidden" onChange={onFile} />
            </div>
            <Textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} className="font-mono text-sm"
              placeholder={kind === 'airtime' ? '08031234567, 200\n08051234567, 500, AIRTEL\n08061234567' : '08031234567\n08051234567'} />
            <p className="text-xs text-muted-foreground">{kind === 'airtime' && <p className="text-xs text-muted-foreground">Auto-detect reads each number&apos;s prefix. For a ported number add the network to its line, like 08031234567, 200, GLO.</p>}
              {kind === 'airtime' && <p className="text-xs text-muted-foreground">Auto-detect reads each number&apos;s prefix. For a ported number add the network to its line, like 08031234567, 200, GLO.</p>}
            </p>
          </div>

          {tooMany && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">You can buy for up to {MAX_ROWS} numbers at a time. Remove {rows.length - MAX_ROWS}.</p>}

          {rows.length > 0 && (
            <div className="max-h-64 overflow-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/80 text-left text-xs uppercase tracking-wide text-muted-foreground backdrop-blur">
                  <tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Phone</th><th className="px-3 py-2">{kind === 'airtime' ? 'Amount' : 'Plan'}</th><th className="px-3 py-2">Check</th></tr>
                </thead>
                <tbody>
                  {rows.slice(0, 150).map((r) => (
                    <tr key={r.line} className="border-t">
                      <td className="px-3 py-1.5 text-muted-foreground">{r.line}</td>
                      <td className="px-3 py-1.5 font-mono text-xs">{r.phone}{r.network ? ` · ${r.network}` : ''}</td>
                      <td className="px-3 py-1.5">{kind === 'airtime' ? naira(r.amount ?? 0) : plan ? naira(plan.price) : '—'}</td>
                      <td className="px-3 py-1.5 text-xs">
                      {r.error ? <span className="text-destructive">{r.error}</span> : r.duplicate ? <span className="text-amber-600">Duplicate number</span> : r.hint ? <span className="text-amber-600">{r.hint}</span> : <span className="text-teal-600">OK</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="space-y-1 rounded-xl bg-muted/50 p-4 text-sm">
            <div className="flex justify-between"><span>Purchases</span><span>{valid.length}{invalid.length ? ` (+${invalid.length} with problems)` : ''}</span></div>
            <div className="flex justify-between font-semibold"><span>Total</span><span>{naira(total)}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Your wallet</span><span>{naira(balance)}</span></div>
            {short > 0 && <p className="pt-1 text-destructive">You need {naira(short)} more. <Link href="/user/wallet" className="underline">Fund wallet</Link></p>}
            {total > 200000 && <p className="pt-1 text-destructive">The limit for one bulk purchase is ₦200,000.</p>}
          </div>

          <Button className="h-11 w-full rounded-full bg-teal-600 text-white hover:bg-teal-700" disabled={!ready || short > 0 || create.isPending} onClick={submit}>
            {create.isPending ? 'Starting…' : `Buy for ${valid.length} number${valid.length === 1 ? '' : 's'}`}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Recent bulk purchases</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {(history.data?.batches ?? []).map((b) => (
            <Link key={b._id} href={`/user/bulk/${b._id}`} className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition hover:bg-accent">
              <div>
                <div className="font-medium capitalize">{b.kind} · {b.totalCount} numbers{b.planName ? ` · ${b.planName}` : ''}</div>
                <div className="text-xs text-muted-foreground">{timeAgo(b.createdAt)} · {naira(b.totalAmount)}</div>
              </div>
              <Badge variant="secondary" className={cn(b.status === 'processing' && 'bg-amber-500/15 text-amber-700 dark:text-amber-300')}>{b.status === 'processing' ? 'Running' : 'Finished'}</Badge>
            </Link>
          ))}
          {!history.isLoading && !history.data?.batches.length && <p className="py-4 text-center text-sm text-muted-foreground">No bulk purchases yet.</p>}
        </CardContent>
      </Card>
      {dialog}
    </div>
  );
}