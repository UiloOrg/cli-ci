Runs the existing check scripts of the current repository in a fixed order and skips missing ones.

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
