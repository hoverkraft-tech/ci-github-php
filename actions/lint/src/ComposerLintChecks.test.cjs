const assert = require("node:assert/strict");
const { describe, it } = require("node:test");
const { ComposerLintChecks } = require("./ComposerLintChecks.cjs");

describe("ComposerLintChecks", () => {
  it("requires one report per selected Composer preset", () => {
    // Arrange
    const scripts = {
      phpstan: "phpstan analyse",
      rector: "rector",
      "php-cs-fixer": "php-cs-fixer fix",
    };

    // Act
    const { checks, reports } = ComposerLintChecks.select(scripts, "auto");

    // Assert
    assert.deepEqual(checks, ["php-cs-fixer", "rector", "phpstan"]);
    assert.deepEqual(reports, [
      { kind: "lint", pattern: "php-cs-fixer.xml" },
      { kind: "lint", pattern: "rector.rdjson", format: "rdjson" },
      { kind: "lint", pattern: "phpstan.xml" },
    ]);
  });

  it("gives a console lint script precedence without requiring a report", () => {
    const scripts = { lint: "@composer validate", phpstan: "phpstan analyse" };

    const { checks, reports } = ComposerLintChecks.select(scripts, "auto");

    assert.deepEqual(checks, ["lint"]);
    assert.deepEqual(reports, [{ kind: "lint", optional: true }]);
  });

  it("requires a report from lint:ci even when lint is also available", () => {
    const scripts = { lint: "@composer validate", "lint:ci": "@php lint.php" };

    const { checks, reports } = ComposerLintChecks.select(scripts, "auto");

    assert.deepEqual(checks, ["lint:ci"]);
    assert.deepEqual(reports, [{ kind: "lint", optional: false }]);
  });

  it("rejects missing scripts instead of falling back to another check", () => {
    assert.throws(
      () => ComposerLintChecks.select({ lint: "@composer validate" }, "other"),
      /existing one/,
    );
  });
});
