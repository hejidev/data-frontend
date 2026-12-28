'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, BillVerification } from '@/lib/api';
import { naira } from '@/lib/format';
import { PHONE_RE } from '@/lib/networks';
import { purchaseErrorToast } from '@/lib/purchase-errors';
import { cn } from '@/lib/utils';
import { useMe } from '@/hooks/useAuth';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { usePinPrompt } from '@/components/PinDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { SaveForLater, SavedPicker, SaveState, useSaveBeneficiary } from '@/components/SavedPicker';


const PRESETS = [1000, 2000, 5000, 10000];

export default function ElectricityPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const idem = useIdempotencyKey();
  const { ask, dialog } = usePinPrompt();
  const { data: me } = useMe();

  const catalog = useQuery({ queryKey: ['bill-catalog'], queryFn: api.bills.catalog, staleTime: 5 * 60_000 });
  const [serviceId, setServiceId] = useState('');
  const [meterType, setMeterType] = useState<'prepaid' | 'postpaid'>('prepaid');
  const [meter, setMeter] = useState('');
  const [amount, setAmount] = useState('2000');
  const [phone, setPhone] = useState('');
  const [verified, setVerified] = useState<{ key: string; data: BillVerification } | null>(null);

  const [save, setSave] = useState<SaveState>({ on: false, label: '' });
  const saveBeneficiary = useSaveBeneficiary();

  useEffect(() => { if (me?.phone && !phone) setPhone(me.phone); }, [me?.phone, phone]);
  useEffect(() => { if (!serviceId && catalog.data) setServiceId(catalog.data.electricity[0]?.id ?? ''); }, [catalog.data, serviceId]);

  const key = `${serviceId}|${meterType}|${meter}`;
  const ok = verified?.key === key && verified.data.valid ? verified.data : null;
  const fee = catalog.data?.fees.electricity ?? 0;
  const value = Number(amount);
  const min = Math.max(catalog.data?.limits.min ?? 500, ok?.minAmount ?? 0);
  const amountOk = Number.isFinite(value) && value >= min && value <= (catalog.data?.limits.max ?? 500000);

  const verify = useMutation({
    mutationFn: () => api.bills.verify({ category: 'electricity', serviceId, billersCode: meter, meterType }),
    onSuccess: (data) => {
      setVerified({ key, data });
      if (!data.valid) toast.error(data.message || 'Could not verify this meter');
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Verification failed'),
  });

  const buy = useMutation({
    mutationFn: (pin: string) =>
      api.bills.buyElectricity({ serviceId, meterType, meterNumber: meter, amount: value, phone }, idem.get(), pin),
    onSuccess: (data) => {
      idem.rotate();
      if (save.on && (data.success || data.pending)) {
        saveBeneficiary({ kind: 'meter', value: meter, label: save.label.trim() || `Meter ${meter.slice(-4)}`, serviceId, meterType });
      }
      if (data.success) toast.success('Payment successful. Your token is on the receipt.');
      else if (data.pending) toast.info('Your payment is being processed. Please don’t pay again.');
      else toast.error(data.message || 'Payment failed — your wallet was refunded');
      ['wallet', 'orders-mine', 'notifications', 'bill-tokens'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      router.push(`/user/orders/${data.order._id}`);
    },
    onError: (e) => purchaseErrorToast(e, router),
  });

  async function onBuy() {
    if (!PHONE_RE.test(phone)) { toast.error('Enter a valid phone number'); return; }
    const pin = await ask();
    if (pin) buy.mutate(pin);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">Buy Electricity</h1>
        <p className="text-muted-foreground">Prepaid tokens and postpaid bills, from your wallet.</p>
      </div>

      <Card>
        <CardHeader><CardTitle>Meter details</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {catalog.isLoading ? (
            <Skeleton className="h-10 rounded-md" />
          ) : (
            <div className="space-y-2">
              <Label>Distribution company</Label>
              <Select value={serviceId} onValueChange={setServiceId}>
                <SelectTrigger><SelectValue placeholder="Choose your DISCO" /></SelectTrigger>
                <SelectContent>
                  {catalog.data?.electricity.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
            {(['prepaid', 'postpaid'] as const).map((t) => (
              <button key={t} onClick={() => setMeterType(t)} className={cn('rounded-full py-2 text-sm font-medium capitalize', meterType === t ? 'bg-teal-600 text-white' : 'text-muted-foreground')}>
                {t}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <Label>Meter number</Label>
            <SavedPicker kind="meter" onPick={(b) => { setMeter(b.value); if (b.serviceId) setServiceId(b.serviceId); if (b.meterType) setMeterType(b.meterType); }} />

            <div className="flex gap-2">
              <Input inputMode="numeric" value={meter} onChange={(e) => setMeter(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 1111111111111" />
              <SaveForLater state={save} onChange={setSave} />
              <Button variant="outline" disabled={meter.length < 6 || !serviceId || verify.isPending} onClick={() => verify.mutate()}>
                {verify.isPending ? <Loader2 size={15} className="animate-spin" /> : 'Verify'}
              </Button>
            </div>
          </div>

          {ok && (
            <div className="flex gap-3 rounded-xl border border-teal-500/40 bg-teal-600/10 p-4 text-sm">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-teal-600" />
              <div>
                <div className="font-semibold">{ok.customerName}</div>
                {ok.address && <div className="text-muted-foreground">{ok.address}</div>}
                <div className="mt-1 text-xs text-muted-foreground">Check the name matches before you pay: payments to the wrong meter can&apos;t be recovered.</div>
              </div>
            </div>
          )}

          {ok && (
            <>
              <div className="space-y-2">
                <Label>Amount (₦)</Label>
                <div className="flex flex-wrap gap-2">
                  {PRESETS.map((a) => (
                    <button key={a} onClick={() => setAmount(String(a))} className={cn('rounded-full border px-3 py-1.5 text-sm', value === a ? 'border-teal-600 bg-teal-600/10' : 'hover:bg-accent')}>
                      {naira(a)}
                    </button>
                  ))}
                </div>
                <Input type="number" min={min} value={amount} onChange={(e) => setAmount(e.target.value)} />
                <p className="text-xs text-muted-foreground">Minimum for this meter: {naira(min)}</p>
              </div>

              <div className="space-y-2">
                <Label>Your phone number (for the token SMS)</Label>
                <Input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.trim())} />
              </div>

              {amountOk && (
                <div className="space-y-1 rounded-xl bg-muted/50 p-4 text-sm">
                  <div className="flex justify-between"><span>Electricity</span><span>{naira(value)}</span></div>
                  {fee > 0 && <div className="flex justify-between"><span>Service fee</span><span>{naira(fee)}</span></div>}
                  <div className="flex justify-between border-t pt-1 font-semibold"><span>Total</span><span>{naira(value + fee)}</span></div>
                </div>
              )}

              <Button className="h-11 w-full rounded-full bg-teal-600 text-white hover:bg-teal-700" disabled={!amountOk || buy.isPending} onClick={onBuy}>
                {buy.isPending ? 'Processing…' : `Pay ${amountOk ? naira(value + fee) : ''}`}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
      {dialog}
    </div>
  );
}