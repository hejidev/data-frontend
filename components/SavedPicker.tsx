'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark } from 'lucide-react';
import { api, BeneficiaryDto } from '@/lib/api';
import { Input } from '@/components/ui/input';

/** Tap-to-fill chips for numbers the customer saved before. Renders nothing if there are none. */
export function SavedPicker({ kind, onPick }: { kind: BeneficiaryDto['kind']; onPick: (b: BeneficiaryDto) => void }) {
  const q = useQuery({ queryKey: ['beneficiaries'], queryFn: api.beneficiaries.list, staleTime: 5 * 60_000 });
  const list = (q.data?.beneficiaries ?? []).filter((b) => b.kind === kind).slice(0, 8);
  if (!list.length) return null;
  return (
    <div className="flex flex-wrap gap-2" aria-label="Saved numbers">
      {list.map((b) => (
        <button
          key={b._id}
          type="button"
          onClick={() => onPick(b)}
          className="flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition hover:border-teal-600 hover:bg-teal-600/10"
        >
          <Bookmark size={12} className="text-teal-600" />
          <span className="font-medium">{b.label}</span>
          <span className="text-muted-foreground">···{b.value.slice(-4)}</span>
        </button>
      ))}
    </div>
  );
}

export type SaveState = { on: boolean; label: string };

export function SaveForLater({ state, onChange }: { state: SaveState; onChange: (s: SaveState) => void }) {
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={state.on} onChange={(e) => onChange({ ...state, on: e.target.checked })} />
        Save this for next time
      </label>
      {state.on && (
        <Input
          value={state.label}
          maxLength={40}
          onChange={(e) => onChange({ ...state, label: e.target.value })}
          placeholder="Name it, e.g. Mum, Shop meter"
          className="h-8 text-sm"
        />
      )}
    </div>
  );
}

/** Fire-and-forget: saving a number must never block or break a purchase. */
export function useSaveBeneficiary() {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: api.beneficiaries.save,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['beneficiaries'] }),
  });
  return (payload: Parameters<typeof api.beneficiaries.save>[0]) => m.mutate(payload);
}