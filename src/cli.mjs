#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCliI18n, loadCliMessages } from '@uilo/cli-i18n';
import { Command } from 'commander';

const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const postBuildSteps = [
  'format:check',
  'lint',
  'lint:style',
  'units:check',
  'typecheck',
  'test',
  'docs:build',
  'i18n:check',
  'test:docs',
  'test:api',
  'docs:coverage',
];
const stepTimeoutMs = Number(process.env.UILO_CI_STEP_TIMEOUT_MS ?? 15 * 60 * 1000);

const rawArgs = process.argv.slice(2);
const localesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'locales');
const i18n = createCliI18n({ messages: loadCliMessages([localesDir]), argv: rawArgs });
const t = (key, params) => i18n.format(key, params);

const parseNodeFloor = (range) => {
  const match = /(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(String(range ?? ''));
  return match ? Number(match[1]) : null;
};

const validateToolchain = (root, pkg) => {
  const errors = [];
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  const nodeRange = pkg.engines?.node;
  if (!nodeRange) {
    errors.push(t('cli.ci.error.missingEngines'));
  } else {
    const minimum = parseNodeFloor(nodeRange);
    if (minimum !== null && nodeMajor < minimum) {
      errors.push(
        t('cli.ci.error.nodeVersion', {
          actual: process.versions.node,
          expected: nodeRange,
        }),
      );
    }
  }

  const packageManager = /^pnpm@([\d.]+)/.exec(pkg.packageManager ?? '');
  if (!packageManager) {
    errors.push(t('cli.ci.error.missingPackageManager'));
  } else {
    let actual = null;
    try {
      actual = execFileSync(pnpm, ['--version'], {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      errors.push(t('cli.ci.error.pnpmUnavailable'));
    }
    if (actual && actual !== packageManager[1]) {
      errors.push(
        t('cli.ci.error.pnpmVersion', {
          actual,
          expected: packageManager[0],
        }),
      );
    }
  }

  const nvmrcFile = path.join(root, '.nvmrc');
  if (fs.existsSync(nvmrcFile)) {
    const desired = fs.readFileSync(nvmrcFile, 'utf8').trim().replace(/^v/, '');
    const desiredMajor = parseNodeFloor(desired);
    if (desiredMajor !== null && desiredMajor !== nodeMajor) {
      errors.push(
        t('cli.ci.error.nvmrcVersion', {
          actual: process.versions.node,
          expected: desired,
        }),
      );
    }
  }
  return errors;
};

const hasPlaywright = (pkg) =>
  Boolean(
    pkg.dependencies?.playwright ||
    pkg.devDependencies?.playwright ||
    pkg.dependencies?.['@playwright/test'] ||
    pkg.devDependencies?.['@playwright/test'] ||
    pkg.scripts?.['test:e2e'],
  );

const hasAgentsMdCli = (pkg) =>
  Boolean(
    pkg.dependencies?.['@uilo/cli-agents-md'] || pkg.devDependencies?.['@uilo/cli-agents-md'],
  );

const run = (options) => {
  const root = path.resolve(options.root || process.cwd());
  const info = (message) => {
    if (!options.json) console.info(message);
  };
  const pkgFile = path.join(root, 'package.json');
  if (!fs.existsSync(pkgFile)) {
    console.error(t('cli.ci.error.missingPackage', { root }));
    process.exitCode = 1;
    return;
  }
  const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
  const started = Date.now();
  const failures = [];
  const executed = [];
  const skipped = [];
  const skip = (step) => {
    skipped.push(step);
    info(t('cli.ci.skip', { step }));
  };
  const fail = (step, message) => {
    failures.push(step);
    console.error(message);
  };
  const runStep = (step, command = pnpm, args = ['run', step]) => {
    info(t('cli.ci.running', { step }));
    const result = spawnSync(command, args, {
      cwd: root,
      stdio: options.json ? ['ignore', process.stderr, process.stderr] : 'inherit',
      timeout: stepTimeoutMs,
      env: { ...process.env, CI: '1', PAGER: 'cat', GIT_TERMINAL_PROMPT: '0' },
    });
    if (result.error?.code === 'ETIMEDOUT') {
      fail(step, t('cli.ci.error.timeout', { step, seconds: stepTimeoutMs / 1000 }));
      return false;
    }
    if (result.error || result.status !== 0) {
      failures.push(step);
      return false;
    }
    executed.push(step);
    return true;
  };

  const toolchainErrors = validateToolchain(root, pkg);
  if (toolchainErrors.length > 0) {
    for (const error of toolchainErrors) console.error(error);
    process.exitCode = 1;
    return;
  }

  const scripts = pkg.scripts ?? {};
  const allowMissingTest = pkg.uilo?.ci?.allowMissingTest === true;
  if (!scripts.test && !allowMissingTest) {
    fail('test', t('cli.ci.error.missingCoreTest'));
    process.exitCode = 1;
    return;
  }

  if (hasPlaywright(pkg)) {
    if (process.env.UILO_SKIP_BROWSER_ENSURE === '1') {
      skipped.push('browser');
      info(t('cli.ci.skip', { step: 'browser' }));
    } else {
      info(t('cli.ci.browser'));
      const browserArgs = ['exec', 'playwright', 'install'];
      if (process.env.CI && process.platform === 'linux') browserArgs.push('--with-deps');
      browserArgs.push('chromium', 'chromium-headless-shell');
      if (!runStep('browser', pnpm, browserArgs)) {
        process.exitCode = 1;
        return;
      }
      executed.pop();
    }
  }

  let stopped = false;
  const execute = (step, command, args) => {
    if (stopped) return;
    if (!runStep(step, command, args)) stopped = true;
  };

  if (scripts['test:rules']) {
    execute('test:rules');
  } else if (hasAgentsMdCli(pkg)) {
    execute('rules', pnpm, ['exec', 'uilo-agents-md', 'check']);
  } else {
    skip('test:rules');
  }

  if (scripts.build) execute('build');
  else skip('build');

  for (const step of postBuildSteps) {
    if (stopped) break;
    if (!scripts[step]) {
      if (step === 'test' && allowMissingTest) skip(step);
      else skip(step);
      continue;
    }
    execute(step);
  }

  if (!stopped && executed.length === 0) {
    failures.push('all-skipped');
    console.error(t('cli.ci.error.allSkipped'));
  }

  const durationMs = Date.now() - started;
  const ok = failures.length === 0 && executed.length > 0;
  if (options.json) {
    console.info(
      JSON.stringify(
        {
          ok,
          executed,
          skipped,
          failures,
          durationMs,
          steps: {
            rules: scripts['test:rules']
              ? 'test:rules'
              : hasAgentsMdCli(pkg)
                ? 'agents-md'
                : 'skip',
            browser: hasPlaywright(pkg) ? 'ensure' : 'skip',
          },
        },
        null,
        2,
      ),
    );
  } else if (failures.length) {
    info(t('cli.ci.resultFailed', { steps: failures.join(', ') }));
  } else {
    info(t('cli.ci.resultPassed'));
  }
  if (!options.json) {
    info(
      t('cli.ci.summary', {
        executed: executed.length,
        skipped: skipped.length,
        duration: (durationMs / 1000).toFixed(1),
      }),
    );
  }
  if (!ok) process.exitCode = 1;
};

const program = new Command();
program
  .name('uilo-ci')
  .description(t('cli.ci.help.description'))
  .option('-r, --root <dir>', t('cli.ci.help.root'))
  .option('-l, --lang <locale>', t('cli.ci.help.lang'))
  .option('-j, --json', t('cli.ci.help.json'))
  .action(run);

program.parse(rawArgs, { from: 'user' });
