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
const { ComposerDirectories } = require("./ComposerDirectories.cjs");

function project(t) {
  const workspace = mkdtempSync(join(tmpdir(), "composer-project-"));
  t.after(() => rmSync(workspace, { recursive: true, force: true }));
  const root = join(workspace, "project");
  mkdirSync(root);
  writeFileSync(join(root, "composer.json"), "{}");
  return root;
}

describe("ComposerDirectories", () => {
  it("discovers tools only when directories are not specified", (t) => {
    // Arrange
    const root = project(t);
    const tools = join(root, "tools");
    mkdirSync(tools);
    writeFileSync(join(tools, "composer.json"), "{}");

    // Act
    const detected = ComposerDirectories.resolve(root, "");
    const explicit = ComposerDirectories.resolve(root, '["."]');

    // Assert
    assert.deepEqual(detected, [root, tools]);
    assert.deepEqual(explicit, [root]);
  });

  it("rejects the same Composer project selected twice", (t) => {
    const root = project(t);
    assert.throws(
      () => ComposerDirectories.resolve(root, '[".", "./"]'),
      /must be unique/,
    );
  });

  it("rejects an explicit directory outside the project", (t) => {
    const root = project(t);
    assert.throws(
      () => ComposerDirectories.resolve(root, '[".."]'),
      /inside working-directory/,
    );
  });

  it("rejects auto-discovered tools linked outside the project", (t) => {
    const root = project(t);
    writeFileSync(join(root, "..", "composer.json"), "{}");
    symlinkSync("..", join(root, "tools"), "dir");

    assert.throws(
      () => ComposerDirectories.resolve(root, ""),
      /inside working-directory/,
    );
  });

  it("requires a nonempty list of relative directories", (t) => {
    const root = project(t);
    assert.throws(
      () => ComposerDirectories.resolve(root, JSON.stringify([root])),
      /relative directories/,
    );
  });

  it("rejects explicitly selected directories without a manifest", (t) => {
    const root = project(t);
    mkdirSync(join(root, "tools"));
    assert.throws(
      () => ComposerDirectories.resolve(root, '["tools"]'),
      /Missing composer.json in tools/,
    );
  });
});
