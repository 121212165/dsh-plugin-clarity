# DSH 澄明自助插件 v0.2.0

这是一个只提供 DSH Client 面板的本地优先插件。它在 composer dock 注册「澄明 · 自助练习」入口；不读取 DSH 会话、不调用模型、不访问 `ctx.sessions`/`ctx.conversation`、不发送练习数据到云端。

## 当前实现

- 恰好六张主卡：扎根当下、与想法拉开距离、为困难感受留空间、价值导向小行动、自我友善、舒适呼吸。
- 每张卡有适用提示、谨慎提示、分步内容、替代方式、暂停信号、来源链接、来源技能类别边界和“逐条核验/专业复核待核”状态。WHO/NHS 来源支持相关技能类别，不证明本卡简化步骤具有独立疗效。
- 中英文 locale 由 `src/locales.mjs` 同一 key 映射生成；六张卡的英文标题、步骤、适用提示、替代方式和停止信号也进入 locale namespace。
- 推荐只使用用户主动选择的关注方向、显式偏好和显式排除；不使用自由文本、评分、历史次数或 DSH 对话。首页“今日体验”是可选的当下主观记录，不是标准量表，也不会输入推荐；“不开始练习”不保存练习记录。
- 练习开始前和结束后可选填写 0–10 当下困扰自评；可以跳过/清除。它不是标准量表、不是诊断工具，前后变化不表示疗效。
- 新增“测验目录”：Authentic Happiness Center 英文 26 行、简体中文 18 行、研究者/官方资料索引 18 条分组展示；逐项列出处、归属、版本/回顾窗、语言和授权状态。目录只提供信息链接，不含题目、计分或解释，不参与推荐。PHQ‑4、CES‑D 与儿童/青少年工具保持信息入口。Seligman 书目依据 Penn CV BOOKS 章节按作品归并版次/译本，列出 22 项已列出版作品，并单独列出 1 项 CV 标注 2026 但出版状态待核的项目；记录共同作者/编者及 CV 中的简体中文版线索。书内问卷关系仍逐项标注未核；仅 *Flourish* 标为 PERMA 理论框架相关，不声称书中包含具体题目/版本。详见 [TEST_CATALOG.md](TEST_CATALOG.md)。
- 数据键为 `dsh-plugin-clarity.v2`，旧键为 `.v1`。解析拒绝未知版本和坏结构；迁移仅在新键写入并复读成功后清理未变化的旧键。旧键清理失败时保留已验证 v2 和旧 v1，返回 `MIGRATION_CLEANUP_FAILED`。保存前的双键快照不匹配返回 `CONFLICT`；复读失败/不一致返回 `STATE_UNKNOWN`，不回滚旧数据。清除前同样检查冲突，部分删除返回 `PARTIAL_CLEAR`，不恢复已删除值。记录上限为签到 90 条、体验 90 条，文本按 code point 截断，序列化上限 200,000 bytes。
- localStorage 未加密，同源脚本可读，不保证账户隔离或跨设备同步；快照检查不是原子 CAS，不提供多标签页并发安全。

## 安全边界

面向 18 岁及以上成人的一般性低强度自助，不是诊断、治疗、危机监测或专业照护替代品。任何步骤都可以跳过或停止；身体觉察、呼吸和书写都可改为观察中性物品/声音或今天不练。迫切危险、无法保证安全、新发或严重胸痛、明显呼吸困难等情况应停止使用，联系所在地紧急医疗服务/危机支持、前往最近急诊，并请可信任的人陪伴。

插件不会识别风险、自动报警、定位、自动拨号或代替用户联系任何人。清除插件记录不代表浏览器历史、DSH 会话日志或其他宿主记录已删除。本版本不列未经核验的地区电话号码；专业内容复核和地区资源核验仍待完成。

## 构建与验证

```powershell
npm run build
npm test
npm run check:pack
```

本次实际观察（2026-12-20，Windows + Node 22）：

- `npm run build`：通过，生成实际 `client.js`；日志显示 6 个本地源模块。
- `npm test`：通过。语法、生成一致性、manifest 合同 2/2，单进程回归 44/44 通过；覆盖数据、存储故障、目录数据、实际 Client artifact 树、静态边界与 UI 回归。
- `npm run check`：通过（含 `check:pack`）。
- `npm pack --dry-run --json`：通过，tarball 清单包含 26 个文件，含 `LICENSE` 与 `TEST_CATALOG.md`。
- 在隔离 `DSH_HOME` 的 `DSH 0.2.0-rc.2` profile 中用真实浏览器验证：已有会话的 composer dock 显示「澄明 · 自助练习」；打开面板、选择关注方向、开始并完成 4 步练习、填写反馈/备注并保存后，localStorage `dsh-plugin-clarity.v2` 写入成功；刷新后记录保留；清除全部记录后 v2/v1 双键均为空；320px 视口无横向溢出。新会话没有 `sessionId` 时宿主不渲染 composer dock，这是宿主对 `scope:'session'` 的行为。
- 修复记录：`.gitattributes` 固定 LF，避免 Windows `core.autocrlf=true` 下 `check:generated` 误报漂移；面板头部关闭按钮设为 `flex-shrink:0; white-space:nowrap`，避免窄面板竖排断字。

## 尚未验证的 GUI 项

以下仍标为未验证：亮暗主题实际对比度；宿主英文 locale 切换；屏幕阅读器；横屏、软键盘、200% 缩放；真实卸载后的监听器、焦点和滚动恢复；跨标签并发；不同浏览器版本。

## 来源

- [WHO — Doing What Matters in Times of Stress](https://iris.who.int/items/e1a2eb7c-aa83-464a-917d-eddf70b97168)
- [NHS — Breathing exercises for stress](https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/)

## 许可

MIT，见 [LICENSE](LICENSE)。
