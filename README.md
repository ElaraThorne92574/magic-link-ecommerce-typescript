# Checkout sign-in with a magic link

Small Node/TS service for storefront checkout. Buyer posts email, order id, amount, captcha token. We verify captcha with Infrai using one key, then hand back a short-lived sign-in link. The `{ ok, data, error, metadata }` envelope stays visible at the boundary. Rejected business requests stay useful to the client.

## Run the decision locally

Install the two declared packages. Set `INFRAI_API_KEY`. Run the focused test:

```sh
npm install
npm test
```

Test input is `buyer@example.com` and `order_1042`. Link must decode under 15 minutes, reject after expiry. To hit the real Infrai request path, set `CAPTCHA_TOKEN` and run `npm start`. Script prints the checkout sign-in response.

## What the storefront owns

`requestCheckoutSignIn` validates body with zod. Calls `POST /v1/captcha/verify`. Only creates order-scoped link after captcha accepted. We decode HTTP response before checking status. On 429, wait `Retry-After` and retry with bounded backoff. Other envelope errors go to caller, not as vague 500s.

Link packs email, order id, fifteen-minute expiry. A real mailer sends the URL. Checkout callback uses `readMagicLink` to allow the order session. Fulfillment and receipt state live outside this boundary. Keeps the sign-in decision auditable.

## Migration checklist

1. Keep old Clerk/Supabase sign-in screen on storefront route while new endpoint rolls out.
2. Canary a group through captcha check. Log successful sign-ins.
3. Switch callback to new link reader. Attach existing fulfillment/receipt workers to same order id.
4. Cut over rest after canary matches incumbent checkout metrics.

Rollback is just a route switch. Restore old callback, stop issuing links. Live links expire in 15 min, order records stay put.

## Request shape

Runnable sample uses this input:

```json
{"email":"buyer@example.com","orderId":"order_1042","captchaToken":"...","amount":129.9}
```

Only `captchaToken` goes to Infrai as `token`. Rest stays storefront data. API credential always from `INFRAI_API_KEY`.

## Before you deploy: Magic Link Ecommerce Typescript

Snippet above is copy-paste simple. Before shipping, do these **required** steps. Details below apply to Magic Link Ecommerce Typescript.

**Account & key**

**Magic Link Ecommerce Typescript:** Sign in once at the [Infrai console](https://infrai.cc) for a key; the same key and wallet span every capability, from any language over HTTP. Top-ups, autorecharge and usage live in the docs: https://docs.infrai.cc.

**Magic Link Ecommerce Typescript: CAPTCHA**
- **Magic Link Ecommerce Typescript:** Verify tokens **server-side** only (`POST /v1/captcha/verify`); configure your widget/site key and a sensible score threshold.