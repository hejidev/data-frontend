'use client';

import { useQuery } from '@tanstack/react-query';
import { BadgePercent } from 'lucide-react';
import { api } from '@/lib/api';

/** Tells approved resellers their discount is being applied. Shows nothing to everyone else. */
export function ResellerBanner({ kind }: { kind: 'data' | 'airtime' }) {
  const q = useQuery({ queryKey: ['developer'], queryFn: api.developer.get, staleTime: 5 * 60_000 });
  const d = q.data;
  if (!d || d.status !== 'active' || d.discountPercent <= 0) return null;
  return (
    <div className="flex items-center gap-2 rounded-xl border border-teal-500/40 bg-teal-600/10 px-4 py-2.5 text-sm">
      <BadgePercent size={16} className="shrink-0 text-teal-600" />
      {kind === 'data'
        ? `Reseller pricing: the plans below already include your ${d.discountPercent}% discount.`
        : `Reseller pricing: you pay up to ${d.discountPercent}% less than the airtime amount you enter.`}
    </div>
  );
}