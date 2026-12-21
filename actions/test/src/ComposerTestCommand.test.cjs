const assert = require("node:assert/strict");
const { join } = require("node:path");
const { describe, it } = require("node:test");
const { ComposerTestCommand } = require("./ComposerTestCommand.cjs");

describe("ComposerTestCommand", () => {
  for (const coverage of [true, false]) {
    it(`collects JUnit with coverage ${coverage ? "enabled" : "disabled"}`, () => {
      // Arrange
      const scripts = {
        test: "./vendor/bin/phpunit --configuration phpunit.xml",
      };
      const directory = "test reports";

      // Act
      const args = ComposerTestCommand.create({
        scripts,
        command: "auto",
        directory,
        coverage,
      });

      // Assert
      assert.deepEqual(args.slice(-4), [
        "test",
        "--",
        `--log-junit=${join(directory, "junit.xml")}`,
        coverage
          ? `--coverage-cobertura=${join(directory, "cobertura.xml")}`
          : "--no-coverage",
      ]);
    });
  }

  it("uses test:ci automatically but respects an explicit test command", () => {
    const scripts = { test: "@php custom.php", "test:ci": "phpunit" };

    const automatic = ComposerTestCommand.create({ scripts, command: "auto" });
    const explicit = ComposerTestCommand.create({ scripts, command: "test" });

    const prefix = ["--no-interaction", "run-script", "--timeout=0"];
    assert.deepEqual(automatic, [...prefix, "test:ci"]);
    assert.deepEqual(explicit, [...prefix, "test"]);
  });

  it("rejects a project with no test script before invoking Composer", () => {
    assert.throws(
      () => ComposerTestCommand.create({ command: "auto" }),
      /Declare a Composer test script/,
    );
  });

  it("does not append report arguments to an unknown test engine", () => {
    const scripts = { test: "@php custom.php" };
    assert.throws(
      () => ComposerTestCommand.create({ scripts, command: "auto" }),
      /PHPUnit/,
    );
  });
});
