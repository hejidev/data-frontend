import type { Metadata } from 'next';
import Link from 'next/link';
import { CodeBlock } from '@/components/CodeBlock';
import { getSiteSettings } from '@/lib/server-api';

export async function generateMetadata(): Promise<Metadata> {
  const { siteName } = await getSiteSettings();
  return { title: 'API documentation', description: `Sell data and airtime with the ${siteName} reseller API.` };
}

const APP = (process.env.NEXT_PUBLIC_APP_URL || 'https://your-site.com').replace(/\/+$/, '');
const BASE = `${APP}/api/v1`;

const ERRORS: [string, string, string][] = [
  ['400', 'VALIDATION_ERROR', 'A field is missing or invalid. The message names it.'],
  ['400', 'INVALID_JSON', 'The body is not valid JSON.'],
  ['401', 'INVALID_API_KEY', 'The key is missing, wrong or revoked.'],
  ['402', 'INSUFFICIENT_FUNDS', 'Your wallet balance is too low.'],
  ['403', 'IP_NOT_ALLOWED', 'The request came from an address not on your allowlist.'],
  ['403', 'DAILY_LIMIT_EXCEEDED', 'The purchase would exceed your daily limit.'],
  ['403', 'WALLET_LOCKED / ACCOUNT_NOT_ACTIVE', 'Your wallet or API access is locked. Contact support.'],
  ['404', 'PLAN_NOT_FOUND / ORDER_NOT_FOUND', 'No such plan or order.'],
  ['409', 'REFERENCE_REUSED', 'That reference was already used for a different request.'],
  ['409', 'PLAN_UNAVAILABLE', 'The plan is temporarily unavailable.'],
  ['429', 'RATE_LIMITED', 'More than 120 requests per minute with this key.'],
  ['503', 'MAINTENANCE', 'Purchases are paused. Try again shortly.'],
];

const NODE_VERIFY = `import crypto from 'node:crypto';

export function verifyWebhook(rawBody, headers, secret) {
  const ts = headers['x-timestamp'];
  if (!ts || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false; // reject old or replayed requests
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(\`\${ts}.\${rawBody}\`).digest('hex');
  const got = headers['x-signature'] ?? '';
  return got.length === expected.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}`;

const PHP_VERIFY = `<?php
$secret = 'whsec_...';
$raw = file_get_contents('php://input');          // the RAW body, not decoded JSON
$ts  = $_SERVER['HTTP_X_TIMESTAMP'] ?? '';
$sig = $_SERVER['HTTP_X_SIGNATURE'] ?? '';
$expected = 'sha256=' . hash_hmac('sha256', $ts . '.' . $raw, $secret);
if (abs(time() - (int)$ts) > 300 || !hash_equals($expected, $sig)) { http_response_code(401); exit; }
http_response_code(200); // acknowledge quickly, then process`;

const PY_VERIFY = `import hmac, hashlib, time

def verify_webhook(raw_body: bytes, headers: dict, secret: str) -> bool:
    ts = headers.get("x-timestamp", "")
    if not ts.isdigit() or abs(time.time() - int(ts)) > 300:
        return False
    expected = "sha256=" + hmac.new(secret.encode(), ts.encode() + b"." + raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, headers.get("x-signature", ""))`;

const ENDPOINTS = [
  {
    id: 'balance', title: 'Get your balance', method: 'GET', path: '/balance',
    req: `curl ${BASE}/balance \\\n  -H "Authorization: Bearer YOUR_KEY"`,
    res: `{ "success": true, "data": { "balance": 48250.5, "currency": "NGN" } }`,
  },
  {
    id: 'plans', title: 'List data plans', method: 'GET', path: '/plans?network=MTN',
    note: 'Prices already include your reseller discount. Use the plan id when buying.',
    req: `curl "${BASE}/plans?network=MTN" \\\n  -H "Authorization: Bearer YOUR_KEY"`,
    res: `{ "success": true, "data": [ { "id": "65f1c0…", "network": "MTN", "name": "1GB Monthly", "dataSize": "1GB", "price": 270 } ] }`,
  },
  {
    id: 'data', title: 'Buy data', method: 'POST', path: '/data',
    note: 'Send a unique reference for every purchase. If your request times out, send the same reference again: you get the same order back and are never charged twice.',
    req: `curl -X POST ${BASE}/data \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"planId":"65f1c0…","phone":"08011111111","reference":"order-0002"}'`,
    res: `{\n  "success": true,\n  "status": "delivered",\n  "message": "Delivered.",\n  "replay": false,\n  "data": { "id": "DATA_20261120_AB12", "reference": "order-0002", "type": "data", "network": "MTN",\n           "phone": "08011111111", "amount": 270, "dataSize": "1GB", "status": "delivered" }\n}`,
  },
  {
    id: 'airtime', title: 'Buy airtime', method: 'POST', path: '/airtime',
    note: 'amount is the airtime value in naira (50 to 50,000). You are charged the discounted price.',
    req: `curl -X POST ${BASE}/airtime \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"network":"MTN","phone":"08011111111","amount":100,"reference":"order-0003"}'`,
    res: `{ "success": true, "status": "delivered", "message": "Delivered.", "replay": false, "data": { "id": "AIRTIME_…", "reference": "order-0003", "amount": 98 } }`,
  },
  {
    id: 'electricity', title: 'Buy electricity', method: 'POST', path: '/electricity',
    note: 'Verify first with POST /electricity/verify. Prepaid purchases return the token in data.bill.token. If the DISCO is slow it arrives later in an order.token_ready webhook. You pay the amount plus our service fee (reduced by your discount).',
    req: `curl -X POST ${BASE}/electricity \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"serviceId":"ikeja-electric","meterType":"prepaid","meterNumber":"1111111111111","amount":2000,"phone":"08011111111","reference":"power-0001"}'`,
    res: `{ "success": true, "status": "delivered", "data": { "id": "ELECTRICITY_…", "status": "delivered",\n  "bill": { "service": "Ikeja Electric (IKEDC)", "number": "1111111111111", "token": "1234-5678-9012-3456-7890", "units": "14.7" } } }`,
  },
  {
    id: 'cable', title: 'Buy cable TV or Showmax', method: 'POST', path: '/cable',
    note: 'GET /cable/{dstv|gotv|startimes|showmax}/plans lists packages. DStv and GOtv can renew (subscriptionType "renew") or change package. Startimes and Showmax take a package only. For Showmax, smartcard is the phone number to subscribe, and the voucher code comes back in data.bill.token.',
    req: `curl -X POST ${BASE}/cable \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"serviceId":"dstv","smartcard":"1212121212","subscriptionType":"renew","phone":"08011111111","reference":"tv-0001"}'`,
    res: `{ "success": true, "status": "delivered", "data": { "id": "CABLE_…", "status": "delivered", "bill": { "service": "DStv", "number": "1212121212" } } }`,
  },
  {
    id: 'order', title: 'Check an order', method: 'GET', path: '/orders/{reference}',
    note: 'Use your own reference or our id.',
    req: `curl ${BASE}/orders/order-0003 \\\n  -H "Authorization: Bearer YOUR_KEY"`,
    res: `{ "success": true, "status": "processing", "data": { "id": "AIRTIME_…", "reference": "order-0003", "status": "processing" } }`,
  },
];

const nav = [['intro', 'Introduction'], ['auth', 'Authentication'], ['sandbox', 'Sandbox'], ['status', 'Order statuses'], ...ENDPOINTS.map((e) => [e.id, e.title]), ['webhooks', 'Webhooks'], ['errors', 'Errors'], ['limits', 'Limits']];

export default function DevelopersPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[220px_1fr]">
      <aside className="hidden lg:block">
        <nav className="sticky top-24 space-y-1 text-sm">
          {nav.map(([id, label]) => <a key={id} href={`#${id}`} className="block rounded-lg px-3 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">{label}</a>)}
        </nav>
      </aside>

      <article className="min-w-0 space-y-14">
        <section id="intro" className="space-y-4">
          <span className="text-xs font-semibold uppercase tracking-widest text-teal-700 dark:text-teal-300">Developers</span>
          <h1 className="font-(family-name:--font-display) text-4xl font-bold tracking-tight">Reseller API</h1>
          <p className="text-muted-foreground">Buy data and airtime from your own app. Every request is a simple JSON call. Money moves from your wallet, deliveries are automatic, and failed orders are refunded to your wallet.</p>
          <CodeBlock label="Base URL" code={BASE} />
          <p className="text-sm text-muted-foreground">Want access? <Link href="/user/developer" className="text-teal-600 underline">Apply in your dashboard</Link>. You can start building with sandbox keys immediately.</p>
        </section>

        <section id="auth" className="space-y-3">
          <h2 className="text-2xl font-bold">Authentication</h2>
          <p className="text-muted-foreground">Create keys under <em>API & resellers</em> in your dashboard. Send the key in the <code>Authorization</code> header. Keep it on your server and never put it in a mobile app or web page.</p>
          <CodeBlock code={`Authorization: Bearer key_live_xxxxxxxxxxxxxxxxxxxxxxxx`} />
        </section>

        <section id="sandbox" className="space-y-3">
          <h2 className="text-2xl font-bold">Sandbox</h2>
          <p className="text-muted-foreground">Sandbox keys (<code>key_test_…</code>) behave like live keys but move no money and buy nothing. The phone number picks the outcome:</p>
          <ul className="list-disc space-y-1 pl-6 text-sm text-muted-foreground">
            <li><code>08011111111</code> (or any other number): <strong>delivered</strong></li>
            <li><code>08022222222</code>: <strong>failed</strong></li>
            <li><code>08033333333</code>: <strong>processing</strong></li>
          </ul>
        </section>

        <section id="status" className="space-y-3">
          <h2 className="text-2xl font-bold">Order statuses</h2>
          <p className="text-muted-foreground"><code>success: true</code> means your request was understood. The order&apos;s outcome is in <code>status</code>:</p>
          <ul className="list-disc space-y-1 pl-6 text-sm text-muted-foreground">
            <li><code>delivered</code>: the customer received it.</li>
            <li><code>processing</code>: not confirmed yet. <strong>Do not buy again.</strong> It will finish or be refunded automatically, and we tell you by webhook.</li>
            <li><code>failed</code>: not delivered. The amount is back in your wallet.</li>
          </ul>
        </section>

        {ENDPOINTS.map((e) => (
          <section key={e.id} id={e.id} className="space-y-3">
            <h2 className="text-2xl font-bold">{e.title}</h2>
            <p className="font-mono text-sm"><span className="rounded bg-teal-600/15 px-2 py-0.5 text-teal-700 dark:text-teal-300">{e.method}</span> {e.path}</p>
            {e.note && <p className="text-sm text-muted-foreground">{e.note}</p>}
            <CodeBlock label="Request" code={e.req} />
            <CodeBlock label="Response" code={e.res} />
          </section>
        ))}

        <section id="webhooks" className="space-y-4">
          <h2 className="text-2xl font-bold">Webhooks</h2>
          <p className="text-muted-foreground">Set an HTTPS address in your dashboard. We send a <code>POST</code> when an order becomes <code>order.delivered</code>, <code>order.failed</code> or <code>order.reversed</code>. Answer with any <code>2xx</code> status within 10 seconds. Failed deliveries are retried after 1 minute, 5 minutes, 30 minutes, 2 hours and 12 hours.</p>
          <CodeBlock label="Example payload" code={`{\n  "event": "order.delivered",\n  "deliveryId": "65f1…",\n  "createdAt": "2026-11-20T10:15:30.000Z",\n  "data": { "id": "DATA_…", "reference": "order-0002", "status": "delivered", "phone": "08011111111", "amount": 270 }\n}`} />
          <p className="text-sm text-muted-foreground"><strong>Always verify the signature.</strong> Each request carries <code>X-Timestamp</code> and <code>X-Signature</code> (an HMAC-SHA256 of <code>timestamp.rawBody</code> using your signing secret). The same event can arrive more than once, so make your handler safe to repeat.</p>
          <CodeBlock label="Node.js" code={NODE_VERIFY} />
          <CodeBlock label="PHP" code={PHP_VERIFY} />
          <CodeBlock label="Python" code={PY_VERIFY} />
        </section>

        <section id="errors" className="space-y-3">
          <h2 className="text-2xl font-bold">Errors</h2>
          <p className="text-muted-foreground">Errors use the same shape every time:</p>
          <CodeBlock code={`{ "success": false, "code": "INSUFFICIENT_FUNDS", "error": "Your wallet balance is too low for this purchase." }`} />
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-4 py-2">HTTP</th><th className="px-4 py-2">Code</th><th className="px-4 py-2">Meaning</th></tr></thead>
              <tbody>{ERRORS.map(([h, c, m]) => <tr key={c} className="border-t"><td className="px-4 py-2 font-mono">{h}</td><td className="px-4 py-2 font-mono text-xs">{c}</td><td className="px-4 py-2 text-muted-foreground">{m}</td></tr>)}</tbody>
            </table>
          </div>
        </section>

        <section id="limits" className="space-y-3">
          <h2 className="text-2xl font-bold">Limits</h2>
          <ul className="list-disc space-y-1 pl-6 text-sm text-muted-foreground">
            <li>120 requests per minute per key.</li>
            <li>A daily spending limit per reseller (shown in your dashboard), resetting at midnight Nigerian time.</li>
            <li>Airtime: ₦50 to ₦50,000 per request.</li>
            <li>Optional IP allowlist for live keys.</li>
          </ul>
        </section>
      </article>
    </div>
  );
}