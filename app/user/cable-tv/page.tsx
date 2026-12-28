'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BillVerification, api } from '@/lib/api';
import { naira } from '@/lib/format';
import { purchaseErrorToast } from '@/lib/purchase-errors';
import { cn } from '@/lib/utils';
import { useMe } from '@/hooks/useAuth';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { usePinPrompt } from '@/components/PinDialog';
import { SaveForLater, SaveState, SavedPicker, useSaveBeneficiary } from '@/components/SavedPicker';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type CableId = 'dstv' | 'gotv' | 'startimes' | 'showmax';
const PHONE = /^(0|\+?234)[789][01]\d{8}$/;
const FALLBACK = [
  { id: 'dstv' as CableId, name: 'DStv', verify: true, renew: true, codeLabel: 'Smartcard number' },
  { id: 'gotv' as CableId, name: 'GOtv', verify: true, renew: true, codeLabel: 'IUC number' },
  { id: 'startimes' as CableId, name: 'Startimes', verify: true, renew: false, codeLabel: 'Smartcard number' },
  { id: 'showmax' as CableId, name: 'Showmax', verify: false, renew: false, codeLabel: 'Phone number' },
];

export default function CableTvPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const idem = useIdempotencyKey();
  const { ask, dialog } = usePinPrompt();
  const { data: me } = useMe();
  const saveBeneficiary = useSaveBeneficiary();

  const catalog = useQuery({ queryKey: ['bill-catalog'], queryFn: api.bills.catalog, staleTime: 5 * 60_000 });
  const providers = catalog.data?.cable ?? FALLBACK;
  const fee = catalog.data?.fees.cable ?? 0;

  const [service, setService] = useState<CableId>('dstv');
  const [card, setCard] = useState('');
  const [mode, setMode] = useState<'renew' | 'change'>('renew');
  const [plan, setPlan] = useState('');
  const [phone, setPhone] = useState('');
  const [save, setSave] = useState<SaveState>({ on: false, label: '' });
  const [verified, setVerified] = useState<{ key: string; data: BillVerification } | null>(null);

  const svc = providers.find((p) => p.id === service) ?? providers[0];
  const isShowmax = svc.id === 'showmax';
  const contact = isShowmax ? card : phone; // Showmax: the number to subscribe IS the phone

  useEffect(() => { if (me?.phone && !phone) setPhone(me.phone); }, [me?.phone, phone]);
  useEffect(() => {
    setMode(svc.renew ? 'renew' : 'change');
    setPlan('');
    setVerified(null);
  }, [service, svc.renew]);

  const key = `${service}|${card}`;
  const ok: BillVerification | null = svc.verify
    ? verified?.key === key && verified.data.valid ? verified.data : null
    : PHONE.test(card) ? { valid: true } : null;

  const plans = useQuery({
    queryKey: ['cable-plans', service],
    queryFn: () => api.bills.cablePlans(service),
    enabled: !!ok && mode === 'change',
    staleTime: 10 * 60_000,
  });
  const chosen = plans.data?.plans.find((p) => p.code === plan);
  const base = mode === 'renew' ? ok?.renewalAmount : chosen?.amount;
  const canPay = !!ok && !!base && (mode === 'renew' || !!chosen) && PHONE.test(contact);

  const verify = useMutation({
    mutationFn: () => api.bills.verify({ category: 'cable', serviceId: service, billersCode: card }),
    onSuccess: (data) => {
      setVerified({ key, data });
      if (!data.valid) toast.error(data.message || 'Could not verify this number');
      else if (!data.renewalAmount) setMode('change');
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Verification failed'),
  });

  const buy = useMutation({
    mutationFn: (pin: string) =>
      api.bills.buyCable(
        { serviceId: service, smartcard: card, subscriptionType: mode, variationCode: mode === 'change' ? plan : undefined, phone: contact },
        idem.get(),
        pin
      ),
    onSuccess: (data) => {
      idem.rotate();
      if (save.on && (data.success || data.pending)) {
        saveBeneficiary({ kind: 'smartcard', value: card, label: save.label.trim() || `${svc.name} ${card.slice(-4)}`, serviceId: service });
      }
      if (data.success) toast.success(isShowmax ? 'Done! Your voucher is on the receipt.' : 'Subscription successful.');
      else if (data.pending) toast.info('Your payment is being processed. Please don’t pay again.');
      else toast.error(data.message || 'Payment failed. Your wallet was refunded.');
      ['wallet', 'orders-mine', 'notifications', 'bill-tokens'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      router.push(`/user/orders/${data.order._id}`);
    },
    onError: (e) => purchaseErrorToast(e, router),
  });

  async function onBuy() {
    const pin = await ask();
    if (pin) buy.mutate(pin);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">Cable TV & streaming</h1>
        <p className="text-muted-foreground">DStv, GOtv, Startimes and Showmax, from your wallet.</p>
      </div>

      <Card>
        <CardHeader><CardTitle>{isShowmax ? 'Who is it for?' : 'Smartcard details'}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1 sm:grid-cols-4">
            {providers.map((p) => (
              <button key={p.id} onClick={() => { setService(p.id); setCard(''); }} className={cn('rounded-xl py-2 text-sm font-medium', service === p.id ? 'bg-teal-600 text-white' : 'text-muted-foreground')}>
                {p.name}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <Label>{svc.codeLabel}{isShowmax ? ' to subscribe' : ''}</Label>
            <SavedPicker kind="smartcard" onPick={(b) => { setCard(b.value); if (b.serviceId && providers.some((p) => p.id === b.serviceId)) setService(b.serviceId as CableId); }} />
            <div className="flex gap-2">
              <Input inputMode="numeric" value={card} onChange={(e) => setCard(e.target.value.replace(/[^\d+]/g, ''))} placeholder={isShowmax ? '08031234567' : 'e.g. 1212121212'} />
              {svc.verify && (
                <Button variant="outline" disabled={card.length < 6 || verify.isPending} onClick={() => verify.mutate()}>
                  {verify.isPending ? <Loader2 size={15} className="animate-spin" /> : 'Verify'}
                </Button>
              )}
            </div>
            <SaveForLater state={save} onChange={setSave} />
          </div>

          {ok && svc.verify && (
            <div className="flex gap-3 rounded-xl border border-teal-500/40 bg-teal-600/10 p-4 text-sm">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-teal-600" />
              <div>
                <div className="font-semibold">{ok.customerName}</div>
                {ok.currentPackage && <div className="text-muted-foreground">Current: {ok.currentPackage}</div>}
                {ok.dueDate && <div className="text-xs text-muted-foreground">Due: {new Date(ok.dueDate).toLocaleDateString('en-NG')}</div>}
              </div>
            </div>
          )}
          {isShowmax && ok && (
            <p className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">You&apos;ll get a voucher code on your receipt and in My tokens. Use it to activate your Showmax subscription.</p>
          )}

          {ok && (
            <>
              {svc.renew ? (
                <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
                  <button disabled={!ok.renewalAmount} onClick={() => setMode('renew')} className={cn('rounded-full py-2 text-sm font-medium disabled:opacity-40', mode === 'renew' ? 'bg-teal-600 text-white' : 'text-muted-foreground')}>
                    Renew {ok.renewalAmount ? naira(ok.renewalAmount) : ''}
                  </button>
                  <button onClick={() => setMode('change')} className={cn('rounded-full py-2 text-sm font-medium', mode === 'change' ? 'bg-teal-600 text-white' : 'text-muted-foreground')}>Change package</button>
                </div>
              ) : null}

              {mode === 'change' && (
                <div className="space-y-2">
                  <Label>Package</Label>
                  <Select value={plan} onValueChange={setPlan}>
                    <SelectTrigger><SelectValue placeholder={plans.isLoading ? 'Loading packages…' : 'Choose a package'} /></SelectTrigger>
                    <SelectContent>
                      {plans.data?.plans.map((p) => <SelectItem key={p.code} value={p.code}>{p.name} — {naira(p.amount)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {!isShowmax && (
                <div className="space-y-2">
                  <Label>Your phone number</Label>
                  <Input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.trim())} />
                </div>
              )}

              {canPay && base && (
                <div className="space-y-1 rounded-xl bg-muted/50 p-4 text-sm">
                  <div className="flex justify-between"><span>{mode === 'renew' ? `Renew ${ok.currentPackage ?? ''}` : chosen?.name}</span><span>{naira(base)}</span></div>
                  {fee > 0 && <div className="flex justify-between"><span>Service fee</span><span>{naira(fee)}</span></div>}
                  <div className="flex justify-between border-t pt-1 font-semibold"><span>Total</span><span>{naira(base + fee)}</span></div>
                </div>
              )}

              <Button className="h-11 w-full rounded-full bg-teal-600 text-white hover:bg-teal-700" disabled={!canPay || buy.isPending} onClick={onBuy}>
                {buy.isPending ? 'Processing…' : `Pay ${canPay && base ? naira(base + fee) : ''}`}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
      {dialog}
    </div>
  );
}