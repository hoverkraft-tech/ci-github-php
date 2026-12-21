const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

function readManifest(directory, name) {
  const file = join(directory, name);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
}

const PhpVersionSource = {
  resolve({ directory, workspace, version }) {
    const path =
      [directory, workspace]
        .map((root) => join(root, ".php-version"))
        .find(existsSync) || "";
    if (version || path) return { path, discover: false };

    const platform =
      readManifest(directory, "composer.lock")["platform-overrides"]?.php ||
      readManifest(directory, "composer.json").config?.platform?.php;
    return { path, discover: !platform };
  },
};

module.exports = { PhpVersionSource };
