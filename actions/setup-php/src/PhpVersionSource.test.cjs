const assert = require("node:assert/strict");
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { describe, it } = require("node:test");
const { PhpVersionSource } = require("./PhpVersionSource.cjs");

function project(t) {
  const workspace = mkdtempSync(join(tmpdir(), "php-version-"));
  t.after(() => rmSync(workspace, { recursive: true, force: true }));
  const directory = join(workspace, "project");
  mkdirSync(directory);
  return { workspace, directory };
}

describe("PhpVersionSource", () => {
  it("prefers the project version file over the workspace fallback", (t) => {
    // Arrange
    const options = project(t);
    const local = join(options.directory, ".php-version");
    writeFileSync(join(options.workspace, ".php-version"), "8.4");
    writeFileSync(local, "8.5");

    // Act
    const source = PhpVersionSource.resolve(options);

    // Assert
    assert.deepEqual(source, { path: local, discover: false });
  });

  it("uses an explicit version without reading Composer files", (t) => {
    const options = project(t);
    writeFileSync(join(options.directory, "composer.json"), "invalid");

    const source = PhpVersionSource.resolve({ ...options, version: "8.4" });

    assert.equal(source.discover, false);
  });

  for (const [file, manifest] of [
    ["composer.json", { config: { platform: { php: "8.4" } } }],
    ["composer.lock", { "platform-overrides": { php: "8.4" } }],
  ]) {
    it(`lets setup-php use the platform in ${file}`, (t) => {
      const options = project(t);
      writeFileSync(join(options.directory, file), JSON.stringify(manifest));

      const source = PhpVersionSource.resolve(options);

      assert.deepEqual(source, { path: "", discover: false });
    });
  }

  it("discovers a runtime when only a PHP constraint is available", (t) => {
    const options = project(t);
    writeFileSync(
      join(options.directory, "composer.json"),
      '{"require":{"php":"^8.4"}}',
    );

    const source = PhpVersionSource.resolve(options);

    assert.deepEqual(source, { path: "", discover: true });
  });
});
