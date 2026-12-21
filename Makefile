GIT_COMMON_DIR := $(shell git rev-parse --path-format=absolute --git-common-dir)

.PHONY: help setup deps-audit test test-fixture lint-fixture lint lint-fix docs ci build check-distributions deps-update deps-update-interactive

LINTER_IMAGE := ci-github-php-linter:local
COMPOSER_DIRECTORIES := tests/php-project tests/php-project/tools
TEST_PACKAGES := $(patsubst %/package.json,%,$(wildcard actions/*/package.json actions/package/*/package.json tests/*/package.json))

help: ## Display commands
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "%-24s %s\n", $$1, $$2}'

setup: ## Install locked action and fixture dependencies without hooks or plugins
	@set -e; for directory in $(COMPOSER_DIRECTORIES); do \
		composer --working-dir="$$directory" --no-interaction --no-plugins install --no-scripts --prefer-dist; \
	done
	$(call run_npm_for_packages,ci --ignore-scripts --no-audit --no-fund)

deps-update: ## Update action and fixture dependencies and lockfiles
	@set -e; for directory in $(COMPOSER_DIRECTORIES); do \
		composer --working-dir="$$directory" --no-interaction --no-plugins update --no-scripts --prefer-dist; \
	done
	$(call run_npm_for_packages,update --ignore-scripts)

deps-update-interactive: ## Interactively select fixture dependency updates
	@set -e; for directory in $(COMPOSER_DIRECTORIES); do \
		composer --working-dir="$$directory" --no-plugins update --no-scripts --interactive; \
	done

deps-audit: ## Audit action and fixture dependencies
	@set -e; for directory in $(COMPOSER_DIRECTORIES); do \
		composer --working-dir="$$directory" --no-interaction --no-plugins audit; \
	done
	$(call run_npm_for_packages,audit)

build: ## Rebuild standalone JavaScript action distributions
	$(call run_npm_for_packages,run build --if-present)

check-distributions: build ## Verify committed distributions match their source
	@set -eu; changes="$$(git status --porcelain --untracked-files=all -- ':(glob)actions/**/dist/**')"; \
	if [ -n "$$changes" ]; then \
		printf '%s\n' "$$changes"; \
		echo 'Run make build and commit the generated distributions.' >&2; \
		exit 1; \
	fi

test: ## Run action and workflow tests
	$(call run_npm_for_packages,test)

test-fixture: ## Run the Composer fixture's PHPUnit tests
	composer --working-dir=tests/php-project test

lint-fixture: ## Check Composer metadata, platform requirements and PHP code
	@set -e; for directory in $(COMPOSER_DIRECTORIES); do \
		composer --working-dir="$$directory" --no-plugins validate --strict; \
		composer --working-dir="$$directory" --no-plugins check-platform-reqs; \
	done
	composer --working-dir=tests/php-project phpstan

lint: ## Run the shared Docker linter
	$(call run_linter,)

lint-fix: ## Apply supported formatting fixes
	$(call run_linter,-e FIX_YAML_PRETTIER=true -e FIX_MARKDOWN=true -e FIX_MARKDOWN_PRETTIER=true -e FIX_BIOME_FORMAT=true -e FIX_BIOME_LINT=true)

docs: ## Generate the README catalog and component guides
	docker run --rm --user $(shell id -u):$(shell id -g) \
		-v "$(CURDIR):/workspace" -w /workspace -e GITHUB_TOKEN \
		ghcr.io/hoverkraft-tech/ci-dokumentor/cli:0.7.0 \
		generate --repository github --cicd github-actions \
		--source README.md "actions/**/action.{yml,yaml}" ".github/workflows/!(__*).{yml,yaml}"

ci: ## Run checks without rewriting source
	$(MAKE) setup
	$(MAKE) deps-audit
	$(MAKE) test
	$(MAKE) lint-fixture
	$(MAKE) test-fixture
	$(MAKE) check-distributions
	$(MAKE) lint

define run_npm_for_packages
	@set -eu; \
	for directory in $(TEST_PACKAGES); do \
		npm --prefix "$$directory" $(1); \
	done
endef

define run_linter
	docker build --build-arg UID=$(shell id -u) --build-arg GID=$(shell id -g) --tag $(LINTER_IMAGE) .
	# Super-Linter installs every composer.json it finds, including those in an existing vendor tree.
	@set -eu; mkdir -p .cache; \
	vendor=$$(mktemp -d "$(CURDIR)/.cache/lint.XXXXXXXX"); \
	trap 'rm -rf "$$vendor"' EXIT; \
	for project in $(COMPOSER_DIRECTORIES); do mkdir -p "$$project/vendor" "$$vendor/$$project"; done; \
	docker run --rm \
		-v "$(GIT_COMMON_DIR):$(GIT_COMMON_DIR):ro" -v "$(CURDIR):$(CURDIR)" \
		$(foreach project,$(COMPOSER_DIRECTORIES),-v "$$vendor/$(project):$(CURDIR)/$(project)/vendor") \
		-e DEFAULT_WORKSPACE="$(CURDIR)" -e DEFAULT_BRANCH="$$(git rev-parse --abbrev-ref HEAD)" \
		-e RUN_LOCAL=true -e FILTER_REGEX_INCLUDE="$(filter-out $@,$(MAKECMDGOALS))" \
		-e USE_FIND_ALGORITHM=false -e IGNORE_GITIGNORED_FILES=true $(1) $(LINTER_IMAGE)
endef

# Accept optional file patterns after lint or lint-fix.
ifneq ($(filter lint lint-fix,$(firstword $(MAKECMDGOALS))),)
%:
	@:
endif
