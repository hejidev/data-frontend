'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { NETWORKS, detectNetwork } from '@/lib/network-detect';
import { cn } from '@/lib/utils';

const DOT: Record<string, string> = { MTN: 'bg-yellow-400', AIRTEL: 'bg-red-500', GLO: 'bg-green-500', '9MOBILE': 'bg-emerald-700' };

/**
 * Network chips that follow the phone number. If the user taps a network (or a saved number brings its own),
 * auto-detection stops, so a ported number is never "corrected" against the user's wishes.
 */
export function NetworkField({ phone, value, onChange, label = 'Network' }: { phone: string; value: string; onChange: (network: string) => void; label?: string }) {
  const detected = useMemo(() => detectNetwork(phone), [phone]);
  const [manual, setManual] = useState(false);
  const prevValue = useRef(value);

  useEffect(() => {
    const valueChanged = prevValue.current !== value;
    prevValue.current = value;
    if (manual || !detected || value === detected) return;
    if (valueChanged) setManual(true); // someone chose a different network on purpose (e.g. a saved number)
    else onChange(detected); //          the number changed: follow it
  }, [detected, value, manual, onChange]);

  // Clearing the number starts fresh: auto-detection is back on.
  useEffect(() => {
    if (!phone.trim()) setManual(false);
  }, [phone]);

  const detectedLabel = NETWORKS.find((n) => n.id === detected)?.label;
  const typed = phone.replace(/\D/g, '').length >= 4;

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium">{label}</div>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-4 gap-2">
        {NETWORKS.map((n) => {
          const on = value === n.id;
          return (
            <button
              key={n.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => { setManual(true); onChange(n.id); }}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-sm font-medium transition',
                on ? 'border-teal-600 bg-teal-600/10 text-foreground' : 'text-muted-foreground hover:bg-accent'
              )}
            >
              <span className={cn('h-2.5 w-2.5 rounded-full', DOT[n.id])} />
              {n.label}
              {on && detected === n.id && !manual && <Check size={13} className="text-teal-600" />}
            </button>
          );
        })}
      </div>

      {!manual && detected && <p className="text-xs text-teal-700 dark:text-teal-300">Detected {detectedLabel} from the number. Tap another network if it is different.</p>}
      {manual && detected && value !== detected && (
        <p className="text-xs text-amber-700 dark:text-amber-300">
          This number usually belongs to {detectedLabel}. If it was ported to another network, you&apos;re right.{' '}
          <button type="button" className="underline" onClick={() => { setManual(false); onChange(detected); }}>Use {detectedLabel}</button>
        </p>
      )}
      {!detected && typed && <p className="text-xs text-muted-foreground">We couldn&apos;t tell the network from this number. Please choose it above.</p>}
    </div>
  );
}