# CI Orchestrator @uilo/cli-ci

English | [简体中文](https://github.com/UiloOrg/cli-ci/blob/main/README.zh-CN.md)

Runs existing check scripts of a repository in a fixed order and skips missing ones.

**When to use**: Use locally or in CI to run format, lint, type, test and docs checks consistently.

- Category: CLI
- Repository: [UiloOrg/cli-ci](https://github.com/UiloOrg/cli-ci)
- Documentation: [uiloorg.github.io/cli/cli/cli-ci](https://uiloorg.github.io/cli/cli/cli-ci)

## Install

```bash
pnpm add @uilo/cli-ci
```

## Usage

Run from a repository root or a specific package directory:

```bash
pnpm run ci
uilo-ci --root ./packages/demo
```

## Execution rules

- Validate Node, pnpm and `.nvmrc` against `package.json` `engines` / `packageManager` before running steps.
- Run `test:rules` (or the built-in `uilo-agents-md check`) first, then existing scripts in the order `build`, `format:check`, `lint`, `lint:style`, `units:check`, `typecheck`, `test`, `docs:build`, `i18n:check`, `test:docs`, `test:api`, `docs:coverage`.
- A missing core `test` script fails unless `package.json` sets `uilo.ci.allowMissingTest: true`.
- Stop at the first failing step; override the per-step timeout with `UILO_CI_STEP_TIMEOUT_MS`, and pass `--json` for structured logs plus duration and skipped-step summaries.

## Commands

### `uilo-ci`

Uilo repository CI orchestration CLI

**Usage**: `uilo-ci [options]`

| Options      | Type    | Default | Description           |
| ------------ | ------- | ------- | --------------------- |
| `-r, --root` | string  | —       | Repository root       |
| `-l, --lang` | string  | —       | Output language       |
| `-j, --json` | boolean | —       | Output result as JSON |
