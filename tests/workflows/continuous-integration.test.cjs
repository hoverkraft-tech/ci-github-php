const assert = require("node:assert/strict");
const { describe, it } = require("node:test");
const { loadWorkflow, runScript } = require("./load-workflow.cjs");

const { steps } = loadWorkflow("continuous-integration").jobs.configuration;
const config = steps.find((step) => step.id === "config");
const packageConfig = steps.find((step) => step.id === "package-config");

async function configure(options = {}) {
  const env = { VERSIONS: "", LINT: "true", TEST: "true", ...options };
  const outputs = await runScript(config, { env });
  return {
    ...outputs,
    lint: JSON.parse(outputs.lint),
    test: JSON.parse(outputs.test),
  };
}

describe("continuous-integration.yml", () => {
  it("uses automatic Composer scripts and collects coverage by default", async () => {
    const { lint, test } = await configure();

    assert.deepEqual(lint, { command: "auto" });
    assert.deepEqual(test, { command: "auto", coverage: true, cache: "" });
  });

  it("uses the highest numeric runtime even for an unsorted matrix", async () => {
    // Arrange
    const options = {
      VERSIONS: '["8.5.10", "8.5.9", "8.2"]',
      LINT: '{"command":"lint:custom"}',
      TEST: '{"command":"test:custom","coverage":false,"cache":".cache"}',
    };

    // Act
    const result = await configure(options);

    // Assert
    assert.equal(result["primary-version"], "8.5.10");
    assert.equal(result.lint.command, "lint:custom");
    assert.deepEqual(result.test, {
      command: "test:custom",
      coverage: false,
      cache: ".cache",
    });
  });

  it("accepts a named test script without JSON", async () => {
    const { test } = await configure({ TEST: "test:custom" });
    assert.equal(test.command, "test:custom");
  });

  for (const value of ["", "false", "null"]) {
    it(`disables lint and tests for ${JSON.stringify(value)}`, async () => {
      const { lint, test } = await configure({ LINT: value, TEST: value });
      assert.equal(lint, null);
      assert.equal(test, null);
    });
  }

  for (const input of ["LINT", "TEST"]) {
    it(`rejects malformed or unknown ${input} options and invalid commands`, async () => {
      for (const value of [
        "{",
        "[]",
        '{"unknown":true}',
        '{"command":null}',
        '{"command":[]}',
        '{"command":""}',
        "-bad",
      ]) {
        await assert.rejects(
          configure({ [input]: value }),
          new RegExp(input, "i"),
          value,
        );
      }
    });
  }

  it("rejects non-boolean coverage and paths outside a dedicated cache directory", async () => {
    for (const options of [
      { coverage: "false" },
      { coverage: "unknown" },
      { cache: "../vendor" },
      { cache: "/tmp" },
      { cache: "." },
    ]) {
      await assert.rejects(
        configure({ TEST: JSON.stringify(options) }),
        /test\.(coverage|cache)/,
      );
    }
  });

  it("rejects empty, duplicate or invalid runtime matrices", async () => {
    for (const versions of [[], ["8.2", "8.2"], [8.2], ["latest"]]) {
      await assert.rejects(
        configure({ VERSIONS: JSON.stringify(versions) }),
        /php-versions/,
      );
    }
  });
});

describe("Composer package options", () => {
  const parse = (input) =>
    runScript(packageConfig, { env: { PACKAGE_INPUT: input } });

  for (const [enabled, inputs] of [
    [false, ["", "false", "  false  "]],
    [true, ["true", "{}", "  true  "]],
  ]) {
    it(`${enabled ? "enables" : "disables"} the default consumer checks`, async () => {
      for (const input of inputs) {
        assert.deepEqual(await parse(input), { enabled, tests: "" }, input);
      }
    });
  }

  it("preserves multiline commands and shell quoting", async () => {
    // Arrange
    const tests = 'echo "$PACKAGE_NAME"\necho "consumer check"\n';

    // Act
    const result = await parse(JSON.stringify({ tests }));

    // Assert
    assert.deepEqual(result, { enabled: true, tests });
  });

  it("rejects malformed configuration, unknown options and non-string commands", async () => {
    for (const input of ["no", "null", "[]", "0", '"true"', "{"]) {
      await assert.rejects(
        parse(input),
        /package must be true, false, or a JSON object/,
        input,
      );
    }
    await assert.rejects(parse('{"unknown":true}'), /Unknown package options/);
    for (const tests of [true, 1, [], {}, null]) {
      await assert.rejects(
        parse(JSON.stringify({ tests })),
        /package.tests must be a string/,
      );
    }
  });
});
