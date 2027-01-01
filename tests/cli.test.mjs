import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const cli = join(import.meta.dirname, '..', 'src', 'cli.mjs');

const appendScript = (file) =>
  `node -e "require('fs').appendFileSync('${file}', '${file.replace('.txt', '')}\\n')"`;

const makeRoot = async (t, pkg) => {
  const root = await mkdtemp(join(tmpdir(), 'uilo-ci-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(
    join(root, 'package.json'),
    JSON.stringify(
      {
        name: 'uilo-ci-demo',
        engines: { node: '>=24' },
        packageManager: 'pnpm@9.15.0',
        ...pkg,
      },
      null,
      2,
    ),
  );
  return root;
};

test('uilo-ci 按契约顺序执行已有脚本、跳过缺失步骤并汇总耗时', async (t) => {
  const root = await makeRoot(t, {
    scripts: {
      'test:rules': appendScript('rules.txt'),
      build: appendScript('build.txt'),
      'format:check': appendScript('format.txt'),
      test: appendScript('test.txt'),
    },
  });
  const output = execFileSync('node', [cli, '--root', root, '--lang', 'zh-CN'], {
    encoding: 'utf8',
  });
  assert.match(output, /执行：test:rules/);
  assert.match(output, /执行：build/);
  assert.match(output, /执行：format:check/);
  assert.match(output, /执行：test/);
  assert.match(output, /跳过：lint/);
  assert.match(output, /CI 结果：通过/);
  assert.match(output, /执行 4 项，跳过 9 项，耗时 \d+\.\ds/);
  assert.equal(await readFile(join(root, 'rules.txt'), 'utf8'), 'rules\n');
  assert.equal(await readFile(join(root, 'build.txt'), 'utf8'), 'build\n');
  assert.equal(await readFile(join(root, 'format.txt'), 'utf8'), 'format\n');
  assert.equal(await readFile(join(root, 'test.txt'), 'utf8'), 'test\n');
});

test('缺少核心 test 时失败', async (t) => {
  const root = await makeRoot(t, {
    scripts: { 'format:check': appendScript('format.txt') },
  });
  assert.throws(() =>
    execFileSync('node', [cli, '--root', root, '--lang', 'zh-CN'], { encoding: 'utf8' }),
  );
});

test('声明 uilo.ci.allowMissingTest 后允许无 test 执行', async (t) => {
  const root = await makeRoot(t, {
    scripts: { 'format:check': appendScript('format.txt') },
    uilo: { ci: { allowMissingTest: true } },
  });
  const output = execFileSync('node', [cli, '--root', root, '--lang', 'zh-CN'], {
    encoding: 'utf8',
  });
  assert.match(output, /跳过：test/);
  assert.match(output, /CI 结果：通过/);
});

test('全部跳过时失败', async (t) => {
  const root = await makeRoot(t, {
    scripts: { test: '' },
    uilo: { ci: { allowMissingTest: true } },
  });
  assert.throws(() =>
    execFileSync('node', [cli, '--root', root, '--lang', 'zh-CN'], { encoding: 'utf8' }),
  );
});

test('步骤失败后立即停止，不执行后续步骤', async (t) => {
  const root = await makeRoot(t, {
    scripts: {
      build: 'node -e "process.exit(2)"',
      test: appendScript('test.txt'),
    },
  });
  assert.throws(() =>
    execFileSync('node', [cli, '--root', root, '--lang', 'zh-CN'], { encoding: 'utf8' }),
  );
  await assert.rejects(readFile(join(root, 'test.txt'), 'utf8'));
});

test('Node 版本不满足 engines.node 时失败', async (t) => {
  const root = await makeRoot(t, {
    engines: { node: '>=999' },
    scripts: { test: appendScript('test.txt') },
  });
  assert.throws(() =>
    execFileSync('node', [cli, '--root', root, '--lang', 'zh-CN'], { encoding: 'utf8' }),
  );
});

test('--json 输出可解析且不混入运行日志', async (t) => {
  const root = await makeRoot(t, {
    scripts: {
      'test:rules': appendScript('rules.txt'),
      test: appendScript('test.txt'),
    },
  });
  const output = execFileSync('node', [cli, '--root', root, '--json'], { encoding: 'utf8' });
  const document = JSON.parse(output);
  assert.equal(document.ok, true);
  assert.deepEqual(document.executed, ['test:rules', 'test']);
  assert.match(document.failures.join(','), /^$/);
});

test('有 Playwright 依赖时支持显式跳过浏览器准备', async (t) => {
  const root = await makeRoot(t, {
    scripts: { test: appendScript('test.txt') },
    dependencies: { playwright: '1.65.1' },
  });
  const output = execFileSync('node', [cli, '--root', root, '--lang', 'zh-CN'], {
    encoding: 'utf8',
    env: { ...process.env, UILO_SKIP_BROWSER_ENSURE: '1' },
  });
  assert.match(output, /跳过：browser/);
  assert.match(output, /CI 结果：通过/);
});
