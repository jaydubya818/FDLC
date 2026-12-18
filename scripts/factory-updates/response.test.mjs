import assert from "node:assert/strict";
import test from "node:test";
import { vercelResponse } from "./response.mjs";

test("empty successful Vercel acknowledgements continue to live checks", async () => {
  for (const path of ["/promote", "/rollback"]) {
    for (const status of [200, 201, 202, 204]) {
      await vercelResponse(new Response(null, { status }), "POST", path);
    }
    await vercelResponse(Response.json({accepted:true}), "POST", path);
    await assert.rejects(vercelResponse(new Response(null, { status:403 }), "POST", path), /403/);
  }
});

test("Vercel reads still require successful, valid JSON", async () => {
  const read = response => vercelResponse(response,"GET","/deployment");
  assert.deepEqual(await read(Response.json({ready:true})), {ready:true});
  await assert.rejects(read(new Response(null)), SyntaxError);
  await assert.rejects(read(new Response(null,{status:500})), /500/);
});
