'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Pause, Play, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ApiError, ScheduledDto, api } from '@/lib/api';
import { lagosToday, naira } from '@/lib/format';
import { purchaseErrorToast } from '@/lib/purchase-errors';
import { cn } from '@/lib/utils';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { usePinPrompt } from '@/components/PinDialog';
import { SavedPicker } from '@/components/SavedPicker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { NetworkField } from '@/components/NetworkField';

const PHONE = /^(0|\+?234)[789][01]\d{8}$/;
const NETWORKS = ['MTN', 'AIRTEL', 'GLO', '9MOBILE'];
const selectCls = 'h-9 w-full rounded-md border bg-background px-3 text-sm';
const LAGOS = 'Africa/Lagos';

const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

function describe(s: ScheduledDto) {
  const d = new Date(s.nextRunAt);
  const at = s.time;
  if (s.frequency === 'once') return `Once, on ${d.toLocaleDateString('en-NG', { timeZone: LAGOS, dateStyle: 'medium' })} at ${at}`;
  if (s.frequency === 'daily') return `Every day at ${at}`;
  if (s.frequency === 'weekly') return `Every ${new Intl.DateTimeFormat('en-NG', { timeZone: LAGOS, weekday: 'long' }).format(d)} at ${at}`;
  return `Every month on the ${ordinal(Number(new Intl.DateTimeFormat('en-GB', { timeZone: LAGOS, day: 'numeric' }).format(d)))} at ${at}`;
}

const RESULT: Record<string, string> = {
  success: 'bg-teal-600/15 text-teal-700 dark:text-teal-300',
  pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  failed: 'bg-destructive/10 text-destructive',
  skipped: 'bg-muted text-muted-foreground',
};

const blank = { kind: 'airtime' as 'airtime' | 'data', network: 'MTN', phone: '', amount: '200', planId: '', frequency: 'weekly' as ScheduledDto['frequency'], startDate: lagosToday(1), time: '08:00', label: '' };

export default function ScheduledPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const idem = useIdempotencyKey();
  const { ask, dialog } = usePinPrompt();
  const [f, setF] = useState(blank);
  const set = <K extends keyof typeof blank>(k: K, v: (typeof blank)[K]) => setF((x) => ({ ...x, [k]: v }));

  const list = useQuery({ queryKey: ['scheduled'], queryFn: api.scheduled.list, refetchInterval: 60_000 });
  const plans = useQuery({ queryKey: ['data-plans', f.network], queryFn: () => api.dataPlans(f.network), enabled: f.kind === 'data', staleTime: 5 * 60_000 });
  const plan = plans.data?.plans.find((p) => p._id === f.planId);
  useEffect(() => { setF((x) => ({ ...x, planId: '' })); }, [f.network, f.kind]);

  const refresh = () => qc.invalidateQueries({ queryKey: ['scheduled'] });
  const create = useMutation({
    mutationFn: (pin: string) =>
      api.scheduled.create(
        {
          kind: f.kind, network: f.network, phone: f.phone.trim(),
          ...(f.kind === 'airtime' ? { amount: Number(f.amount) } : { planId: f.planId }),
          frequency: f.frequency, startDate: f.startDate, time: f.time, label: f.label.trim() || undefined,
        },
        idem.get(),
        pin
      ),
    onSuccess: () => { idem.rotate(); toast.success('Schedule created'); setF({ ...blank, startDate: lagosToday(1) }); refresh(); },
    onError: (e) => purchaseErrorToast(e, router),
  });
  const toggle = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'paused' }) => api.scheduled.setStatus(id, status),
    onSuccess: refresh,
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Failed'),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.scheduled.remove(id),
    onSuccess: () => { toast.success('Deleted'); refresh(); },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Failed'),
  });

  const amountOk = f.kind === 'airtime' ? Number.isInteger(Number(f.amount)) && Number(f.amount) >= 50 && Number(f.amount) <= 20000 : !!plan;
  const ready = PHONE.test(f.phone.trim()) && amountOk && !!f.startDate && !!f.time;

  async function submit() {
    const pin = await ask();
    if (pin) create.mutate(pin);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">Scheduled purchases</h1>
        <p className="text-muted-foreground">Set it once and we buy it for you: weekly data for a parent, daily airtime for a driver, monthly top-ups.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><CalendarClock size={17} className="text-teal-600" /> New schedule</CardTitle>
          <CardDescription>Money is taken from your wallet at the scheduled time. If your balance is too low, that run is skipped and we tell you.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
            {(['airtime', 'data'] as const).map((k) => (
              <button key={k} onClick={() => set('kind', k)} className={cn('rounded-full py-2 text-sm font-medium capitalize', f.kind === k ? 'bg-teal-600 text-white' : 'text-muted-foreground')}>{k}</button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">

            <NetworkField phone={f.phone} value={f.network} onChange={(n) => setF((x) => ({ ...x, network: n }))} />
            {f.kind === 'airtime' ? (
              <div className="space-y-1.5"><Label>Amount (₦50 to ₦20,000)</Label><Input type="number" min={50} max={20000} value={f.amount} onChange={(e) => set('amount', e.target.value)} /></div>
            ) : (
              <div className="space-y-1.5">
                <Label>Data plan</Label>
                <select className={selectCls} value={f.planId} onChange={(e) => set('planId', e.target.value)}>
                  <option value="">{plans.isLoading ? 'Loading…' : 'Choose a plan'}</option>
                  {plans.data?.plans.map((p) => <option key={p._id} value={p._id}>{p.name} · {naira(p.price)}</option>)}
                </select>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Phone number</Label>
            <SavedPicker kind="phone" onPick={(b) => { set('phone', b.value); if (b.network) set('network', b.network); }} />
            <Input inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value.trim())} placeholder="08031234567" />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Repeat</Label>
              <select className={selectCls} value={f.frequency} onChange={(e) => set('frequency', e.target.value as ScheduledDto['frequency'])}>
                <option value="once">Just once</option><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option>
              </select>
            </div>
            <div className="space-y-1.5"><Label>{f.frequency === 'once' ? 'Date' : 'Starting on'}</Label><Input type="date" min={lagosToday(0)} value={f.startDate} onChange={(e) => set('startDate', e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Time (Nigerian time)</Label><Input type="time" value={f.time} onChange={(e) => set('time', e.target.value)} /></div>
          </div>
          {f.frequency === 'monthly' && <p className="text-xs text-muted-foreground">Monthly schedules repeat on the same day each month. Choose a date between the 1st and the 28th.</p>}

          <div className="space-y-1.5"><Label>Name (optional)</Label><Input maxLength={40} value={f.label} onChange={(e) => set('label', e.target.value)} placeholder="e.g. Mum's weekly data" /></div>

          <Button className="h-11 w-full rounded-full bg-teal-600 text-white hover:bg-teal-700" disabled={!ready || create.isPending} onClick={submit}>
            {create.isPending ? 'Saving…' : 'Create schedule'}
          </Button>
          <p className="text-center text-xs text-muted-foreground">You confirm with your PIN once. Purchases then run on their own. Pause or delete any time.</p>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Your schedules</h2>
        {list.isLoading && <Skeleton className="h-28 rounded-2xl" />}
        {(list.data?.schedules ?? []).map((s) => (
          <Card key={s._id} className={cn(s.status !== 'active' && 'opacity-80')}>
            <CardContent className="space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-semibold">{s.label || (s.kind === 'airtime' ? `${naira(s.amount ?? 0)} ${s.network} airtime` : `${s.network} ${s.planName ?? 'data'}`)}</div>
                  <div className="text-sm text-muted-foreground">{s.kind === 'airtime' ? `${naira(s.amount ?? 0)} airtime` : s.planName} → {s.phone}</div>
                  <div className="text-xs text-muted-foreground">{describe(s)}</div>
                </div>
                <Badge variant="secondary" className={cn(s.status === 'active' && 'bg-teal-600/15 text-teal-700 dark:text-teal-300', s.status === 'paused' && 'bg-amber-500/15 text-amber-700 dark:text-amber-300')}>{s.status}</Badge>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {s.status === 'active' ? `Next: ${new Date(s.nextRunAt).toLocaleString('en-NG', { timeZone: LAGOS, dateStyle: 'medium', timeStyle: 'short' })}` : s.status === 'completed' ? 'Finished' : 'Not running'}
                  {s.runCount > 0 && ` · ran ${s.runCount}×`}
                </span>
                {s.lastStatus && (
                  <span className="flex items-center gap-2">
                    <span className={cn('rounded-full px-2 py-0.5 font-medium capitalize', RESULT[s.lastStatus])}>last: {s.lastStatus}</span>
                    {s.lastOrderId && <Link href={`/user/orders/${s.lastOrderId}`} className="text-teal-600 underline">receipt</Link>}
                  </span>
                )}
              </div>
              {s.lastStatus === 'failed' && s.lastMessage && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">{s.lastMessage}</p>}
              <div className="flex gap-2">
                {s.status === 'active' && <Button size="sm" variant="outline" className="rounded-full" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: s._id, status: 'paused' })}><Pause size={14} /> Pause</Button>}
                {s.status === 'paused' && <Button size="sm" className="rounded-full bg-teal-600 text-white hover:bg-teal-700" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: s._id, status: 'active' })}><Play size={14} /> Resume</Button>}
                <Button size="sm" variant="ghost" className="rounded-full text-destructive" disabled={remove.isPending} onClick={() => confirm('Delete this schedule?') && remove.mutate(s._id)}><Trash2 size={14} /> Delete</Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {!list.isLoading && !list.data?.schedules.length && <p className="rounded-2xl border p-8 text-center text-sm text-muted-foreground">No schedules yet.</p>}
      </div>
      {dialog}
    </div>
  );
}