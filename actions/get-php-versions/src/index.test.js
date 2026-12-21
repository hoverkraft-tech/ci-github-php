import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { run, runCli } from "./index.js";

const entrypoint = fileURLToPath(new URL("./index.js", import.meta.url));
let workspace;
beforeEach(async () => {
  workspace = await mkdtemp(join(tmpdir(), "php-action-"));
  await writeFile(
    join(workspace, "composer.json"),
    '{"require":{"php":"~8.2.0"}}',
  );
});
afterEach(async () => rm(workspace, { recursive: true, force: true }));

describe("get-php-versions action", () => {
  it("publishes both outputs from the real resolver using the default directory", async (t) => {
    // Arrange
    t.mock.method(globalThis, "fetch", async (url) =>
      Response.json(
        url.includes("&version=")
          ? { "8.2.1": {}, "8.2.10": {}, "8.3.0": {} }
          : { 8: {} },
      ),
    );
    const outputs = {};

    // Act
    await run({
      workspace,
      core: {
        getInput: (name) => {
          assert.equal(name, "working-directory");
          return "";
        },
        setOutput: (name, value) => {
          outputs[name] = value;
        },
        setFailed: assert.fail,
      },
    });

    // Assert
    assert.deepEqual(outputs, {
      "php-versions": ["8.2.10"],
      "php-version": "8.2.10",
    });
  });

  it("fails with no outputs when the input is outside the workspace", async () => {
    // Arrange
    const failures = [];

    // Act
    await run({
      workspace,
      core: {
        getInput: () => "..",
        setOutput: assert.fail,
        setFailed: (message) => failures.push(message),
      },
    });

    // Assert
    assert.equal(failures.length, 1);
    assert.match(failures[0], /inside GITHUB_WORKSPACE/);
  });

  it("executes the native action entry point and reports failures through core", async () => {
    // Arrange
    const output = join(workspace, "outputs");
    await writeFile(output, "");

    // Act
    const result = spawnSync(process.execPath, [entrypoint], {
      env: {
        ...process.env,
        GITHUB_WORKSPACE: workspace,
        GITHUB_OUTPUT: output,
        "INPUT_WORKING-DIRECTORY": "..",
      },
      encoding: "utf8",
      timeout: 10000,
    });

    // Assert
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stdout, /::error::.*inside GITHUB_WORKSPACE/);
    assert.equal(await readFile(output, "utf8"), "");
  });
});

describe("get-php-versions CLI", () => {
  it("preserves the local JSON and highest-version CLI interfaces", async (t) => {
    // Arrange
    t.mock.method(globalThis, "fetch", async (url) =>
      Response.json(url.includes("&version=") ? { "8.2.10": {} } : { 8: {} }),
    );
    const output = [];
    const stdout = { write: (value) => output.push(value) };

    // Act
    await runCli({ args: [workspace], workspace, stdout });
    await runCli({ args: [workspace, "--latest"], workspace, stdout });

    // Assert
    assert.deepEqual(JSON.parse(output[0]), {
      "php-versions": ["8.2.10"],
      "php-version": "8.2.10",
    });
    assert.equal(output[1], "8.2.10\n");
    for (const args of [
      [],
      [workspace, "--unknown"],
      [workspace, "--latest", "extra"],
    ]) {
      await assert.rejects(runCli({ args, workspace, stdout }), /Usage:/);
    }
  });

  it("executes the CLI entry point and rejects invalid arguments", () => {
    const result = spawnSync(
      process.execPath,
      [entrypoint, workspace, "--unknown"],
      { encoding: "utf8", timeout: 10000 },
    );

    // Assert
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Usage:/);
    assert.equal(result.stdout, "");
  });
});
