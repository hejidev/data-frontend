export type Network = 'MTN' | 'AIRTEL' | 'GLO' | '9MOBILE';

export const NETWORKS: { id: Network; label: string }[] = [
  { id: 'MTN', label: 'MTN' },
  { id: 'AIRTEL', label: 'Airtel' },
  { id: 'GLO', label: 'Glo' },
  { id: '9MOBILE', label: '9mobile' },
];

/**
 * The network a number was ORIGINALLY issued on, by prefix (NCC allocations).
 * Since Mobile Number Portability (2013) a customer can keep their number when switching network,
 * so this is a helpful suggestion, never a guarantee: the user can always choose the network themselves.
 * Prefixes of inactive operators (Ntel 0804, Smile 07020, Multi-Links, Starcomms) are left out on purpose.
 */
const PREFIXES: Record<Network, string[]> = {
  MTN: ['0703', '0706', '0803', '0806', '0810', '0813', '0814', '0816', '0903', '0906', '0913', '0916', '0704', '07025', '07026'],
  AIRTEL: ['0701', '0708', '0802', '0808', '0812', '0901', '0902', '0904', '0907', '0911', '0912'],
  GLO: ['0705', '0805', '0807', '0811', '0815', '0905', '0915'],
  '9MOBILE': ['0809', '0817', '0818', '0908', '0909'],
};

const TABLE: [string, Network][] = (Object.entries(PREFIXES) as [Network, string[]][])
  .flatMap(([net, list]) => list.map((p): [string, Network] => [p, net]))
  .sort((a, b) => b[0].length - a[0].length); // longest prefix first, so 07025 wins over 0702

/** "+234 803 123 4567", "2348031234567", "8031234567" and "0803-123-4567" all become "08031234567". */
export function toLocalNumber(input: string): string {
  let d = input.replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('234')) d = d.slice(3);
  if (d && !d.startsWith('0')) d = `0${d}`;
  return d;
}

/** The suggested network, or null while the number is too short or the prefix is unknown. */
export function detectNetwork(input: string): Network | null {
  const local = toLocalNumber(input);
  if (local.length < 4) return null;
  for (const [prefix, net] of TABLE) if (local.startsWith(prefix)) return net;
  return null;
}