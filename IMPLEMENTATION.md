# 澄明插件 v0.2 实施记录与协作章程

## 当前范围

本版本只做本地 DSH Client 面板，不读取 DSH 会话、不调用模型、不向云端发送练习数据、不做危机检测或自动报警。

主库保留 6 张有来源边界的低强度技能卡：扎根当下、与想法拉开距离、为困难感受留空间、价值导向小行动、自我友善、舒适呼吸。每张卡都明确：来源涵盖的是技能类别，产品步骤是简化改编，不是完整疗法或独立疗效证明。

## 十代理协作落地规则

- 纯数据、存储、内容和推荐模块位于 `src/`，不直接操作 React、DOM 或 DSH 会话。
- `client.js` 是最终 ModuleLoader artifact，只由集成者维护；源模块用于逻辑测试和后续构建迁移。
- 每项交付必须注明改动文件、实际运行命令、观察结果和未验证风险。
- worktree/分支只隔离 Git 工作内容，不等于权限或安全沙箱；代理不得接触真实心理记录或宿主 profile。
- 任何安装、外发、profile 修改、会话读取和模型接入都需要用户明确授权。
- 独立审查不能由实现代理自证；合并后必须重新运行全部质量门。

## 质量门

- L0：`npm run check:syntax`、manifest/ModuleLoader 合同。
- L1：`npm run test:unit`、`npm run test:storage`，覆盖异常 JSON、schema、迁移、保存/删除失败。
- L2：`npm run test:host`；真实 DSH slot scope、locale、主题、安装和 GUI 尚未由本版本自动证明。
- L3：在用户批准安装后，单独检查当前 GUI 的 slot 可见性、overlay 层叠、亮暗主题、窄屏、键盘、读屏、HMR/卸载清理。
- L4：内容逐卡专业复核、危机资源地区核验、隐私和许可证复核；代码测试不能替代这些步骤。

## 实际验证记录

- `npm test`：通过。观察到 `node --check client.js && node --check index.js` 通过、manifest 合同 2/2 通过、单进程手动断言 12 项通过。
- Node 原生 `--test` 多文件/聚合入口：未通过执行阶段，当前 Windows 沙箱阻止 worker `spawn`，返回 `EPERM`；不是断言失败，已改用单进程断言取得 L0/L1 证据。
- `npm pack --dry-run --json`：通过（经一次用户批准的缓存目录权限重试）。观察到版本 `0.2.0`、18 个文件、未包含 `node_modules` 或 `.env`，包完整性 `sha512-NtvrdHo5L7xOjNuxFiKgKEorzCut2fV46q9aiiFKb+vfdxhYZFqRT3cDGQX9qo6e9DHUHXgOWotvha9FkcmTCw==`。
- 未安装插件、未调用 profile 管理器、未运行当前 DSH GUI；L2 真实 Host/slot 和 L3 GUI 验收保持未运行。


以下任一项在真实验证中出现，阻断对应交付：保存失败假成功；坏数据崩溃；删除后记录复活；跨标签或多挂载串写；练习无法停止或安全入口不可达；关键安全文案缺失；HMR/卸载残留监听/滚动锁；最终打包产物与测试对象不一致；未核验卡片被宣传为已证实疗效。

## 未验证边界

本轮没有安装插件、没有运行当前 DSH GUI、没有做读屏/暗色/窄屏/宿主 stacking 实测，也没有验证多标签页原子写入。因而不能宣称已部署、已上线、完整主题适配、临床有效或法规合规。
