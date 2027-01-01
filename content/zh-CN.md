按固定顺序编排当前仓库已有的检查脚本，缺少的步骤自动跳过。

## 使用

在仓库根目录或指定包目录执行：

```bash
pnpm run ci
uilo-ci --root ./packages/demo
```

## 执行规则

- 启动前校验 Node、pnpm 与 `.nvmrc`，并检查 `package.json` 的 `engines` / `packageManager`。
- 优先执行 `test:rules`（或内置 `uilo-agents-md check`），随后按 `build`、`format:check`、`lint`、`lint:style`、`units:check`、`typecheck`、`test`、`docs:build`、`i18n:check`、`test:docs`、`test:api`、`docs:coverage` 的顺序执行已存在的脚本。
- 缺少核心 `test` 默认失败；确无测试时在 `package.json` 设置 `uilo.ci.allowMissingTest: true`。
- 步骤失败立即停止；可用 `UILO_CI_STEP_TIMEOUT_MS` 调整单步超时，加在命令后的 `--json` 输出结构化日志与耗时/跳过汇总。
