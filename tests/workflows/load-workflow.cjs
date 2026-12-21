const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { parse } = require("yaml");

function loadWorkflow(name) {
  const file = join(__dirname, "../../.github/workflows", `${name}.yml`);
  return parse(readFileSync(file, "utf8"));
}

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

async function runScript(step, { env, context, require: load = require }) {
  const outputs = {};
  const core = {
    info() {},
    setOutput(key, value) {
      outputs[key] = value;
    },
  };
  const execute = new AsyncFunction(
    "require",
    "core",
    "context",
    "process",
    step.with.script,
  );
  await execute(load, core, context, { env });
  return outputs;
}

module.exports = { loadWorkflow, runScript };
