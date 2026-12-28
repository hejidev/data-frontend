'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Zap } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDate, naira } from '@/lib/format';
import { TokenCard } from '@/components/TokenCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function TokensPage() {
  const q = useQuery({ queryKey: ['bill-tokens'], queryFn: api.bills.tokens });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-(family-name:--font-display) text-3xl font-bold">My tokens & vouchers</h1>
        <p className="text-muted-foreground">Every electricity token you&apos;ve bought. They stay here, so you can never lose one.</p>
      </div>

      {q.isLoading && <Skeleton className="h-40 rounded-3xl" />}

      {q.data?.tokens.map((t) => (
        <Card key={t.orderId}>
          <CardContent className="space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-semibold">{t.serviceName}</div>
                <div className="text-sm text-muted-foreground">Meter {t.billersCode}{t.customerName ? ` · ${t.customerName}` : ''}</div>
              </div>
              <div className="text-right text-sm">
                <div className="font-semibold">{naira(t.amount)}</div>
                <div className="text-xs text-muted-foreground">{formatDate(t.createdAt)}</div>
              </div>
            </div>
            {t.token ? (
              <TokenCard token={t.token} units={t.units} label={t.kind === 'voucher' ? 'Your voucher code' : 'Your token'} />
            ) : (
              <p className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
                Payment went through, and the token is still being issued. It will appear here automatically.
              </p>
            )}
            <Button asChild variant="ghost" size="sm" className="rounded-full">
              <Link href={`/user/orders/${t.orderId}`}>View receipt</Link>
            </Button>
          </CardContent>
        </Card>
      ))}

      {!q.isLoading && !q.data?.tokens.length && (
        <Card>
          <CardContent className="flex flex-col items-center p-10 text-center">
            <Zap className="text-teal-600" size={36} />
            <p className="mt-3 text-muted-foreground">No tokens yet.</p>
            <Button asChild className="mt-4 rounded-full bg-teal-600 text-white hover:bg-teal-700"><Link href="/user/electricity">Buy electricity</Link></Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}