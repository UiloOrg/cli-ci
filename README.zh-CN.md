# CI 编排工具 @uilo/cli-ci

[English](https://github.com/UiloOrg/cli-ci/blob/main/README.md) | 简体中文

按固定顺序执行当前仓库已有的检查脚本，缺少的步骤自动跳过。

**何时使用**：在子仓本地或 CI 中统一触发格式、lint、类型、测试与文档检查时使用。

- 分类：命令行
- 仓库：[UiloOrg/cli-ci](https://github.com/UiloOrg/cli-ci)
- 文档：[uiloorg.github.io/cli/zh-CN/cli/cli-ci](https://uiloorg.github.io/cli/zh-CN/cli/cli-ci)

## 安装

```bash
pnpm add @uilo/cli-ci
```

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

## 命令

### `uilo-ci`

Uilo 仓库 CI 编排命令行

**用法**：`uilo-ci [options]`

| 选项         | 类型    | 默认值 | 说明             |
| ------------ | ------- | ------ | ---------------- |
| `-r, --root` | string  | —      | 仓库根目录       |
| `-l, --lang` | string  | —      | 输出语言         |
| `-j, --json` | boolean | —      | 以 JSON 输出结果 |
