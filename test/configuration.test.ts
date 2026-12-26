import assert from "node:assert/strict";
import test from "node:test";
import { readConfiguration } from "../configuration.ts";

const env = {
    PERSONAL_ACCESS_TOKEN: "private-test-token",
    OWNER: "example",
    REPO: "project",
    HOOK_ID: "123",
    ALGORITHM: "sha256",
    PORT: "8080",
    FILE: "current task.txt",
};

test("reads both port limits and generates a fresh secret", () => {
    const first = readConfiguration({ ...env, PORT: "1" });
    const second = readConfiguration({ ...env, PORT: "65535" });
    assert.equal(first.port, 1);
    assert.equal(second.port, 65535);
    assert.equal(first.hookId, 123);
    assert.equal(first.file, env.FILE);
    assert.match(first.key, /^[0-9a-f]{128}$/);
    assert.notEqual(first.key, second.key);
});

test("requires every setting even when the value is empty", () => {
    for (const name of Object.keys(env)) {
        for (const value of [undefined, ""]) {
            assert.throws(() => readConfiguration({ ...env, [name]: value }), /Invalid webhook configuration/);
        }
    }
});

test("rejects partial numbers, invalid ports and unsafe hook IDs", () => {
    for (const value of ["0", "-1", "1.5", "1e2", "0x10", "12abc", "  "]) {
        assert.throws(() => readConfiguration({ ...env, PORT: value }), /port/);
        assert.throws(() => readConfiguration({ ...env, HOOK_ID: value }), /hookId/);
    }
    assert.throws(() => readConfiguration({ ...env, PORT: "65536" }), /port/);
    assert.throws(() => readConfiguration({ ...env, HOOK_ID: "9007199254740993" }), /hookId/);
});

test("reports the offending field without including input values", () => {
    assert.throws(() => readConfiguration({ ...env, OWNER: undefined }), /owner is required/);
    assert.throws(() => readConfiguration({ ...env, PORT: "invalid-input" }), (error: Error) => {
        assert.match(error.message, /port/);
        assert.doesNotMatch(error.message, /private-test-token|invalid-input|[0-9a-f]{128}/);
        return true;
    });
});
