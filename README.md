# WTOffline AI 出车比例

在 WTOffline 的模式选择页配置陆战街机和历史共用的 AI 出车权重。支持轻坦、中坦／主战坦克、重坦、坦歼和防空车。

- **Mod ID** `rivfflot.ai-ground-mix`
- **Target** WTOffline 客户端 `2.61.0.58`（`format: 1`，`api_version: "0.1-experimental"`）

## 安装和使用

安装前无需编译或安装 npm 依赖。WTOffline 直接加载 `server/index.mjs`，启动游戏时自动应用 `client/` 中的界面和语言补丁。Node.js 和 Quirrel 检查命令供开发验证使用。

1. 在启动器选择 **模组 → 打开模组目录**。把本仓库目录放进去，确认该目录直接包含 `mod.jsonc`、`client/` 和 `server/`。
2. 在启动器启用 **AI 出车比例**，再启动离线游戏。当前目标客户端为 **2.61.0.58**。
3. 在机库打开**模式选择**，点击底栏的 **AI 出车比例**。设置面板通过本地服务器打开，优先使用游戏内置浏览器。
4. 选择**原版出车**或**自定义概率**。自定义的五项整数百分比合计须为 100%，否则无法保存自定义设置。保存后从下一次匹配生效。设置跟随本地账号，街机和历史共用。

## 概率计算

- **默认配比**是轻坦 15%、中坦／主战坦克 50%、重坦 10%、坦歼 20%、防空车 5%。首次使用时采用该预设。
- **原版出车**沿用 WTOffline 的默认 AI 候选池与权重。旧版保存的全随机模式会自动读为原版出车，原先保存的自定义比例会保留。
- **自定义概率**按国家重新分配缺失车种的权重。现代房没有重坦时，重坦权重自动分给仍可用且设为正概率的车种。若该国所有可用车种均设为 0%，这些可用车种分到相同的总权重。
- 模组使用 WTOffline 按分房、阵营和候选数量筛选后的地面 AI 候选池。车种参考原版 `config/wpcost.blk` 车型和 `config/unittags.blk` 标签，主战坦克跟随原版中坦标签。
- 设置控制开局任务中的候选权重。客户端怎样按国家、出生点和重生条件抽样仍待实机验收。百分比对应目标权重，不保证每队每局的固定出车辆数。

## 兼容性和验收

服务端通过 WTOffline 实验期 `onCataloguesReady` 接口取得匹配器，只调整实际选中的陆战街机或历史对局。客户端补丁在模式选择页增加设置按钮。模组直接读取当前客户端的载具标签，不随仓库分发任何游戏资产。

| 已完成检查 | 2.61.0.58 验证结果 |
| --- | --- |
| `node --test test/mix.test.mjs` | 9 项通过，覆盖原版出车、旧设置兼容、默认概率、缺类回退和模式范围 |
| `wtotools check-gui`（`.nut` 补丁） | 完整 Quirrel 字节码检查通过 |
| 安装版 GUI 和语言包叠加 | 在内存中成功应用。与官方地图池两种加载顺序都通过 |
| 已安装模组与临时数据目录启动本地服务 | 识别 1,264 辆地面载具，面板资源可访问。账号隔离、无效设置和失效会话检查通过 |

实机验收请使用隔离的离线副本和本地账号，核对以下步骤。

1. **启用与保存**。从模式选择页打开面板，切换自定义与原版出车，保存后重新打开。切换到另一个账号应看到该账号的独立设置。
2. **有重坦的分房**。设重坦 100%，分别进入陆战街机和历史，观察有合格重坦的国家在首轮与重生中选到的车型。
3. **无重坦的现代房**。设重坦 100% 后开局，观察仍能正常出车。再填混合比例，跨多局观察首轮和重生出车。
4. **兼容性**。同时启用官方地图池模组，验证模式选择页两个入口都可用。

## English

Copy this folder into **Launcher → Mods → Open Mods Folder** and enable **AI Ground Vehicle Mix**. WTOffline loads the JavaScript and applies the client patches at launch. Installation requires no build or npm dependencies. Open the panel from the in-game mode selector. Settings are shared between Ground Arcade and Realistic and saved per local account. Stock vehicle selection uses WTOffline's default AI pool and weights. Custom percentages are redistributed among a nation's available classes. When none of the preferred classes is available, that nation uses equal class weights. The target is WTOffline client **2.61.0.58**. In-game spawn and respawn behavior is pending acceptance.

## 开源许可 / License

本项目采用与 WTOffline 相同的 [GNU Affero General Public License v3.0 或更高版本](LICENSE)（`AGPL-3.0-or-later`）。

This project is licensed under the [GNU Affero General Public License v3.0 or later](LICENSE) (`AGPL-3.0-or-later`), matching WTOffline.
