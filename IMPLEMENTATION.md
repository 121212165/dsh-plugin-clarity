# 澄明 v0.2.0 实施与验证记录

## 范围与限制

本次工作在单一工作区完成，未安装插件、未修改 DSH profile、未启动新服务器、未读取 DSH 会话。为建立问卷和书目目录，读取了宾大公开网页/PDF及官方资料链接；未向外部发送项目代码、用户记录或会话数据。实现目标是一个只使用 Client API 的本地练习面板；真实 DSH GUI、专业内容复核和跨标签并发不在本次可观测证据内。

## 架构

- `src/domain.mjs`：schema v2、严格结构校验、旧格式内存迁移、空评分、90 条上限、文本 code point 限制和序列化 byte 上限；非法分数拒绝但保留 0/null/undefined 语义。
- `src/storage.mjs`：读/写/删除结果化；保存和清除前比较当前/旧键原始快照；迁移时仅在 v2 写入复读成功且 v1 源未变化后清理。清理失败保留 v2 与 v1 并返回 `MIGRATION_CLEANUP_FAILED`；快照冲突返回 `CONFLICT`；读回不确定返回 `STATE_UNKNOWN`；部分清除返回 `PARTIAL_CLEAR` 且绝不恢复已删快照。读回是 best-effort 检查，不是原子 CAS。
- `src/content.mjs`：六张中英文练习卡；AHC 英文 26 行、简中 18 行、研究者/官方资料索引 18 条；按 Penn CV BOOKS 章节归并的 22 项已列出版作品及 1 项出版状态待核条目，附作者/编者角色、版次/简体中文线索和书内问卷证据状态。目录无题项/计分；PHQ-4、CES-D、儿童工具仅信息入口；PERMA Profiler 保留两周回顾窗，未核实工具不得日测。详见 `TEST_CATALOG.md`。
- `src/recommendation.mjs`：只根据 focus、显式 preferences、显式 exclusions 排序；不读文本、分数、历史或 DSH 会话。
- `src/locales.mjs`：同一 pairs 映射生成 zh/en；卡片正文也生成 `card.<id>.*` locale keys。
- `src/ui.js`：宿主 React 的 Dialog、焦点陷阱、Escape/卸载清理、练习阶段和状态界面；使用本机 DSH 已见 alias token。
- `scripts/build-client.mjs`：无依赖的本地拼装器，把上述源模块生成唯一实际 `client.js` artifact；`--check` 对完整生成文本做严格相等比较。
- `client.js`：`window.__ModuleLoader__.load` artifact；只 `require('react')`，声明 `inject: ['locale','slots']`，注册 `conversation.composer.dock`，scope 由 host contract 决定，未自行伪造无 session 行为。

## 本地 DSH 对照

已读取本机 DSH locale/slot 类型与 shipped examples：`ctx.locale.register(namespace, {zh,en})` 由 `ctx.effect` 持有，`ctx.locale.bind`/slot `locale` 由 host 注入翻译；官方 decoration 示例声明 `inject: ['slots']` 后注册 dock。主题 alias 使用范围仅为：

`--dsw-alias-bg-base`、`--dsw-alias-bg-layer-1`、`--dsw-alias-border-l1`、`--dsw-alias-brand-primary`、`--dsw-alias-label-primary`、`--dsw-alias-label-secondary`。

这些 token 在本机 DSH shipped CSS/组件中有实际使用；没有加入固定十六进制 UI 色值。

## 实际验证证据

以下命令在本次工作区实际运行并通过：

```text
npm run build
npm test                     # passed; manifest 2/2 and regression 41/41
npm run check:pack           # passed; static allowlist 13 required files; tarball unverified
```

`npm test` 实际执行语法、生成一致性、manifest、内容/边界/数据/故障测试及受控实际 Client。artifact 测试核对 ModuleLoader、实际组件树、locale 切换、今日不练无写入、显式排除、完整目录标题/回顾窗/来源链接、完成/停止、失败保留输入、坏数据保护、删除以及 Dialog effect 清理。存储测试覆盖冲突无写入、迁移清理失败保留已验证 v2 与旧 v1、部分清除不回滚、原型键和非法分数。该测试环境是 stubbed React/DOM，不等于真实 DSH GUI 或浏览器验证。

本次直接运行 `npm pack --dry-run --json` 时，npm 写入工作区外全局 cache 目录被 sandbox 拒绝并返回 `EPERM`。因此 `check:pack` 改为单进程静态 allowlist 与 secret/cache/user-data 路径扫描，并明确输出 tarball 未验证；不能声称本次实际 npm 包文件清单已通过。

## 未验证/待审查清单

1. 真实 DSH GUI 的 dock 可见性、session scope、无 session 行为、overlay clipping/stacking。
2. 真实亮/暗主题、对比度、宿主语言切换、320/360px、横屏、软键盘、200% zoom。
3. 键盘焦点和 Escape 与宿主快捷键的实际交互；屏幕阅读器语义。
4. 真实卸载/HMR 后 listener、焦点和 body scroll 恢复。
5. 多标签/多挂载并发；当前 revision 不是原子 CAS。
6. 六张卡的逐条来源章节核验、专业人员内容复核、地区化危机资源核验、隐私/许可证审查。
7. `npm run check:pack` 的包清单和 secret/user-data 检查。

因此不能宣称已安装、已上线、临床有效、法规合规、完整主题适配、真实 GUI 已验收或跨标签安全。
