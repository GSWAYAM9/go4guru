import assert from "node:assert/strict";
import test from "node:test";
import { normalizeBetterAuthApiKey } from "./auth-server-config";

test("normalizeBetterAuthApiKey strips quotes, whitespace, and pasted env prefixes", () => {
  assert.equal(normalizeBetterAuthApiKey(undefined), "");
  assert.equal(normalizeBetterAuthApiKey("  ba_live_abc123 \n"), "ba_live_abc123");
  assert.equal(normalizeBetterAuthApiKey('"ba_live_abc123"'), "ba_live_abc123");
  assert.equal(normalizeBetterAuthApiKey("'ba_live_abc123'"), "ba_live_abc123");
  assert.equal(
    normalizeBetterAuthApiKey('BETTER_AUTH_API_KEY="ba_live_abc123"'),
    "ba_live_abc123"
  );
  assert.equal(
    normalizeBetterAuthApiKey(' "ba_key_1" , \'ba_key_2\' '),
    "ba_key_1,ba_key_2"
  );
});
