const presets = ["php-cs-fixer", "rector", "phpstan"];

function detect(scripts) {
  const declared = (name) => Object.hasOwn(scripts, name);
  const primary = ["lint:ci", "lint"].find(declared);
  return primary ? [primary] : presets.filter(declared);
}

const ComposerLintChecks = {
  select(scripts = {}, command) {
    const checks = command === "auto" ? detect(scripts) : [command];
    if (
      !checks.length ||
      checks.some(
        (name) =>
          !/^[\w.][\w.:-]*$/.test(name) || !Object.hasOwn(scripts, name),
      )
    ) {
      throw new Error(
        "Declare a Composer lint script or select an existing one with command.",
      );
    }
    const reports = checks
      .filter((name) => name === "php-cs-fixer" || name === "phpstan")
      .map((name) => ({ kind: "lint", pattern: `${name}.xml` }));
    if (!reports.length)
      reports.push({
        kind: "lint",
        optional: ["lint", "rector"].includes(checks[0]),
      });
    return { checks, reports };
  },
};

module.exports = { ComposerLintChecks };
