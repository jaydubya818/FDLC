import assert from "node:assert/strict";

// Successful promotion and rollback may acknowledge the request with an
// empty 2xx response. The alias and public checks establish the outcome.
export async function vercelResponse(res, method, path) {
  assert.ok(res.ok, "Vercel "+method+" "+path+" returned "+res.status);
  if (method === "POST") {
    await res.body?.cancel();
    return;
  }
  return res.json();
}
