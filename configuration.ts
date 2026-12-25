import { generateKeySync } from "node:crypto";
import { compile } from "schema-once";
import schema from "./schemas/configuration.schema.json" with { type: "json" };

const checkConfiguration = compile(schema);

// Leave malformed values intact so the schema can identify the invalid field.
function decimal(value: string | undefined) {
    return value && /^\d+$/.test(value) ? Number(value) : value;
}

export function readConfiguration(env: NodeJS.ProcessEnv) {
    const result = checkConfiguration({
        personalAccessToken: env.PERSONAL_ACCESS_TOKEN,
        owner: env.OWNER,
        repo: env.REPO,
        hookId: decimal(env.HOOK_ID),
        algorithm: env.ALGORITHM,
        key: generateKeySync("hmac", { length: 512 }).export().toString("hex"),
        port: decimal(env.PORT),
        file: env.FILE
    });

    if (!result.ok) {
        const errors = result.errors.map(({ instancePath, message }) =>
            `${instancePath || "configuration"} ${message}`
        );
        throw new Error(`Invalid webhook configuration: ${errors.join(", ")}`);
    }

    return result.value;
}
