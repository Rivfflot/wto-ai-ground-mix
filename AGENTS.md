# wto-ai-vehicle-mix 开发约定

本仓库是 WTOffline 的 **AI 载具比例** 模组，模组 ID 为 `rivfflot.ai-vehicle-mix`。安装包可直接由启动器加载。开发检查使用 Node.js 24 和 WTOffline 的现有工具。

在 WarThunderOffline 工作区中，同时遵守上一级 `AGENTS.md`。开发前查阅上游模组文档中与改动对应的章节。涉及界面扩展时查阅 GUI 补丁规范，涉及匹配或存档时查阅服务端脚本接口。提交前核对上游 `main` 的相关规则。[模组开发文档](https://github.com/N0VAN0M4LY/WT-Offline/tree/main/mod-dev-docs) · [贡献指南](https://github.com/N0VAN0M4LY/WT-Offline/blob/main/dev-docs/contributing.md) · [开发规则](https://github.com/N0VAN0M4LY/WT-Offline/blob/main/dev-docs/development-rules.md) · [补丁指南](https://github.com/N0VAN0M4LY/WT-Offline/blob/main/dev-docs/patches.md)

## 实现边界

- `server/mix.mjs` 负责设置校验、载具分类和候选池权重计算，保持纯逻辑。`server/index.mjs` 负责读取 WTOffline 数据、接入匹配器、按本地账号保存设置及处理面板请求。`server/panel/` 负责设置界面。
- 复用 WTOffline 已按分房和阵营生成的候选池。陆战、空战、海战分别调整 `tanks`、`aircrafts`、`ships`。同一战场的街机和历史共用设置。保留其他候选池以及候选条目上的挂载和弹药配置。
- 原版选取直接返回 WTOffline 的匹配结果，包括启动器设定的陆战 Bot 权重。自定义概率按国家计算。缺失类别的权重按比例分给仍可用且权重为正的类别。同一类别的候选平分该类权重。所有可用类别均为零时平分类别权重，候选全部无法分类时保留该国的原候选及权重。
- 分类依据客户端载具目录的经济类别和 `config/unittags.blk` 标签。设置通过 `ctx.storage.forPlayer()` 隔离，服务端校验每种战场的概率为整数且合计为 100%。修改设置入口时，保持账号绑定的会话校验。
- `client/gui-patches/` 用于向机库模式选择页添加设置入口。优先通过服务端实现玩法变更。修改 GUI 补丁时，核对每个声明兼容版本的匹配片段是否唯一命中，并同步相关界面和本地化词条。

## 验证与提交

- 改动服务端逻辑时，在仓库根目录运行 `node --test test/mix.test.mjs`。改动面板脚本时运行 `node --check server/panel/panel.js`，并核对选项切换、输入校验、保存和重新打开的行为。
- 涉及 GUI 补丁或新客户端版本时，对每个待验证版本的只读原版 `gui.vromfs.bin`，使用 WTOffline 的 `wtotools check-gui` 和对应的 Quirrel `sq.exe` 检查 `vehicle-mix-script`。再用启动器的补丁库验证模板和语言包叠加。触及共同入口时，检查与官方地图池模组的两种加载顺序。
- 涉及匹配或启动器兼容性时，用目标启动器自带的服务端、匹配版本的游戏数据和临时数据目录核对六种模式的候选池。实机验收使用隔离的离线副本和本地账号，覆盖原版、自定义、缺类回退和实际出生重生。未在游戏内验证的项目标为待验收。
- 适配新版时同步更新 `mod.jsonc`、相关 GUI 补丁的 `written_for` 和 README 的兼容说明。以实际验证结果为准。`written_for` 是验证版本标注，共用同一匹配片段的客户端版本可以共用一个变体。
- 提交范围限于本仓库的相关源码、测试和文档。Steam 原版及共享文件只读。覆盖离线安装前先备份。游戏包、存档、日志、安装备份和 ZIP 构建产物留在仓库外。提交标题用英文 `type(scope): description`，正文记录改动依据、实测命令、客户端版本和结果。

## 发布

需要发布时，使 `mod.jsonc` 的版本与 Git 标签 `v<版本>` 一致。以同一个提交生成 `wto-ai-vehicle-mix-v<版本>.zip`，ZIP 内保留一层 `wto-ai-vehicle-mix/`，包含 `mod.jsonc`、`client/`、`server/`、`README.md` 和 `LICENSE`。先解压到临时目录，以启动器模组发现机制确认可识别，再将 ZIP 作为 Release 附件上传。

发布说明要写明兼容版本和安装入口。玩家在 **模组 → 打开模组目录** 解压 ZIP，目录结构应为 `mods/wto-ai-vehicle-mix/mod.jsonc`。发布后确认标签指向打包提交，并验证 ZIP 可匿名下载且 SHA-256 一致。[项目 Releases](https://github.com/Rivfflot/wto-ai-vehicle-mix/releases)
