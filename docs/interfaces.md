# 旧客运站开发说明

浏览器处理输入、界面和 Three.js 渲染。房主电脑上的 Node.js 进程提供网页、接收 WebSocket 消息，统一计算各房间的战局。单人和多人共用同一套规则。构建、运行和打包命令见 [README](../README.md#从源码运行)。

## 地图与建造

`shared/depot.js` 的 `depotSites` 生成 161 × 161 格街区。固定起点、旧客运站和四处补给路口，种子决定外围布局。格心坐标 `x, y` 各为 −80 到 80 的整数，向东、向南递增，映射到 Three.js 的 `(x, 高度, y)`。`sites` 记录搜集点的矩形占地和剩余材料，`terrainFrom` 将占地展开成 `terrain` 阻挡格，掉落背包可通行。

初始 `camp` 为 `null`，`structures` 为空。旧客运站是 5 × 5 的 `depot` 搜集点。玩家建造的 `core` 是 3 × 3 的小营地，建成后 `camp` 记录其中心，`structures[0]` 保存建筑。`build` 使用占地西北角的格心坐标，`sim/interaction.js` 的 `center` 计算占地中心。

- `shared/catalog.js` 的 `ITEMS` 定义建筑尺寸、造价和产出。客户端预览和主机校验共用 `placementError`、`costFor`、`incomeFor`。扎营须让中心距地图边缘至少 16 格，执行者距中心至多 6 格。`campCrew` 筛出此范围内在线且站立的队员，主机将他们的背包入库并扣除建造开销。
- `sim/expedition.js` 处理移动、耐力、掉包、搜集及清障。`shared/expedition.js` 规定容量 120，交互距离为距目标占地最近格心区域 1.75 格。清障按 `siteId` 移除整个搜集点及其占地，更新 `terrainRev` 和 `layout`。搜空后保留占地，木料场和回收站仍能取材。
- `sim/settlement.js` 处理建筑和生产。扎营后，`atDepot` 按两个坐标轴分别判定与营地中心的距离，两者都不超过 4.5 格时自动入库和疗伤。`deliver` 将背包携带的 `found` 合并到全队 `supplied`，每条补给线只增加一次产出。每 5 秒结算 `gold`（物资）、`wood`（木材）、`stone`（废料）及感染变化。`food`、`power`、`workers` 表示可用余量。
- `sim/navigation.js` 从营地向外计算距离场，按 `layout` 缓存。改动建筑或地形占地时需更新 `layout`。队员可穿过己方墙体。放置建筑时还要检查营地南口、各队员的回营通路及通向地图边缘的出口。

## 战局时钟

`sim/index.js` 提供 `createWorld(seed, daySeconds)`、`addPlayer`、`setOnline`、`applyAction`、`step` 和 `snapshot`。主机以 50 毫秒为一步。首个有效移动、搜集或清障指令将 `started` 设为真。全员离线或所有在线玩家暂停时，房间停止推进。

| 难度 | `daySeconds` 后续昼夜周期 | `firstDay` 首日 08:00 至 20:00 |
| --- | --- | --- |
| 从容 | 240 秒 | 240 秒 |
| 标准 | 150 秒 | 165 秒 |
| 急袭 | 75 秒 | 90 秒 |

战局从 `build` 进入 `warning` 和 `wave`。`sim/horde.js` 分别维护街区游荡者 `roamers` 和进攻营地的 `zombies`。清完一波后恢复备战，五波全部击退进入 `won`。游荡者独立于波次结算。进入 `lost` 时，`loss` 区分入夜未扎营 `noCamp`、营地被毁 `breach` 和感染达到 100% 的 `infection`。

## 联机接口

| 路径或消息 | 用途 |
| --- | --- |
| `GET /health` | 返回 `open-tomorrow`，响应头 `X-Game-Scenario` 标识 `depot-v4` |
| `/play` | 同源 WebSocket。`create` 传入 `key, name, seed, daySeconds`，`join` 使用 `key, room`。`resume: true` 要求恢复已有席位。`welcome` 返回玩家 ID、房间号、可邀请地址和完整快照 |
| `move` | `x, y` 表示世界坐标中的方向，`run` 控制奔跑。客户端移动期间每 120 毫秒重发，零向量停止，主机输入 0.4 秒后过期 |
| `gather`、`clear`、`drop` | 搜集和清障可传 `siteId`，省略时选择最近目标。同一目标只允许一人操作，移动会中断。`drop` 放下整包 |
| `build`、`repair`、`upgrade`、`demolish` | 建造传 `item, x, y`，其他操作传建筑 `id`。主机通过 `result` 反馈 |
| `ready`、`boost`、`ping` | 提前迎敌投票、应急供电、全队位置标记 |
| `pause`、`save`、`chat` | 暂停表态、请求保存、房间聊天，由 `server/game.js` 处理 |

主机每 100 毫秒检查同步。`sites` 与 `terrain` 修改后必须替换数组引用，主机据此判断是否发送变化。`shared/wire.js` 以 4 字节小端长度开头，随后写入变化的顶层字段 JSON 和完整感染者列表。每个感染者占 15 字节，坐标精度为 1/256 格，类型字节的高两位表示攻击和游荡状态。客户端在 `client/main.js` 合并 `tick`。发送积压恢复后，主机先发完整 JSON 快照补齐遗漏。

## 场景与界面

`client/scene/index.js` 的 `createScene(canvas)` 管理相机跟随、光照、拾取和预览。`project` 把世界坐标投到页面，`pickGround` 还原地面位置，`pickBuilding` 返回建筑 ID，`pickTerrain` 查找搜集点。`client/scene/city/terrain.js` 按镜头范围分块绘制街区，`camp.js` 构造帐篷和篝火，`fieldObjects.js` 绘制补给点陈设。贴图用途见 [美术素材](art.md)。

`client/guide.js` 计算首日任务、推荐营地、塔位与墙线，并处理返营提示。`client/map.js` 绘制北朝上的小地图、街区地图和屏幕标记。`client/hud.js` 的 `order` 前 11 项对应建造栏和快捷键，营地由 `B` 单独选址。`client/lobby.js` 提供主菜单、手册、背包、联防邀请和战局结算。

## 主机与存档

源码启动时，`server/start.js` 读取 `HOST`、`PORT`、`SAVE_DIR`，默认值分别为 `0.0.0.0`、`17835`、`saves/depot-v4`。Windows 发行包使用这组固定值。主机启动时将 `dist/` 读入内存，前端改动需重新构建并重启主机。

`server/storage.js` 按房间号写入版本 4 的 JSON，保存完整模拟状态与席位摘要。主机先写临时文件，备份上一份有效存档，再替换主文件。主文件损坏时可从 `.bak` 恢复，版本不兼容时保留原文件。浏览器在当前站点的 `localStorage` 按 `bastion.depot-v4.` 前缀保存席位和首日引导记录。旧版 `saves/depot-v3` 战局由原版继续读取。切换主机前请先保存并退出当前版本，释放端口 `17835`。
