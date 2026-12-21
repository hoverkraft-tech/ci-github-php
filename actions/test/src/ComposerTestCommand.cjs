const { join } = require("node:path");

const ComposerTestCommand = {
  create({ scripts = {}, command, directory, coverage }) {
    const automatic = command === "auto";
    const script = automatic
      ? scripts["test:ci"]
        ? "test:ci"
        : "test"
      : command;
    if (!/^[\w.][\w.:-]*$/.test(script) || !Object.hasOwn(scripts, script)) {
      throw new Error(
        "Declare a Composer test script or select an existing one with command.",
      );
    }

    const args = ["--no-interaction", "run-script", "--timeout=0", script];
    if (!automatic || script !== "test") return args;

    if (
      typeof scripts.test !== "string" ||
      !/^(?:\.\/)?(?:vendor\/bin\/)?phpunit(?:\s|$)/.test(scripts.test.trim())
    ) {
      throw new Error(
        "Use a PHPUnit test script or provide a custom report-producing command.",
      );
    }
    return [
      ...args,
      "--",
      `--log-junit=${join(directory, "junit.xml")}`,
      coverage
        ? `--coverage-cobertura=${join(directory, "cobertura.xml")}`
        : "--no-coverage",
    ];
  },
};

module.exports = { ComposerTestCommand };
