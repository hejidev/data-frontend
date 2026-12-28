'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError, api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { revalidateSite } from '@/app/actions';

export default function SettingsPage() {
  const qc = useQueryClient();
  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: api.admin.settings,
  });
  const [form, setForm] = useState({
    siteName: '',
    supportEmail: '',
    supportPhone: '',
    vtuMode: 'mock',
    maintenanceMode: false,
    minWalletFund: 100,
    maxWalletFund: 500000,
    referralEnabled: false,
    referralRewardNaira: 100,
    referralMinPurchaseNaira: 500,
    referralMaxPerReferrer: 50,
    airtimeCostPercent: 100,
    electricityFeeNaira: 0,
    cableFeeNaira: 0,
    dvaEnabled: false,
    dvaFeeNaira: 0,
    dvaRequireBvn: false,
    dvaMax: 1000
  });

  useEffect(() => {
    if (settingsQuery.data?.settings) {
      const s = settingsQuery.data.settings as any;
      setForm({
        siteName: s.siteName || '',
        supportEmail: s.supportEmail || '',
        supportPhone: s.supportPhone || '',
        vtuMode: s.vtuMode || 'mock',
        maintenanceMode: !!s.maintenanceMode,
        minWalletFund: s.minWalletFund || 100,
        maxWalletFund: s.maxWalletFund || 500000,
        referralEnabled: !!s.referralEnabled,
        referralRewardNaira: s.referralRewardNaira ?? 100,
        referralMinPurchaseNaira: s.referralMinPurchaseNaira ?? 500,
        referralMaxPerReferrer: s.referralMaxPerReferrer ?? 50,
        airtimeCostPercent: s.airtimeCostPercent ?? 100,
        electricityFeeNaira: s.electricityFeeNaira ?? 0,
        cableFeeNaira: s.cableFeeNaira ?? 0,
        dvaEnabled: !!s.dvaEnabled,
        dvaFeeNaira: s.dvaFeeNaira ?? 0,
        dvaRequireBvn: !!s.dvaRequireBvn,
        dvaMax: s.dvaMax ?? 1000
      });
    }
  }, [settingsQuery.data]);

  const save = useMutation({
    mutationFn: () => api.admin.updateSettings(form),
    onSuccess: async () => {
      toast.success('Settings saved');
      qc.invalidateQueries({ queryKey: ['settings'] });
      await qc.invalidateQueries({ queryKey: ['site-settings'] });
      await revalidateSite();
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Failed'),
  });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold">
          Settings
        </h1>
        <p className="text-slate-600">Platform mode, fees bounds, and branding.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Platform</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label>Site name</Label>
            <Input
              value={form.siteName}
              onChange={(e) =>
                setForm((f) => ({ ...f, siteName: e.target.value }))
              }
            />
          </div>
          <div className="space-y-2">
            <Label>Support email</Label>
            <Input
              value={form.supportEmail}
              onChange={(e) =>
                setForm((f) => ({ ...f, supportEmail: e.target.value }))
              }
            />
          </div>
          <div className="space-y-2">
            <Label>Support phone</Label>
            <Input
              value={form.supportPhone}
              onChange={(e) =>
                setForm((f) => ({ ...f, supportPhone: e.target.value }))
              }
            />
          </div>
          <div className="space-y-2">
            <Label>VTU mode</Label>
            <Select
              value={form.vtuMode}
              onValueChange={(vtuMode) => setForm((f) => ({ ...f, vtuMode }))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mock">Mock (sandbox)</SelectItem>
                <SelectItem value="live">Live (VTpass)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Min fund</Label>
              <Input
                type="number"
                value={form.minWalletFund}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    minWalletFund: Number(e.target.value),
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Max fund</Label>
              <Input
                type="number"
                value={form.maxWalletFund}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    maxWalletFund: Number(e.target.value),
                  }))
                }
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.maintenanceMode}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  maintenanceMode: e.target.checked,
                }))
              }
            />
            Maintenance mode
          </label>
          <Button
            className="bg-[#0f766e] hover:bg-[#0d9488]"
            onClick={() => save.mutate()}
            disabled={save.isPending}
          >
            Save settings
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Referral programme</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.referralEnabled} onChange={(e) => setForm((f) => ({ ...f, referralEnabled: e.target.checked }))} />
            Programme active
          </label>
          <div className="grid grid-cols-2 gap-3">
            {([
              ['electricityFeeNaira', 'Electricity service fee (₦)'],
              ['cableFeeNaira', 'Cable TV service fee (₦)'],
            ] as const).map(([k, label]) => (
              <div key={k} className="space-y-2">
                <Label>{label}</Label>
                <Input type="number" min={0} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: Number(e.target.value) }))} />
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Added on top of the bill amount. Leave 0 to charge face value only.</p>
          <div className="grid grid-cols-3 gap-3">
            {([
              ['referralRewardNaira', 'Reward (₦)'],
              ['referralMinPurchaseNaira', 'Min. first purchase (₦)'],
              ['referralMaxPerReferrer', 'Max rewards per person'],
            ] as const).map(([key, label]) => (
              <div key={key} className="space-y-2">
                <Label>{label}</Label>
                <Input type="number" min={0} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: Number(e.target.value) }))} />
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Keep the reward below your profit on the minimum purchase, or each referral loses money.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Profit & referrals</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Airtime cost % (what you pay VTpass per ₦100 sold)</Label>
            <Input type="number" min={50} max={100} step="0.1" value={form.airtimeCostPercent} onChange={(e) => setForm((f) => ({ ...f, airtimeCostPercent: Number(e.target.value) }))} className="max-w-40" />
            <p className="text-xs text-muted-foreground">E.g. 97 means you keep ₦3 profit on every ₦100. Used for profit reports only.</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.referralEnabled} onChange={(e) => setForm((f) => ({ ...f, referralEnabled: e.target.checked }))} />
            Referral programme active
          </label>
          <div className="grid grid-cols-3 gap-3">
            {([
              ['referralRewardNaira', 'Reward (₦)'],
              ['referralMinPurchaseNaira', 'Min. first purchase (₦)'],
              ['referralMaxPerReferrer', 'Max rewards per person'],
            ] as const).map(([key, label]) => (
              <div key={key} className="space-y-2">
                <Label>{label}</Label>
                <Input type="number" min={0} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: Number(e.target.value) }))} />
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Keep the reward below your profit on the minimum purchase, or each referral loses money.</p>
        </CardContent>
      </Card>

      <Card>
  <CardHeader><CardTitle>Bank transfer funding</CardTitle></CardHeader>
  <CardContent className="space-y-4">
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={form.dvaEnabled} onChange={(e) => setForm((f) => ({ ...f, dvaEnabled: e.target.checked }))} />
      Let customers get a personal account number
    </label>
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={form.dvaRequireBvn} onChange={(e) => setForm((f) => ({ ...f, dvaRequireBvn: e.target.checked }))} />
      Ask for BVN and bank account (only if Paystack says your business category requires it)
    </label>
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-2">
        <Label>Fee per transfer (₦)</Label>
        <Input type="number" min={0} max={500} value={form.dvaFeeNaira} onChange={(e) => setForm((f) => ({ ...f, dvaFeeNaira: Number(e.target.value) }))} />
      </div>
      <div className="space-y-2">
        <Label>Account limit</Label>
        <Input type="number" min={1} value={form.dvaMax} onChange={(e) => setForm((f) => ({ ...f, dvaMax: Number(e.target.value) }))} />
      </div>
    </div>
    <p className="text-xs text-muted-foreground">Paystack allows 1,000 accounts by default. Check Paystack&apos;s current pricing for transfers into these accounts, and set the fee to cover it if you want customers to pay it. Leave it at 0 to absorb it.</p>
  </CardContent>
</Card>
    </div>
  );
}
