'use client';

import { useState } from 'react';
import { Copy, Eye, EyeOff, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

export function TokenCard({ token, units, label = 'Your token' }: { token: string; units?: string; label?: string }) {
  const [show, setShow] = useState(true);
  return (
    <div className="rounded-2xl border border-teal-500/40 bg-teal-600/10 p-5 text-center">
      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-teal-700 dark:text-teal-300">
        <Zap size={14} /> {label}
      </div>
      <div className="mt-3 break-all font-mono text-2xl font-bold tracking-wider">
        {show ? token : '•••• •••• •••• •••• ••••'}
      </div>
      {units && <div className="mt-1 text-sm text-muted-foreground">{units} units</div>}
      <div className="mt-4 flex justify-center gap-2">
        <Button size="sm" className="rounded-full bg-teal-600 text-white hover:bg-teal-700" onClick={() => navigator.clipboard.writeText(token.replace(/\s/g, '')).then(() => toast.success('Token copied'))}>
          <Copy size={14} /> Copy
        </Button>
        <Button size="sm" variant="outline" className="rounded-full" onClick={() => setShow((s) => !s)}>
          {show ? <EyeOff size={14} /> : <Eye size={14} />} {show ? 'Hide' : 'Show'}
        </Button>
      </div>
    </div>
  );
}