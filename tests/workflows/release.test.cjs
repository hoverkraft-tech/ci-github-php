const assert = require("node:assert/strict");
const { describe, it } = require("node:test");
const { loadWorkflow, runScript } = require("./load-workflow.cjs");
const {
  releaseContext,
  releaseEvents,
  invalidTags,
} = require("./release-cases.cjs");

const { steps } = loadWorkflow("release").jobs.verify;
const source = steps.find((step) => step.id === "source");

function verify({
  context = releaseContext(),
  tag = "v1.2.3",
  manifest = { name: "example/library" },
} = {}) {
  return runScript(source, {
    context,
    env: { TAG: tag },
    require(name) {
      assert.equal(name, "node:fs");
      return { readFileSync: () => JSON.stringify(manifest) };
    },
  });
}

describe("release.yml", () => {
  for (const { context, allowed } of releaseEvents) {
    it(`${allowed ? "allows" : "rejects"} ${context.eventName} on ${context.ref}`, async () => {
      const result = verify({ context });

      if (allowed) await assert.doesNotReject(result);
      else await assert.rejects(result, /Publication requires/);
    });
  }

  it("requires the prepared tag to match a manual retry", async () => {
    // Arrange
    const context = releaseContext("workflow_dispatch", "refs/tags/v1.2.4");

    // Act
    const result = verify({ context, tag: "v1.2.3" });

    // Assert
    await assert.rejects(result, /matching the retry tag/);
  });

  it("rejects unstable and malformed release tags", async () => {
    for (const tag of invalidTags) {
      await assert.rejects(verify({ tag }), /stable/);
    }
  });

  it("requires a public package name and a version derived from the tag", async () => {
    for (const manifest of [
      {},
      { name: "Example/invalid" },
      { name: "example/library", version: "1.2.3" },
    ]) {
      await assert.rejects(verify({ manifest }), /public Composer package/);
    }
  });
});
