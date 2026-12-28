'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 py-24 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-muted-foreground">
        Your money is safe. Please try again. If it keeps happening, contact support
        {error.digest ? ` and quote reference ${error.digest}` : ''}.
      </p>
      <div className="mt-8 flex gap-3">
        <Button className="rounded-full bg-teal-600 text-white hover:bg-teal-700" onClick={reset}>Try again</Button>
        <Button variant="outline" className="rounded-full" onClick={() => (window.location.href = '/')}>Go home</Button>
      </div>
    </div>
  );
}