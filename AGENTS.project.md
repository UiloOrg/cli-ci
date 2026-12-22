# @uilo/cli-ci — 子项目规则

> 本文件只写本仓差异与强制红线，不复制通用规则。

## 差异

- 定位：CI 编排 CLI（`uilo-ci`），按固定顺序执行当前仓库已有脚本，缺少的步骤跳过。
- 命令：`pnpm install`、`pnpm test`、`pnpm lint`、`pnpm format:check`、`pnpm test:rules`、`pnpm ci`

## 强制红线

- 只调用仓库已有脚本；失败步骤必须保留退出码并返回非零结果。
- 不执行发布、网络写入或规则文档写入。
