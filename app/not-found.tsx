import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 py-24 text-center">
      <div className="font-(family-name:--font-display) text-7xl font-extrabold text-teal-600">404</div>
      <h1 className="mt-4 text-2xl font-bold">This page doesn&apos;t exist</h1>
      <p className="mt-2 text-muted-foreground">The link may be old or mistyped. Let&apos;s get you back on track.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild className="rounded-full bg-teal-600 text-white hover:bg-teal-700"><Link href="/">Go home</Link></Button>
        <Button asChild variant="outline" className="rounded-full"><Link href="/user/dashboard">My dashboard</Link></Button>
        <Button asChild variant="outline" className="rounded-full"><Link href="/contact">Contact support</Link></Button>
      </div>
    </div>
  );
}