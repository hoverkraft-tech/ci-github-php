const assert = require("node:assert/strict");
const { describe, it } = require("node:test");
const { loadWorkflow, runScript } = require("./load-workflow.cjs");
const { releaseEvents, invalidTags } = require("./release-cases.cjs");

const { steps } = loadWorkflow("prepare-package-release").jobs.prepare;

function prepare(id, env, context) {
  return runScript(
    steps.find((step) => step.id === id),
    { env, context },
  );
}

describe("prepare-package-release.yml", () => {
  for (const { context, allowed } of releaseEvents) {
    it(`${allowed ? "allows" : "rejects"} ${context.eventName} on ${context.ref}`, async () => {
      const result = prepare("event", {}, context);

      if (allowed) await assert.doesNotReject(result);
      else await assert.rejects(result, /Release preparation requires/);
    });
  }

  for (const tag of ["1.2.3", "v1.2.3"]) {
    it(`preserves ${tag} for planned releases and retries`, async () => {
      // Arrange
      const plan = (ref, planned, changes) =>
        prepare("identity", { TAG: planned, HAS_CHANGES: changes }, { ref });

      // Act
      const ready = await plan("refs/heads/main", tag, "true");
      const unchanged = await plan("refs/heads/main", tag, "false");
      const retry = await plan(`refs/tags/${tag}`, "v9.9.9", "false");

      // Assert
      assert.deepEqual(ready, { "has-changes": true, tag });
      assert.deepEqual(unchanged, { "has-changes": false, tag });
      assert.deepEqual(retry, ready);
    });
  }

  it("rejects unstable and malformed release tags", async () => {
    for (const tag of invalidTags) {
      await assert.rejects(
        prepare(
          "identity",
          { TAG: tag, HAS_CHANGES: "true" },
          { ref: "refs/heads/main" },
        ),
        /stable/,
      );
    }
  });

  for (const [status, published] of [
    ["no-changes", undefined],
    ["ready", false],
    ["released", true],
  ]) {
    it(`returns the expected tag for ${status}`, async () => {
      // Arrange
      const tag = "v1.2.3";
      const env = {
        TAG: tag,
        HAS_CHANGES: String(published !== undefined),
        RELEASES:
          published === undefined ? "" : JSON.stringify([{ tag, published }]),
      };

      // Act
      const result = await prepare("result", env);

      // Assert
      assert.deepEqual(result, { status, tag: status === "ready" ? tag : "" });
    });
  }

  it("rejects missing, mismatched and unverified release states", async () => {
    for (const releases of [
      [],
      [{ tag: "v2.0.0", published: false }],
      [{ tag: "v1.2.3", published: "false" }],
    ]) {
      const env = {
        TAG: "v1.2.3",
        HAS_CHANGES: "true",
        RELEASES: JSON.stringify(releases),
      };
      await assert.rejects(
        prepare("result", env),
        /verified publication state/,
      );
    }
  });
});
