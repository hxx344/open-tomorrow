# 旧客运站开发说明

浏览器负责输入、界面和 Three.js 渲染。房主电脑上的 Node.js 进程提供网页、处理 WebSocket 消息，并统一计算每个房间的战局。单人和多人共用同一套规则。构建、运行和打包命令见 [README](../README.md#从源码运行)。

## 地图与建造

- `shared/depot.js` 定义初始建筑、东墙缺口和固定街区。地图种子控制外围地形。格心坐标 `x, y` 各为 −24 到 24 的整数，向东、向南递增，映射到 Three.js 的 `(x, 高度, y)`。客运站占 5 × 5 格，中心在原点。
- `shared/catalog.js` 中的 `ITEMS` 定义建筑尺寸、造价和产出。建筑的 `x, y` 是占地内最西北一格的格心，`sim/interaction.js` 的 `center` 计算占地中心。客户端预览和主机校验共用 `placementError`、`costFor`、`incomeFor`。
- `sim/settlement.js` 处理建造、升级、维修、拆除和供给。每 5 秒结算 `gold`（物资）、`wood`（木材）、`stone`（废料）及感染变化。`food`、`power`、`workers` 表示可用余量。
- `sim/navigation.js` 以客运站为目标建立寻路距离场。地形占用格不可通行，建筑可以被攻破。改变建筑布局时需更新 `world.layout`，使寻路缓存失效。

## 模拟与联机

`sim/index.js` 提供 `createWorld(seed, daySeconds)`、`addPlayer`、`setOnline`、`applyAction`、`step` 和 `snapshot`。主机每 50 毫秒推进一次模拟。战局从 `build` 进入 `warning` 和 `wave`，清完一波后回到备战，最终进入 `won` 或 `lost`。`sim/horde.js` 管理街面游荡、成群来袭和战斗。全员离线或所有在线玩家都暂停时，主机停止推进该房间。

| 路径或消息 | 作用 |
| --- | --- |
| `GET /health` | 返回 `open-tomorrow`，响应头 `X-Game-Scenario` 标识 `depot-v3` |
| `/play` | 同源 WebSocket。以 `create` 或 `join` 进入房间，`welcome` 返回玩家 ID、房间号、可邀请地址和首份完整快照 |
| `build`、`repair`、`upgrade`、`demolish` | 建造传入 `item, x, y`，其他操作传入建筑 `id`。主机校验后通过 `result` 反馈 |
| `ready`、`boost`、`ping` | 提前迎敌投票、应急供电、位置标记，由模拟处理 |
| `pause`、`save`、`chat` | 暂停表态、请求保存、房间聊天，由 `server/game.js` 处理 |

主机每 100 毫秒检查是否需要同步。`shared/wire.js` 把变化的顶层字段编码为 JSON，前置 4 字节小端长度，随后是完整感染者列表，每个单位 15 字节。客户端在 `client/main.js` 合并 `tick`。连接积压恢复后，主机先发完整 JSON 快照以补齐遗漏。

## 场景与界面

`client/scene/index.js` 的 `createScene(canvas)` 管理相机、光照、建筑拾取和建造预览。`project` 把世界坐标投到页面，`pickGround` 将鼠标位置还原到地面，`pickBuilding` 返回可见建筑的 ID。`client/scene/city/` 依据地形和建筑快照构造街区，`infected.js` 和 `effects.js` 绘制尸群与战斗效果。贴图用途见 [美术素材](art.md)。

`client/lobby.js` 负责主菜单、联防邀请和战局结算。`client/hud.js` 的 `order` 同时决定建造快捷键与建筑图集顺序。`client/map.js` 绘制北朝上的小地图和屏幕标记。

## 主机与存档

源码启动时，`server/start.js` 读取 `HOST`、`PORT`、`SAVE_DIR`，默认值分别为 `0.0.0.0`、`17835`、`saves/depot-v3`。Windows 发行包使用这组固定值。主机启动时将 `dist/` 读入内存，前端改动需重新构建并重启主机。

`server/storage.js` 按房间号写入 JSON，保存版本号、完整模拟状态与席位摘要。写入临时文件后备份上一份有效存档，再替换主文件。主文件损坏时可从 `.bak` 恢复。版本不兼容时保留原文件。浏览器在当前站点的 `localStorage` 中保存席位记录，重连时用原席位继续。
