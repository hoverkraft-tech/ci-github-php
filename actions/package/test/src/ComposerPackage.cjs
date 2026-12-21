const { existsSync, readFileSync, realpathSync } = require("node:fs");
const { join, resolve, sep } = require("node:path");

function checkPath(source, entry) {
  if (typeof entry !== "string")
    throw new Error("Invalid packaged autoload or binary path.");
  const file = resolve(source, entry);
  if (file !== source && !file.startsWith(source + sep))
    throw new Error("Packaged entry points must stay inside the package.");
  if (!existsSync(file))
    throw new Error(`Missing packaged entry point: ${entry}`);
  const resolved = realpathSync(file);
  if (resolved !== source && !resolved.startsWith(source + sep))
    throw new Error("Packaged entry points must not link outside the package.");
}

const ComposerPackage = {
  assertRepositoryRoot(prefix) {
    if (prefix.trim())
      throw new Error("Composer distributions must use a Git repository root.");
  },

  assertArchiveEntries(source, listing) {
    for (const entry of listing.trimEnd().split(/\r?\n/)) {
      if (!resolve(source, entry).startsWith(source + sep)) {
        throw new Error("Archive entries must stay inside the package.");
      }
    }
  },

  validate(source) {
    const {
      name,
      version,
      autoload = {},
      bin = [],
    } = JSON.parse(readFileSync(join(source, "composer.json"), "utf8"));
    if (
      typeof name !== "string" ||
      !/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/.test(name)
    ) {
      throw new Error("Archive must declare a Composer package name.");
    }
    if (version !== undefined)
      throw new Error("Composer library versions must come from Git tags.");

    const entries = [
      ...Object.values(autoload["psr-4"] || {}).flat(),
      ...Object.values(autoload["psr-0"] || {}).flat(),
      ...(autoload.files || []),
      ...(typeof bin === "string" ? [bin] : bin),
    ];
    for (const entry of entries) checkPath(source, entry);
    return name;
  },
};

module.exports = { ComposerPackage };
