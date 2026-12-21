const { realpathSync, statSync } = require("node:fs");
const { isAbsolute, join, resolve, sep } = require("node:path");

function hasManifest(directory) {
  return statSync(join(directory, "composer.json"), {
    throwIfNoEntry: false,
  })?.isFile();
}

const ComposerDirectories = {
  resolve(root, configured) {
    const directories = configured ? JSON.parse(configured) : ["."];
    if (!configured && hasManifest(join(root, "tools")))
      directories.push("tools");

    if (
      !Array.isArray(directories) ||
      !directories.length ||
      directories.some(
        (value) => typeof value !== "string" || !value || isAbsolute(value),
      )
    ) {
      throw new Error(
        "composer-directories must be a nonempty JSON array of relative directories.",
      );
    }

    const resolved = directories.map((directory) => {
      const absolute = realpathSync(resolve(root, directory));
      if (absolute !== root && !absolute.startsWith(root + sep)) {
        throw new Error(
          "Composer directories must stay inside working-directory.",
        );
      }
      if (!hasManifest(absolute))
        throw new Error(`Missing composer.json in ${directory}`);
      return absolute;
    });

    if (new Set(resolved).size !== resolved.length)
      throw new Error("Composer directories must be unique.");
    return resolved;
  },
};

module.exports = { ComposerDirectories };
