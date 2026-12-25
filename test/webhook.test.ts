import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import body from "../schemas/issues-event.schema.json" with { type: "json" };
import headers from "../schemas/webhook-headers.schema.json" with { type: "json" };

test("Fastify accepts issue assignments and rejects malformed webhook requests", async (t) => {
    const app = Fastify();
    t.after(() => app.close());
    app.post("/", { schema: { body, headers } }, async () => "ok");

    const request = {
        method: "POST",
        url: "/",
        headers: { "x-github-event": "issues", "x-hub-signature-256": "placeholder" },
        payload: { action: "assigned", issue: { title: "Example" } },
    } as const;

    assert.equal((await app.inject(request)).statusCode, 200);
    const missingTitle = { action: "assigned", issue: {} };
    assert.equal((await app.inject({ ...request, payload: missingTitle })).statusCode, 400);
    const missingSignature = { "x-github-event": "issues" };
    assert.equal((await app.inject({ ...request, headers: missingSignature })).statusCode, 400);
});
