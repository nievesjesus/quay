# Quay — developer Makefile
# Run `make help` to see available targets.

SHELL := /bin/bash
.DEFAULT_GOAL := help

# Detect a reasonable Chrome command per OS
UNAME_S := $(shell uname -s)
ifeq ($(UNAME_S),Darwin)
  OPEN := open -a "Google Chrome"
else ifeq ($(UNAME_S),Linux)
  OPEN := xdg-open
else
  OPEN := start
endif

# ANSI colors for pretty help
CYAN  := \033[36m
BOLD  := \033[1m
RESET := \033[0m

.PHONY: help install dev build zip typecheck preview clean reinstall open lint check version

help: ## Show this help
	@printf "$(BOLD)Quay — dev targets$(RESET)\n\n"
	@awk 'BEGIN {FS = ":.*?## "} \
	  /^[a-zA-Z_-]+:.*?## / { printf "  $(CYAN)%-12s$(RESET) %s\n", $$1, $$2 }' \
	  $(MAKEFILE_LIST)
	@printf "\nQuick start:  $(BOLD)make install && make build$(RESET)\n"
	@printf "Then load $(BOLD)dist/$(RESET) as an unpacked extension in chrome://extensions\n"

install: ## Install npm dependencies
	npm install

dev: ## Start Vite dev server with HMR
	npm run dev

build: ## Production build → dist/
	npm run build

zip: ## Build and create quay.zip for distribution
	npm run zip

typecheck: ## Run TypeScript type check (no emit)
	npx tsc --noEmit

preview: ## Serve the built extension locally (for debugging built assets)
	npm run preview

clean: ## Remove dist/, node_modules/, quay.zip
	rm -rf dist node_modules quay.zip .vite

reinstall: clean install ## Clean + install

lint: typecheck build ## Quick pre-commit check (type-check + build)

check: typecheck ## Alias of typecheck

open: ## Open chrome://extensions in Chrome
	@$(OPEN) "chrome://extensions" || echo "Open chrome://extensions manually"

version: ## Print toolchain versions
	@echo "Node:   $$(node -v)"
	@echo "npm:    $$(npm -v)"
	@if command -v chrome >/dev/null; then echo "Chrome: $$(chrome --version)"; fi
