# WTOffline AI 载具比例

`wto-ai-vehicle-mix` 可以在 WTOffline 的模式选择页分别配置陆战、空战和海战的 AI 载具类别权重。同一战场的街机和历史共用一套设置，设置按本地账号保存。

- **模组 ID** `rivfflot.ai-vehicle-mix`
- **本次验证** WTOffline Launcher `0.1.5`，战争雷霆 Windows 客户端 `2.61.0.64`
- **兼容客户端** `2.61.0.58`、`2.61.0.64`
- **项目地址** [Rivfflot/wto-ai-vehicle-mix](https://github.com/Rivfflot/wto-ai-vehicle-mix)

## 安装和使用

1. 从 [GitHub Releases](https://github.com/Rivfflot/wto-ai-vehicle-mix/releases) 的 **Assets** 下载 `wto-ai-vehicle-mix-v*.zip`。在启动器选择 **模组 → 打开模组目录**，将 ZIP 解压到该目录。解压后应为 `mods/wto-ai-vehicle-mix/mod.jsonc`。安装无需编译或 npm 依赖。
2. 如果已安装旧版 **AI 出车比例**，先在启动器禁用旧版。启用新版 **AI 载具比例**，然后启动离线游戏。新版从下表的默认设置开始。
3. 在机库打开**模式选择**，点击底栏的 **AI 载具比例**。在面板中选择陆战、空战或海战，再选择**原版选取**或**自定义概率**。
4. 自定义概率必须为整数，且该战场的各项合计为 100%。点击**保存当前战场设置**，从该战场下一次匹配生效。

| 战场 | 载具类别 | 首次使用 |
| --- | --- | --- |
| 陆战 | 轻坦、中坦／主战坦克、重坦、坦歼、防空车 | 自定义 15%、50%、10%、20%、5% |
| 空战 | 战斗机、攻击机、轰炸机 | 原版选取。切换自定义时预填 34%、33%、33% |
| 海战 | 近岸舰艇、驱逐舰、巡洋舰、战列舰／战列巡洋舰 | 原版选取。切换自定义时每类预填 25% |

## 权重和缺少载具时的行为

- **原版选取**直接使用 WTOffline 生成的候选池和权重。启动器 0.1.5 的陆战权重由 **数值 → Bot 参数** 控制。切换到原版模式时，面板会保留上次保存的自定义比例。
- **自定义概率**在 WTOffline 已按分房、阵营和数量筛选的候选池内，按国家计算并覆盖对应池的权重。某国缺少有权重的类别时，将这部分权重按比例分给该国仍可用且设为正概率的类别。同一类别的候选平分该类权重。
- 若某国所有可用类别均设为 0%，各可用类别平分权重。若该国候选全部无法分类，则使用该国原来的候选和权重。
- 分类来自客户端 `config/wpcost.blk` 的经济类别和 `config/unittags.blk` 的标签。战列舰及战列巡洋舰使用原版标签与巡洋舰区分。
- 陆战、空战和海战分别调整任务中的坦克、飞机和舰船候选池。陆战或海战中的飞机沿用 WTOffline 的安排。百分比控制候选权重，每局实际数量由游戏抽样决定。

## 维护和验收

服务端使用模组 API 的 `onCataloguesReady` 取得匹配器，并在选定对局后调整对应的 `customBots` 候选池。客户端 GUI 补丁提供模式选择页入口。

| 检查 | 启动器 0.1.5 和客户端 2.61.0.64 验证结果 |
| --- | --- |
| `node --test test/mix.test.mjs` | 12 项通过，涵盖模式范围、原版选取、分类和缺类回退 |
| `wtotools check-gui`（`vehicle-mix-script`） | Quirrel 字节码编译通过 |
| GUI 和语言包叠加 | 在内存中应用成功，官方地图池的两种加载顺序均通过 |
| 启动器自带服务端 | 六种街机和历史模式均生成了对应的候选池权重，保留了原有载具挂载和弹药配置。陆战原版选取沿用启动器的权重，账号与战场设置隔离检查通过 |

游戏内开局和重生待实机验收。验收时请使用隔离的离线副本和本地账号。对陆、空、海分别保存 100% 的单类别配置并进入街机或历史，观察载具表现。再用缺少该类别的分房检查回退，并切换原版确认恢复默认行为。

## English

Verified with **WTOffline Launcher 0.1.5** and **War Thunder 2.61.0.64**. Compatible client versions are **2.61.0.58** and **2.61.0.64**. Download `wto-ai-vehicle-mix-v*.zip` from the **Assets** section of [GitHub Releases](https://github.com/Rivfflot/wto-ai-vehicle-mix/releases). Choose **Launcher → Mods → Open Mods Folder** and extract the ZIP there. The extracted manifest should be at `mods/wto-ai-vehicle-mix/mod.jsonc`. Disable the old **AI Ground Vehicle Mix** if installed, enable **AI Vehicle Mix**, and open the panel from the in-game mode selector. Settings are independent for each local account and battle type, and Arcade and Realistic share the settings for that battle type.

Stock selection uses the pool and weights from WTOffline, including **Tuning → Bot parameters** for Ground battles in Launcher 0.1.5. Custom probabilities override the weights in the selected pool and must be whole percentages totaling 100%. Unavailable classes have their weight redistributed among available classes with positive weights. If all available classes have zero weight, those classes split the weight equally. If no candidate for a nation can be classified, that nation keeps the original pool and weights. Installation requires no build or npm dependencies.

## 开源许可 / License

本项目采用与 WTOffline 相同的 [GNU Affero General Public License v3.0 或更高版本](LICENSE)（`AGPL-3.0-or-later`）。

This project uses the [GNU Affero General Public License v3.0 or later](LICENSE) (`AGPL-3.0-or-later`), matching WTOffline.
