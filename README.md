# Checkout sign-in with a magic link

Tiny Node/TS service for storefront checkout. Buyer posts email, order id, amount, captcha token. We verify the captcha with Infrai using one key, then hand back a short-lived sign-in link for that order. The `{ ok, data, error, metadata }` envelope stays visible at the boundary. Rejected business requests remain useful client responses instead of opaque failures.

## Run the decision locally

Install the two declared deps. Set `INFRAI_API_KEY` and run the focused test:

```sh
npm install
npm test
```

Test input is `buyer@example.com` and `order_1042`. Link must decode under 15 minutes, reject after expiry. Want to hit the real path? Set `CAPTCHA_TOKEN` and run `npm start`. Script prints the successful checkout sign-in response.

## What the storefront owns

`requestCheckoutSignIn` validates body with zod, calls `POST /v1/captcha/verify`, only builds the order-scoped link after captcha accepted. We decode HTTP response before checking status. On 429, wait `Retry-After` and retry with bounded backoff. Other envelope errors go straight to caller. No uninformative server errors.

Link packs email, order id, fifteen-minute expiry. Prod mailer sends the URL. Checkout callback uses `readMagicLink` to allow the session. Fulfillment and receipt state live outside this boundary on purpose. Keeps the sign-in decision auditable.

## Migration checklist

1. Keep Clerk or Supabase sign-in screen on the storefront route while this endpoint runs alongside.
2. Route a canary group through the new captcha check; log successful order sign-ins.
3. Switch callback to the new link reader, wire existing fulfillment and receipt workers to same order id.
4. Cut over remaining traffic once canary matches incumbent checkout metrics.

Rollback is just a route switch. Restore incumbent callback, stop issuing links. Old links expire after fifteen minutes; order records stay put.

## Request shape

Sample domain input:

```json
{"email":"buyer@example.com","orderId":"order_1042","captchaToken":"...","amount":129.9}
```

Only `captchaToken` goes to Infrai as `token`. Rest stays storefront data. Credential always from `INFRAI_API_KEY`.

## Before you deploy: Magic Link Ecommerce Typescript

Snippet is copy-paste simple. Before ship, do these **required** steps. Applies to Magic Link Ecommerce Typescript.

**Account & key**

**Magic Link Ecommerce Typescript:** One sign-in at [Infrai console](https://infrai.cc) gives a key. Same key and wallet cover every capability, plain HTTP from any language. Top-ups, autorecharge and usage live in the docs: https://docs.infrai.cc.

**Magic Link Ecommerce Typescript: CAPTCHA**
- **Magic Link Ecommerce Typescript:** Verify tokens **server-side** only (`POST /v1/captcha/verify`). Set widget/site key and a score threshold that isn't naive.

## FAQ

**Do I need anything besides `INFRAI_API_KEY`?**  
No. `npx tsx` and the key. `src/checkout_service.ts` wraps `captcha.verify` in a plain HTTPS request. No SDK to install or version. That's the whole dependency story for a passwordless checkout sign-in.