import { z } from "zod";

const checkoutBody = z.object({
  email: z.string().email(),
  orderId: z.string().min(1),
  captchaToken: z.string().min(1),
  amount: z.number().nonnegative()
});

type Envelope = { ok: boolean; data?: unknown; error?: { code?: string; message?: string }; metadata?: unknown };

async function verifyCaptcha(token: string): Promise<void> {
  const key = process.env.INFRAI_API_KEY;
  if (!key) throw new Error("INFRAI_API_KEY is required");
  const widgetRecordId = process.env.WIDGET_RECORD_ID;
  if (!widgetRecordId) throw new Error("WIDGET_RECORD_ID is required");
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch("https://api.infrai.cc/v1/captcha/verify", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ widget_record_id: widgetRecordId, token, vendor: "turnstile", action: "checkout_signin", score_threshold: 0.5 })
    });
    const envelope = await response.json() as Envelope;
    if (!envelope.ok) {
      if (response.status === 429 && attempt < 2) {
        const retryAfter = Number(response.headers.get("retry-after") ?? "1");
        await new Promise((resolve) => setTimeout(resolve, Math.max(1, retryAfter) * 100));
        continue;
      }
      const code = envelope.error?.code ?? "CAPTCHA_REJECTED";
      throw new Error(`${code}: ${envelope.error?.message ?? "captcha rejected"}`);
    }
    return;
  }
  throw new Error("captcha request could not be completed");
}

export function makeMagicLink(email: string, orderId: string, now = Date.now()): string {
  const expires = now + 15 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ email, orderId, expires })).toString("base64url");
  return `http://localhost:3000/sign-in/magic?token=${payload}`;
}

export function readMagicLink(link: string, now = Date.now()): { email: string; orderId: string } | null {
  try {
    const token = new URL(link).searchParams.get("token");
    if (!token) return null;
    const parsed = JSON.parse(Buffer.from(token, "base64url").toString()) as { email?: string; orderId?: string; expires?: number };
    if (!parsed.email || !parsed.orderId || !parsed.expires || parsed.expires < now) return null;
    return { email: parsed.email, orderId: parsed.orderId };
  } catch { return null; }
}

export async function requestCheckoutSignIn(input: unknown): Promise<{ status: number; body: unknown }> {
  const parsed = checkoutBody.safeParse(input);
  if (!parsed.success) return { status: 400, body: { ok: false, error: { code: "INVALID_ARGUMENT", message: parsed.error.message } } };
  await verifyCaptcha(parsed.data.captchaToken);
  const link = makeMagicLink(parsed.data.email, parsed.data.orderId);
  return { status: 200, body: { ok: true, data: { orderId: parsed.data.orderId, next: "email", magicLink: link } } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const input = { email: "buyer@example.com", orderId: "order_1042", captchaToken: process.env.CAPTCHA_TOKEN ?? "local-token", amount: 129.9 };
  requestCheckoutSignIn(input).then((result) => console.log(JSON.stringify(result, null, 2))).catch((error) => { console.error(error.message); process.exitCode = 1; });
}
