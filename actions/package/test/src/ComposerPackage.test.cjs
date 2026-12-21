const assert = require("node:assert/strict");
const {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { describe, it } = require("node:test");
const { ComposerPackage } = require("./ComposerPackage.cjs");

function archive(t, manifest) {
  const source = mkdtempSync(join(tmpdir(), "composer-archive-"));
  t.after(() => rmSync(source, { recursive: true, force: true }));
  writeFileSync(
    join(source, "composer.json"),
    JSON.stringify({ name: "vendor/library", ...manifest }),
  );
  return source;
}

describe("ComposerPackage", () => {
  it("rejects a subdirectory before it can archive the entire repository", () => {
    assert.throws(
      () => ComposerPackage.assertRepositoryRoot("packages/library/\n"),
      /Git repository root/,
    );
  });

  it("rejects archive entries that escape into a sibling directory", (t) => {
    const source = archive(t, {});
    assert.throws(
      () =>
        ComposerPackage.assertArchiveEntries(
          source,
          "src/\n../consumer/file\n",
        ),
      /inside the package/,
    );
  });

  it("supports multiple PSR directories and a single binary", (t) => {
    // Arrange
    const source = archive(t, {
      autoload: { "psr-4": { "Example\\": [".", "src"] } },
      bin: "example",
    });
    writeFileSync(join(source, "example"), "");
    mkdirSync(join(source, "src"));

    // Act
    const name = ComposerPackage.validate(source);

    // Assert
    assert.equal(name, "vendor/library");
  });

  it("rejects packaged entry points linked outside the archive", (t) => {
    const source = archive(t, { bin: ["example"] });
    symlinkSync("..", join(source, "example"));

    assert.throws(
      () => ComposerPackage.validate(source),
      /must not link outside/,
    );
  });

  for (const [reason, manifest, message] of [
    ["invalid package names", { name: "library" }, /package name/],
    ["hardcoded versions", { version: "1.0.0" }, /Git tags/],
    [
      "missing PSR-0 paths",
      { autoload: { "psr-0": { Example: "missing" } } },
      /Missing packaged entry point: missing/,
    ],
    [
      "escaping file paths",
      { autoload: { files: ["../index.php"] } },
      /inside the package/,
    ],
    ["invalid binary paths", { bin: [42] }, /Invalid packaged/],
  ]) {
    it(`rejects ${reason}`, (t) => {
      const source = archive(t, manifest);
      assert.throws(() => ComposerPackage.validate(source), message);
    });
  }
});
