'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Code2, KeyRound, Trash2, Webhook } from 'lucide-react';
import { toast } from 'sonner';
import Link from 'next/link';
import { ApiError, api } from '@/lib/api';
import { naira, timeAgo } from '@/lib/format';
import { useSite } from '@/hooks/useSite';
import { cn } from '@/lib/utils';
import { CodeBlock } from '@/components/CodeBlock';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';

const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong');

function Secret({ title, value, onDone }: { title: string; value: string; onDone: () => void }) {
  return (
    <div className="space-y-3 rounded-2xl border-2 border-amber-500/50 bg-amber-500/10 p-4">
      <div className="flex items-start gap-2 text-sm font-medium"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" /> {title}. Copy it now: <strong>you will not be able to see it again.</strong></div>
      <CodeBlock code={value} />
      <Button size="sm" variant="outline" className="rounded-full" onClick={onDone}>I&apos;ve saved it</Button>
    </div>
  );
}

export default function DeveloperPage() {
  const qc = useQueryClient();
  const site = useSite();
  const q = useQuery({ queryKey: ['developer'], queryFn: api.developer.get });
  const deliveries = useQuery({ queryKey: ['developer-deliveries'], queryFn: api.developer.deliveries, enabled: q.data?.status === 'active' });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['developer'] }); qc.invalidateQueries({ queryKey: ['developer-deliveries'] }); };

  const [apply, setApply] = useState({ businessName: '', useCase: '' });
  const [keyForm, setKeyForm] = useState({ name: '', environment: 'sandbox' as 'live' | 'sandbox' });
  const [reveal, setReveal] = useState<{ title: string; value: string } | null>(null);
  const [hook, setHook] = useState('');
  const [ips, setIps] = useState<string | null>(null);

  const doApply = useMutation({ mutationFn: () => api.developer.apply(apply), onSuccess: () => { toast.success('Application sent. We will review it shortly.'); refresh(); }, onError: (e) => toast.error(errMsg(e)) });
  const createKey = useMutation({
    mutationFn: () => api.developer.createKey(keyForm),
    onSuccess: (r) => { setReveal({ title: 'Your API key', value: r.key }); setKeyForm((f) => ({ ...f, name: '' })); refresh(); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const revoke = useMutation({ mutationFn: (id: string) => api.developer.revokeKey(id), onSuccess: () => { toast.success('Key revoked'); refresh(); }, onError: (e) => toast.error(errMsg(e)) });
  const saveHook = useMutation({
    mutationFn: () => api.developer.setWebhook(hook.trim()),
    onSuccess: (r) => { toast.success('Webhook saved'); if (r.secret) setReveal({ title: 'Your webhook signing secret', value: r.secret }); refresh(); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const rotate = useMutation({ mutationFn: api.developer.rotateSecret, onSuccess: (r) => setReveal({ title: 'Your new webhook signing secret', value: r.secret }), onError: (e) => toast.error(errMsg(e)) });
  const removeHook = useMutation({ mutationFn: api.developer.removeWebhook, onSuccess: () => { toast.success('Webhook removed'); setHook(''); refresh(); }, onError: (e) => toast.error(errMsg(e)) });
  const testHook = useMutation({
    mutationFn: api.developer.testWebhook,
    onSuccess: (r) => { r.ok ? toast.success(`Your server answered HTTP ${r.status}`) : toast.error(r.error ?? 'Test failed'); refresh(); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const saveIps = useMutation({
    mutationFn: () => api.developer.setIps((ips ?? '').split(/[\s,]+/).filter(Boolean)),
    onSuccess: () => { toast.success('IP allowlist saved'); setIps(null); refresh(); },
    onError: (e) => toast.error(errMsg(e)),
  });

  const d = q.data;
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const base = `${origin}/api/v1`;

  if (q.isLoading || !d) return <div className="mx-auto max-w-3xl space-y-4"><Skeleton className="h-40 rounded-3xl" /><Skeleton className="h-64 rounded-3xl" /></div>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">API & resellers</h1>
        <p className="text-muted-foreground">Sell {site.siteName} data and airtime from your own app, website or shop.</p>
      </div>

      {reveal && <Secret title={reveal.title} value={reveal.value} onDone={() => setReveal(null)} />}

      {(d.status === 'none' || d.status === 'rejected') && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Code2 size={18} className="text-teal-600" /> Become a reseller</CardTitle>
            <CardDescription>
              Get reseller prices and an API to automate your sales. Tell us about your business. Approved resellers can create live keys. <Link href="/developers" className="text-teal-600 underline">Read the API docs</Link>.
              {d.status === 'rejected' && ' Your previous application was not approved. You can apply again with more detail.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5"><Label>Business or project name</Label><Input value={apply.businessName} onChange={(e) => setApply((a) => ({ ...a, businessName: e.target.value }))} /></div>
            <div className="space-y-1.5">
              <Label>What will you build or sell? ({apply.useCase.length}/500)</Label>
              <Textarea rows={4} maxLength={500} value={apply.useCase} onChange={(e) => setApply((a) => ({ ...a, useCase: e.target.value }))} placeholder="e.g. A mobile app where my customers buy data, about 200 orders a week." />
            </div>
            <Button className="bg-teal-600 text-white hover:bg-teal-700" disabled={doApply.isPending || apply.businessName.trim().length < 2 || apply.useCase.trim().length < 20} onClick={() => doApply.mutate()}>
              {doApply.isPending ? 'Sending…' : 'Apply for API access'}
            </Button>
          </CardContent>
        </Card>
      )}

      {d.status === 'pending' && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <strong>Your application is being reviewed.</strong> You can already create <strong>sandbox</strong> keys below to build and test your integration. Live keys unlock when you&apos;re approved.
        </div>
      )}
      {d.status === 'suspended' && <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm">Your API access is suspended. Please contact support.</div>}

      {['pending', 'active'].includes(d.status) && (
        <>
          {d.status === 'active' && (
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                ['Your discount', `${d.discountPercent}%`, 'off data and airtime prices'],
                ['Today', naira(d.usage.today.spend), `${d.usage.today.orders} orders · ${naira(d.usage.remainingToday)} left`],
                ['This month', naira(d.usage.month.spend), `${d.usage.month.orders} orders`],
              ].map(([l, v, h]) => (
                <Card key={l}><CardHeader className="pb-1"><CardTitle className="text-sm font-normal text-muted-foreground">{l}</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{v}</div><div className="text-xs text-muted-foreground">{h}</div></CardContent></Card>
              ))}
            </div>
          )}

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><KeyRound size={17} className="text-teal-600" /> API keys</CardTitle><CardDescription>Keep keys secret. Anyone with a live key can spend your wallet.</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                {d.keys.map((k) => (
                  <div key={k._id} className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-medium">{k.name} <Badge variant="secondary" className={cn(k.environment === 'live' && 'bg-teal-600/15 text-teal-700 dark:text-teal-300')}>{k.environment}</Badge></div>
                      <div className="font-mono text-xs text-muted-foreground">{k.prefix}…  ·  {k.lastUsedAt ? `used ${timeAgo(k.lastUsedAt)}` : 'never used'}</div>
                    </div>
                    <Button size="icon" variant="ghost" aria-label={`Revoke ${k.name}`} disabled={revoke.isPending} onClick={() => confirm(`Revoke "${k.name}"? Anything using it will stop working immediately.`) && revoke.mutate(k._id)}><Trash2 size={16} /></Button>
                  </div>
                ))}
                {!d.keys.length && <p className="text-sm text-muted-foreground">No keys yet.</p>}
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
                <div className="space-y-1.5"><Label>Key name</Label><Input value={keyForm.name} onChange={(e) => setKeyForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. My shop app" /></div>
                <div className="space-y-1.5">
                  <Label>Type</Label>
                  <select value={keyForm.environment} onChange={(e) => setKeyForm((f) => ({ ...f, environment: e.target.value as 'live' | 'sandbox' }))} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
                    <option value="sandbox">Sandbox (test)</option>
                    <option value="live" disabled={d.status !== 'active'}>Live</option>
                  </select>
                </div>
                <Button className="bg-teal-600 text-white hover:bg-teal-700" disabled={createKey.isPending || keyForm.name.trim().length < 2} onClick={() => createKey.mutate()}>Create key</Button>
              </div>
            </CardContent>
          </Card>

          {d.status === 'active' && (
            <>
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Webhook size={17} className="text-teal-600" /> Webhook</CardTitle><CardDescription>We call this HTTPS address when an order is delivered, fails or is reversed. Failed calls are retried for about 14 hours.</CardDescription></CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-2">
                    <Input value={hook || d.webhook.url || ''} onChange={(e) => setHook(e.target.value)} placeholder="https://yourapp.com/webhooks/orders" />
                    <Button className="bg-teal-600 text-white hover:bg-teal-700" disabled={saveHook.isPending || !(hook || d.webhook.url)} onClick={() => saveHook.mutate()}>Save</Button>
                  </div>
                  {d.webhook.url && (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" className="rounded-full" disabled={testHook.isPending} onClick={() => testHook.mutate()}>Send test event</Button>
                      <Button size="sm" variant="outline" className="rounded-full" disabled={rotate.isPending} onClick={() => confirm('Rotate the signing secret? The old one stops working immediately.') && rotate.mutate()}>Rotate secret</Button>
                      <Button size="sm" variant="ghost" className="rounded-full text-destructive" onClick={() => confirm('Remove the webhook?') && removeHook.mutate()}>Remove</Button>
                    </div>
                  )}
                  {!!deliveries.data?.deliveries.length && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Recent deliveries</div>
                      {deliveries.data.deliveries.map((x) => (
                        <div key={x._id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs">
                          <span className="font-mono">{x.event}</span>
                          <span className="text-muted-foreground">{x.lastError ?? (x.lastStatusCode ? `HTTP ${x.lastStatusCode}` : '')}</span>
                          <Badge variant={x.status === 'failed' ? 'destructive' : 'secondary'}>{x.status}{x.status === 'pending' ? ` · try ${x.attempts}` : ''}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">IP allowlist</CardTitle><CardDescription>Only accept live requests from your servers. Leave empty to allow any address.</CardDescription></CardHeader>
                <CardContent className="space-y-3">
                  <Textarea rows={2} value={ips ?? d.ipAllowlist.join(', ')} onChange={(e) => setIps(e.target.value)} placeholder="203.0.113.10, 203.0.113.11" />
                  <Button variant="outline" className="rounded-full" disabled={ips === null || saveIps.isPending} onClick={() => saveIps.mutate()}>Save allowlist</Button>
                </CardContent>
              </Card>
            </>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base">Quickstart</CardTitle><CardDescription>Replace <code>YOUR_KEY</code> with a key from above. Use a sandbox key first.</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <CodeBlock label="Check your balance" code={`curl ${base}/balance \\\n  -H "Authorization: Bearer YOUR_KEY"`} />
              <CodeBlock label="Buy airtime" code={`curl -X POST ${base}/airtime \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"network":"MTN","phone":"08011111111","amount":100,"reference":"order-0001"}'`} />
              <Button asChild variant="outline" className="rounded-full"><Link href="/developers">Full API documentation</Link></Button>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}