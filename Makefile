GIT_COMMON_DIR := $(shell git rev-parse --path-format=absolute --git-common-dir)

.PHONY: help setup deps-update deps-update-interactive deps-audit build check-distributions test ci lint lint-fix

COMPOSER_DIRECTORIES := $(patsubst %/composer.json,%,$(shell git ls-files '**/composer.json'))
NPM_DIRECTORIES := $(patsubst %/package.json,%,$(shell git ls-files 'actions/**/package.json' ':!:actions/**/dist/**'))

help: ## Display help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-30s\033[0m %s\n", $$1, $$2}'

setup: ## Install locked action and fixture dependencies without hooks or plugins
	@set -e; for directory in $(COMPOSER_DIRECTORIES); do \
		composer --working-dir="$$directory" --no-interaction --no-plugins install --no-scripts --prefer-dist; \
	done
	@set -e; for directory in $(NPM_DIRECTORIES); do npm --prefix="$$directory" ci --ignore-scripts; done

deps-update: ## Update action and fixture dependencies and lockfiles
	@set -e; for directory in $(COMPOSER_DIRECTORIES); do \
		composer --working-dir="$$directory" --no-interaction --no-plugins update --no-scripts --prefer-dist; \
	done
	@set -e; for directory in $(NPM_DIRECTORIES); do npm --prefix="$$directory" update --ignore-scripts; done

deps-update-interactive: ## Interactively select fixture dependency updates
	@set -e; for directory in $(COMPOSER_DIRECTORIES); do \
		composer --working-dir="$$directory" --no-plugins update --no-scripts --interactive; \
	done

deps-audit: ## Audit action and fixture dependencies
	@set -e; for directory in $(COMPOSER_DIRECTORIES); do \
		composer --working-dir="$$directory" --no-interaction --no-plugins audit; \
	done
	@set -e; for directory in $(NPM_DIRECTORIES); do npm --prefix="$$directory" audit; done

build: ## Rebuild standalone JavaScript action distributions
	@set -e; for directory in $(NPM_DIRECTORIES); do npm --prefix="$$directory" run build; done

check-distributions: build ## Verify committed distributions match their source
	@set -eu; changes="$$(git status --porcelain --untracked-files=all -- ':(glob)actions/**/dist/**')"; \
	if [ -n "$$changes" ]; then \
		printf '%s\n' "$$changes"; \
		echo 'Run make build and commit the generated distributions.' >&2; \
		exit 1; \
	fi

test: ## Run fixture lint and Composer and action tests
	mkdir -p .cache/reports
	CI_REPORTS_DIR="$(CURDIR)/.cache/reports" composer --working-dir=tests/php-project lint:ci
	@set -e; for directory in $(COMPOSER_DIRECTORIES); do \
		if php -r 'exit(isset(json_decode(file_get_contents($$argv[1]), true)["scripts"]["test"]) ? 0 : 1);' "$$directory/composer.json"; then \
			composer --working-dir="$$directory" test; \
		fi; \
	done
	@set -e; for directory in $(NPM_DIRECTORIES); do npm --prefix="$$directory" test; done

ci: ## Install, audit, test and lint without rewriting source files
	$(MAKE) setup
	$(MAKE) deps-audit
	$(MAKE) test
	$(MAKE) check-distributions
	$(MAKE) lint

lint: ## Execute linting
	$(call run_linter,)

lint-fix: ## Execute linting and fix
	$(call run_linter, \
		-e FIX_JSON_PRETTIER=true \
		-e FIX_JAVASCRIPT_PRETTIER=true \
		-e FIX_YAML_PRETTIER=true \
		-e FIX_MARKDOWN=true \
		-e FIX_MARKDOWN_PRETTIER=true \
		-e FIX_NATURAL_LANGUAGE=true)

define run_linter
	DEFAULT_WORKSPACE="$(CURDIR)"; \
	LINTER_IMAGE="ci-github-php-linter:local"; \
	VOLUME="$$DEFAULT_WORKSPACE:$$DEFAULT_WORKSPACE"; \
	DEFAULT_BRANCH="$$(git -C "$$DEFAULT_WORKSPACE" rev-parse --abbrev-ref HEAD 2>/dev/null)"; \
	docker build --platform=linux/amd64 --build-arg UID=$(shell id -u) --build-arg GID=$(shell id -g) --tag $$LINTER_IMAGE .; \
	docker run \
		-v "$(GIT_COMMON_DIR):$(GIT_COMMON_DIR):ro" \
		--platform=linux/amd64 \
		-e RUN_LOCAL=true \
		-e DEFAULT_WORKSPACE="$$DEFAULT_WORKSPACE" \
		-e DEFAULT_BRANCH="$$DEFAULT_BRANCH" \
		-e USE_FIND_ALGORITHM=false \
		-e FILTER_REGEX_INCLUDE="$(filter-out $@,$(MAKECMDGOALS))" \
		-e IGNORE_GITIGNORED_FILES=true \
		$(1) \
		-v $$VOLUME \
		--rm \
		$$LINTER_IMAGE
endef

#############################
# Argument fix workaround
#############################
ifneq ($(filter lint lint-fix,$(firstword $(MAKECMDGOALS))),)
%:
	@:
endif
