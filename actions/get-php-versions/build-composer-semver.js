import { build } from "esbuild-wasm";

// FIXME: Remove this build step when https://github.com/shyim/composer-semver-ts/pull/1 is released.
// The pinned source archive lacks the compiled entry point shipped by npm.
async function buildComposerSemver() {
  await build({
    entryPoints: ["node_modules/composer-semver/src/index.ts"],
    outfile: "node_modules/composer-semver/dist/index.mjs",
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node24",
  });
}

export { buildComposerSemver as globalSetup };
if (import.meta.main) await buildComposerSemver();
