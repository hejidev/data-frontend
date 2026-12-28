import { toast } from 'sonner';
import { ApiError } from './api';

export function purchaseErrorToast(err: unknown, router: { push: (href: string) => void }) {
  const code = err instanceof ApiError ? (err.data as { code?: string })?.code : undefined;
  if (code === 'PIN_NOT_SET') {
    toast.error('Create a transaction PIN first.', { action: { label: 'Set PIN', onClick: () => router.push('/user/security') } });
  } else if (code === 'INSUFFICIENT_FUNDS') {
    toast.error('Insufficient wallet balance.', { action: { label: 'Fund wallet', onClick: () => router.push('/user/wallet') } });
  } else {
    // The idempotency key is kept on purpose: a retry of this same attempt can never charge twice.
    toast.error(err instanceof ApiError ? err.message : 'Network problem. Check Orders before trying again.');
  }
}