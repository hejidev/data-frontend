'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Check, Copy, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError, api } from '@/lib/api';
import { naira } from '@/lib/format';
import { PHONE_RE } from '@/lib/networks';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';

const blank = { firstName: '', lastName: '', phone: '', bvn: '', accountNumber: '', bankCode: '', consent: false };

export function BankTransferCard() {
  const qc = useQueryClient();
  const [form, setForm] = useState(blank);
  const [seeded, setSeeded] = useState(false);
  const [copied, setCopied] = useState(false);

  const q = useQuery({
    queryKey: ['virtual-account'],
    queryFn: api.virtualAccount.get,
    refetchInterval: (query) => (query.state.data?.status === 'pending' ? 4000 : false),
  });
  const d = q.data;

  useEffect(() => {
    if (d && !seeded) {
      setForm((f) => ({ ...f, ...d.prefill }));
      setSeeded(true);
    }
  }, [d, seeded]);

  const needsForm = d && (d.status === 'none' || d.status === 'failed');
  const banks = useQuery({
    queryKey: ['dva-banks'],
    queryFn: api.virtualAccount.banks,
    enabled: !!d?.requireBvn && !!needsForm,
    staleTime: 24 * 3_600_000,
  });

  const create = useMutation({
    mutationFn: () =>
      api.virtualAccount.create({
        consent: form.consent,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
        ...(d?.requireBvn ? { bvn: form.bvn, accountNumber: form.accountNumber, bankCode: form.bankCode } : {}),
      }),
    onSuccess: () => {
      setForm((f) => ({ ...f, bvn: '' })); // don't keep the BVN in memory longer than needed
      toast.success('Creating your account number…');
      qc.invalidateQueries({ queryKey: ['virtual-account'] });
    },
    onError: (e) => {
      toast.error(e instanceof ApiError ? e.message : 'Could not create the account');
      qc.invalidateQueries({ queryKey: ['virtual-account'] });
    },
  });

  const refresh = useMutation({
    mutationFn: api.virtualAccount.refresh,
    onSuccess: (r) => {
      toast.message(r.status === 'active' ? 'Checking for your transfer… your wallet updates automatically.' : 'Still setting up your account number…');
      qc.invalidateQueries({ queryKey: ['virtual-account'] });
      [5000, 15000, 30000, 60000].forEach((ms) =>
        setTimeout(() => ['wallet', 'wallet-ledger', 'notifications'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })), ms)
      );
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Could not check right now'),
  });

  if (q.isLoading) return <Skeleton className="h-56 rounded-2xl" />;
  if (!d || !d.enabled) return null; // feature switched off: show nothing

  const validForm =
    form.firstName.trim().length >= 2 &&
    form.lastName.trim().length >= 2 &&
    PHONE_RE.test(form.phone.trim()) &&
    form.consent &&
    (!d.requireBvn || (/^\d{11}$/.test(form.bvn) && /^\d{10}$/.test(form.accountNumber) && !!form.bankCode));

  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base"><Building2 size={18} className="text-teal-600" /> Fund by bank transfer</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {d.status === 'active' && d.account && (
          <>
            <p className="text-sm text-muted-foreground">
              Transfer any amount from any bank app to your personal account number below. Your wallet is credited automatically.
            </p>
            <div className="rounded-2xl border border-teal-500/40 bg-teal-600/10 p-5 text-center">
              <div className="text-xs font-semibold uppercase tracking-widest text-teal-700 dark:text-teal-300">{d.account.bankName}</div>
              <div className="mt-2 font-mono text-3xl font-bold tracking-widest">{d.account.accountNumber}</div>
              <div className="mt-1 text-sm text-muted-foreground">{d.account.accountName}</div>
              <Button
                size="sm"
                className="mt-4 rounded-full bg-teal-600 text-white hover:bg-teal-700"
                onClick={() =>
                  navigator.clipboard.writeText(d.account!.accountNumber ?? '').then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  })
                }
              >
                {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy account number</>}
              </Button>
            </div>
            <ul className="space-y-1 text-xs text-muted-foreground">
              <li>• Usually credited within a few minutes. Send naira only.</li>
              {d.feeNaira > 0 && <li>• A {naira(d.feeNaira)} service fee applies to each transfer.</li>}
              <li>• This account number is yours permanently. Save it in your banking app.</li>
            </ul>
            <Button variant="outline" size="sm" className="rounded-full" disabled={refresh.isPending} onClick={() => refresh.mutate()}>
              <RefreshCw size={14} className={refresh.isPending ? 'animate-spin' : ''} /> I&apos;ve paid. Check now
            </Button>
          </>
        )}

        {d.status === 'pending' && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <Loader2 className="animate-spin text-teal-600" size={28} />
            <div className="font-medium">Creating your account number…</div>
            <p className="max-w-xs text-sm text-muted-foreground">This usually takes under a minute. You can leave this page. We&apos;ll notify you when it&apos;s ready.</p>
            <Button variant="outline" size="sm" className="rounded-full" disabled={refresh.isPending} onClick={() => refresh.mutate()}>Check now</Button>
          </div>
        )}

        {needsForm && (
          <>
            {d.status === 'failed' && (
              <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                We couldn&apos;t create your account number{d.failureReason ? `: ${d.failureReason}` : '.'} Please check your details and try again.
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              Get your own bank account number. Transfer to it from any bank and your wallet is credited automatically, with no card needed.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>First name</Label><Input value={form.firstName} onChange={set('firstName')} /></div>
              <div className="space-y-1.5"><Label>Last name</Label><Input value={form.lastName} onChange={set('lastName')} /></div>
            </div>
            <div className="space-y-1.5"><Label>Phone number</Label><Input inputMode="tel" value={form.phone} onChange={set('phone')} placeholder="08031234567" /></div>

            {d.requireBvn && (
              <div className="space-y-3 rounded-xl border p-4">
                <div className="flex items-center gap-2 text-sm font-medium"><ShieldCheck size={16} className="text-teal-600" /> Identity check (required by regulation)</div>
                <div className="space-y-1.5">
                  <Label>BVN</Label>
                  <Input inputMode="numeric" maxLength={11} value={form.bvn} onChange={(e) => setForm((f) => ({ ...f, bvn: e.target.value.replace(/\D/g, '') }))} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Your bank</Label>
                    <select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.bankCode} onChange={(e) => setForm((f) => ({ ...f, bankCode: e.target.value }))}>
                      <option value="">{banks.isLoading ? 'Loading banks…' : 'Choose your bank'}</option>
                      {banks.data?.banks.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Your account number</Label>
                    <Input inputMode="numeric" maxLength={10} value={form.accountNumber} onChange={(e) => setForm((f) => ({ ...f, accountNumber: e.target.value.replace(/\D/g, '') }))} />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">We send these straight to Paystack to confirm it&apos;s really you. We never save your BVN.</p>
              </div>
            )}

            <label className="flex items-start gap-2 text-xs text-muted-foreground">
              <input type="checkbox" className="mt-0.5" checked={form.consent} onChange={(e) => setForm((f) => ({ ...f, consent: e.target.checked }))} />
              <span>I agree that my name, phone number and email are shared with our payment partner (Paystack) to create my personal account number. The account will show our business name followed by my name.</span>
            </label>

            <Button className="h-11 w-full rounded-full bg-teal-600 text-white hover:bg-teal-700" disabled={!validForm || create.isPending} onClick={() => create.mutate()}>
              {create.isPending ? 'Creating…' : 'Get my account number'}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}