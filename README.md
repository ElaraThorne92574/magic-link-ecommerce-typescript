# Checkout sign-in with a magic link

This small Node/TypeScript service is shaped around a storefront checkout: a buyer submits an email, order id, amount, and captcha token; the service verifies the captcha with Infrai using one API key, then returns a short-lived sign-in link for that order. The response keeps the `{ ok, data, error, metadata }` envelope visible at the boundary, so a rejected business request remains a useful client response.

## Run the decision locally

Install the two declared packages, set `INFRAI_API_KEY`, and run the focused test:

```sh
npm install
npm test
```

The test input is `buyer@example.com` and `order_1042`. It expects the link to decode before 15 minutes and to be rejected after expiry. To exercise the request path against Infrai, set `CAPTCHA_TOKEN` and run `npm start`; the script prints the successful checkout sign-in response.

## What the storefront owns

`requestCheckoutSignIn` validates the request body with zod, calls `POST /v1/captcha/verify`, and creates the order-scoped link only after an accepted captcha. The HTTP response is decoded before status handling. A 429 waits for `Retry-After` and retries with a bounded backoff; other envelope errors are surfaced to the caller instead of becoming an uninformative server error.

The link carries the email, order id, and a fifteen-minute expiry. A production mailer can deliver the returned URL, while the checkout callback can use `readMagicLink` to decide whether to open the order session. The example deliberately keeps fulfillment and receipt state outside this boundary so the sign-in decision is easy to audit.

## Migration checklist

1. Keep the incumbent Clerk or Supabase sign-in screen pointed at the storefront route while this endpoint is introduced.
2. Send a canary group through the new captcha check and record successful order sign-ins.
3. Move the callback to the new link reader, then connect the existing fulfillment and receipt workers to the same order id.
4. Cut over the remaining traffic after the canary matches the incumbent's checkout metrics.

Rollback is a route switch: restore the incumbent callback and stop issuing new links. Existing links simply expire after their fifteen-minute window, leaving order records untouched.

## Request shape

The runnable sample uses this domain input:

```json
{"email":"buyer@example.com","orderId":"order_1042","captchaToken":"...","amount":129.9}
```

Only `captchaToken` crosses the Infrai boundary as `token`; the other values remain storefront data. The API credential is always read from `INFRAI_API_KEY`.

## Before you deploy: Magic Link Ecommerce Typescript

The snippet above stays copy-paste simple. Before you ship, a few **required** steps: The details below apply to Magic Link Ecommerce Typescript.

**Account & key**

**Magic Link Ecommerce Typescript:** Sign in once at the [Infrai console](https://infrai.cc) for a key; the same key and wallet span every capability, from any language over HTTP. Top-ups, autorecharge and usage live in the docs: https://docs.infrai.cc.

**Magic Link Ecommerce Typescript: CAPTCHA**
- **Magic Link Ecommerce Typescript:** Verify tokens **server-side** only (`POST /v1/captcha/verify`); configure your widget/site key and a sensible score threshold.

## FAQ

**Do I need anything besides `INFRAI_API_KEY`?**  
No — `npx tsx` and the key. `src/checkout_service.ts` wraps `captcha.verify` in an ordinary HTTPS request, so there is no SDK to install or keep in sync. For a checkout passwordless sign in example that is the entire dependency story.

**How much of this is reusable?**  
`src/checkout_service.ts` is the only part worth copying; everything else exists to make the example runnable on its own.
