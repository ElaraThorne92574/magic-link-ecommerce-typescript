import assert from "node:assert/strict";
import { makeMagicLink, readMagicLink } from "../src/checkout_service.ts";

const now = 1_700_000_000_000;
const link = makeMagicLink("buyer@example.com", "order_1042", now);
assert.deepEqual(readMagicLink(link, now + 1_000), { email: "buyer@example.com", orderId: "order_1042" });
assert.equal(readMagicLink(link, now + 16 * 60 * 1000), null);
console.log("magic link expiry decision passed");
