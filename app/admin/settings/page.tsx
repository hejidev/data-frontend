'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { ApiError, api } from '@/lib/api';
import { revalidateSite } from '@/app/actions';
import { useSite } from '@/hooks/useSite';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const schema = z.object({
  siteName: z.string().trim().min(2, 'Brand name: at least 2 characters').max(40, 'Brand name: max 40 characters'),
  legalName: z.string().trim().max(120),
  rcNumber: z.string().trim().max(30),
  address: z.string().trim().max(240),
  supportEmail: z.string().trim().email('Enter a valid support email').or(z.literal('')),
  supportPhone: z.string().trim().max(30),
  supportWhatsapp: z.string().trim().regex(/^(\+?\d{8,15})?$/, 'WhatsApp: digits only, e.g. 2348031234567'),
  announcementEnabled: z.boolean(),
  announcementText: z.string().trim().max(200, 'Announcement: max 200 characters'),
  announcementTone: z.enum(['info', 'warning', 'success']),
  announcementLink: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === '' || v.startsWith('/') || v.startsWith('https://'), 'Link: use a path like /pricing or an https:// link'),
});
type Form = z.infer<typeof schema>;

const company: [keyof Form, string, string][] = [
  ['siteName', 'Brand name', 'Shown across the site, emails and page titles'],
  ['legalName', 'Registered company name', 'Used in the Terms, Privacy and Refund pages'],
  ['rcNumber', 'CAC registration number', 'Optional, e.g. RC 1234567'],
  ['address', 'Business address', 'Shown on legal pages'],
];
const support: [keyof Form, string, string][] = [
  ['supportEmail', 'Support email', 'Contact page and footer'],
  ['supportPhone', 'Support phone', 'Contact page'],
  ['supportWhatsapp', 'WhatsApp number', 'Adds a floating WhatsApp button. Digits only, e.g. 2348031234567'],
];

const initial: Form = {
  siteName: '', legalName: '', rcNumber: '', address: '', supportEmail: '', supportPhone: '', supportWhatsapp: '',
  announcementEnabled: false, announcementText: '', announcementTone: 'info', announcementLink: '',
};

export default function AdminBrandingPage() {
  const qc = useQueryClient();
  const site = useSite();
  const [form, setForm] = useState<Form>(initial);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm({
      siteName: site.siteName, legalName: site.legalName, rcNumber: site.rcNumber, address: site.address,
      supportEmail: site.supportEmail, supportPhone: site.supportPhone, supportWhatsapp: site.supportWhatsapp,
      announcementEnabled: site.announcementEnabled, announcementText: site.announcementText,
      announcementTone: site.announcementTone, announcementLink: site.announcementLink,
    });
  }, [site]);

  const save = useMutation({
    mutationFn: () => api.admin.updateSettings(form),
    onSuccess: async () => {
      toast.success('Saved. The site updates everywhere.');
      await qc.invalidateQueries({ queryKey: ['site-settings'] });
      await revalidateSite();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed'),
  });

  function submit() {
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid input');
      return;
    }
    setError(null);
    save.mutate();
  }

  const field = (k: keyof Form) => ({
    value: form[k] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value })),
  });

  const group = (title: string, desc: string, rows: [keyof Form, string, string][]) => (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle><CardDescription>{desc}</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        {rows.map(([k, label, hint]) => (
          <div key={k} className="space-y-1.5">
            <Label>{label}</Label>
            <Input {...field(k)} />
            <p className="text-xs text-muted-foreground">{hint}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">Branding & support</h1>
        <p className="text-muted-foreground">These details appear on the website, emails and legal pages.</p>
      </div>

      {group('Company', 'Who you are.', company)}
      {group('Support channels', 'How customers reach you.', support)}

      <Card>
        <CardHeader>
          <CardTitle>Site announcement</CardTitle>
          <CardDescription>A banner across the top of every page. Use it for network problems, price changes or promotions. Customers can dismiss it.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.announcementEnabled} onChange={(e) => setForm((f) => ({ ...f, announcementEnabled: e.target.checked }))} />
            Show the announcement
          </label>
          <div className="space-y-1.5">
            <Label>Message (max 200 characters)</Label>
            <Input {...field('announcementText')} placeholder="e.g. MTN data is slow right now. We're on it." />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Style</Label>
              <select
                value={form.announcementTone}
                onChange={(e) => setForm((f) => ({ ...f, announcementTone: e.target.value as Form['announcementTone'] }))}
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="info">Info (blue)</option>
                <option value="warning">Warning (amber)</option>
                <option value="success">Good news (green)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Link (optional)</Label>
              <Input {...field('announcementLink')} placeholder="/pricing" />
            </div>
          </div>
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button className="bg-teal-600 text-white hover:bg-teal-700" disabled={save.isPending} onClick={submit}>
        {save.isPending ? 'Saving…' : 'Save changes'}
      </Button>
    </div>
  );
}