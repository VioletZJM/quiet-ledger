# 记账本

自己晚上手工填写的离线桌面账本。日历只汇总支出。收入和本人账户间转账保留在明细，不需要填期初余额。首版采用 Vue 3、TypeScript、Tauri 2 和 SQLite，不联网、不注册、不自动同步。

## 本地验证

需要 Node.js 24、Rust 1.100.1 和[相应系统的 Tauri 构建依赖](https://v2.tauri.app/start/prerequisites/)。

```sh
npm ci
npm run typecheck
npm run lint
npm test
cargo test --locked --manifest-path crates/ledger-db/Cargo.toml
npm run tauri -- dev
```

`npm run dev` 是浏览器假账预览，刷新会清空，不要在里面记真账。桌面版默认在系统应用数据目录保存 SQLite。

## 打包和验收

在仓库 Actions 手动运行 **Bundle desktop**。Mac ARM64 DMG 与 Windows x64 EXE 分别作为产物上传，不自动创建 Release。见[安装与验收](docs/install-and-test.md)。

导出的 JSON 包含明文账目。恢复会替换而非合并；替换前需确认，并在应用数据目录的 `recovery-backups` 下保留一份原账备份。此版本没有云同步。
