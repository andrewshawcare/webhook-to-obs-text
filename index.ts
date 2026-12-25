import Fastify from "fastify";
import Ngrok from "ngrok"
import { Octokit } from "@octokit/core"
import { writeFile } from "node:fs/promises"
import type { Output } from "schema-once";
import { StatusCodes, ReasonPhrases } from "http-status-codes";

import { isExpectedSignature } from "./is-expected-signature.ts";
import { readConfiguration } from "./configuration.ts";
import issuesEventSchema from "./schemas/issues-event.schema.json" with { type: "json" };
import webhookHeadersSchema from "./schemas/webhook-headers.schema.json" with { type: "json" };

const configuration = readConfiguration(process.env);

const url = await Ngrok.connect(configuration.port)

const octokit = new Octokit({ auth: configuration.personalAccessToken });

await octokit.request("PATCH /repos/{owner}/{repo}/hooks/{hook_id}", {
    owner: configuration.owner,
    repo: configuration.repo,
    hook_id: configuration.hookId,
    data: JSON.stringify({
        active: true,
        config: {
            content_type: 'json',
            secret: configuration.key,
            url: url
        }
    })
});

const fastify = Fastify({ logger: true });

fastify.post<{
    Body: Output<typeof issuesEventSchema>,
    Headers: Output<typeof webhookHeadersSchema>
}>("/", {
    schema: {
        body: issuesEventSchema,
        headers: webhookHeadersSchema
    }
}, async (request, reply) => {
    if (
        ! isExpectedSignature({
            actualSignature: request.headers["x-hub-signature-256"],
            algorithm: configuration.algorithm,
            key: configuration.key,
            data: JSON.stringify(request.body)
        })
    ) {
        reply.status(StatusCodes.UNAUTHORIZED);
        throw new Error(ReasonPhrases.UNAUTHORIZED);
    }
    
    const issuesEvent = request.body;
    writeFile(configuration.file, issuesEvent.issue.title);
})

fastify.listen({ host: '127.0.0.1', port: configuration.port });

process.on("SIGINT", async (code) => {
    await octokit.request("PATCH /repos/{owner}/{repo}/hooks/{hook_id}", {
        owner: configuration.owner,
        repo: configuration.repo,
        hook_id: configuration.hookId,
        data: JSON.stringify({
            active: false
        })
    })
    process.exit(0);
});