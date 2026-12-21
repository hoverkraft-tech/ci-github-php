# Development

Open the repository in a dev container to install the locked dependencies automatically.
For a local checkout, install Git, Make, Node.js 24 or newer, npm, PHP 8.4.1
or newer, Composer and Docker. Run `make setup` before the first test.

## Local checks

| Command                                    | Purpose                                                                             |
| ------------------------------------------ | ----------------------------------------------------------------------------------- |
| `make test`                                | Run the PHP version resolver and JavaScript test suites.                            |
| `npm --prefix actions/test run test:watch` | Watch one package while editing it.                                                 |
| `make lint-fixture test-fixture`           | Validate Composer metadata and platform requirements, then run PHPStan and PHPUnit. |
| `make lint`                                | Run the shared Super-Linter image, including the PHP validators.                    |
| `make ci`                                  | Install dependencies, audit, run the tests and lint.                                |

Use `make deps-update` to refresh npm and Composer lockfiles. Run `make deps-audit`
to check them for advisories. Setup disables installation scripts and Composer plugins.
PHPStan and Psalm use the resolver's Composer autoloader through `.github/linters/`.

## Testing an action

Keep each action standalone. Put its tests and package manifest under `actions/<name>`.
Keep orchestration in the composite action. Load its JavaScript from the action's
own `src/` directory using `github.action_path`. Test those modules directly with
adjacent `*.test.cjs` files, `node:test`, `describe` and `it`. The Node.js CI workflow
collects coverage from these modules. For actions named `test`, set Node's coverage
exclusion to `**/*.test.cjs` because its default skips the entire action directory.
Workflow tests in `tests/workflows` execute inline scripts and report test results only.
The release suites check preparation and publication separately without creating a tag or release.

Register JavaScript packages in the Node.js matrix in `.github/workflows/__checks.yml`.
Set `coverage: true` on entries that test JavaScript source files.
The repository runs dependency review and JavaScript CodeQL once. The PHP workflow
runs Composer validation and PHPUnit on `actions/get-php-versions`. To run just the
resolver tests locally, use `composer --working-dir=actions/get-php-versions test`.

The resolver uses `composer/semver` inside a Docker image. Its unit tests use a fixed
catalog in `tests/ComposerConstraints.json` under the action directory. Integration
tests check the live PHP.net catalog, local Docker usage and workspace boundaries.

Give each action a dedicated `__test-action-*.yml` workflow. Use `Arrange -`,
`Act -` and `Assert -` step names. Run necessary `Cleanup -` steps even on failure.
Use hosted runners for behavior that requires GitHub, Docker or a real PHP setup.

## Composer and reporting

The Composer fixture exercises automatic PHP discovery and the `test` and `phpstan`
scripts. The actions add the reporting flags for known tools. Custom `test:ci` and
`lint:ci` scripts receive a fresh report directory and control their own arguments.

Lint and test integration cases download the reports and check filenames, contents,
validation errors and exclusion of private files. Expected failures are cleaned up
before `__shared-ci.yml` publishes one combined report. The separate `CI complete`
job checks the outcome of the checks and publication.

## Documentation

Edit action metadata and workflow comments, then run `make docs`. CI Dokumentor
generates the catalog and component guides. Set `GITHUB_TOKEN` when GitHub limits
anonymous access. The shared release workflow regenerates references for the release.
