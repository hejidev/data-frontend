'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError, api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export default function BroadcastPage() {
  const [form, setForm] = useState({ title: '', body: '', link: '' });
  const audience = useQuery({ queryKey: ['broadcast-audience'], queryFn: api.broadcast.audience });

  const send = useMutation({
    mutationFn: () => api.broadcast.send({ title: form.title.trim(), body: form.body.trim(), link: form.link.trim() || undefined }),
    onSuccess: (r) => {
      toast.success(`Sent to ${r.sent.toLocaleString()} customers`);
      setForm({ title: '', body: '', link: '' });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Failed'),
  });

  const valid = form.title.trim().length >= 3 && form.body.trim().length >= 5;
  const count = audience.data?.count ?? 0;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">Broadcast</h1>
        <p className="text-muted-foreground">Send an in-app notification to every active customer.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New message</CardTitle>
          <CardDescription>
            Goes to {audience.isLoading ? '…' : count.toLocaleString()} customers (approved and not suspended). It appears in their notification bell. You can send up to 5 per hour.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input value={form.title} maxLength={80} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="e.g. New: pay electricity bills" />
          </div>
          <div className="space-y-1.5">
            <Label>Message ({form.body.length}/300)</Label>
            <Textarea rows={4} value={form.body} maxLength={300} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} placeholder="Keep it short and useful." />
          </div>
          <div className="space-y-1.5">
            <Label>Link (optional)</Label>
            <Input value={form.link} onChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))} placeholder="/user/electricity" />
            <p className="text-xs text-muted-foreground">A path inside your site. Tapping the notification opens it.</p>
          </div>

          {valid && (
            <div className="rounded-xl border bg-muted/40 p-4">
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Preview</div>
              <div className="flex gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-600/10 text-teal-600"><Bell size={15} /></span>
                <div>
                  <div className="text-sm font-medium">{form.title}</div>
                  <div className="text-sm text-muted-foreground">{form.body}</div>
                </div>
              </div>
            </div>
          )}

          <Button
            className="w-full bg-teal-600 text-white hover:bg-teal-700"
            disabled={!valid || send.isPending || count === 0}
            onClick={() => confirm(`Send this to ${count.toLocaleString()} customers? This can't be undone.`) && send.mutate()}
          >
            {send.isPending ? 'Sending…' : `Send to ${count.toLocaleString()} customers`}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}