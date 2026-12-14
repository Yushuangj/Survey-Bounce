# 架构与可替换边界
One deterministic 5 ms simulation step powers both the local campaign and server-authoritative duels. Presentation runs on independent clocks.

```mermaid
flowchart LR
  Keyboard --> LevelScene --> Run
  Keyboard --> Client -->|InputCommand| Rooms
  Rooms --> Arena --> Fighter --> Run
  Run --> BladeWeapon --> BoomerangModel
  Run --> AbilityModel
  Run --> PlayerHealth
  Arena --> Enemy
  Arena -->|WorldSnapshot| Client
  Client --> Field
  LevelScene --> Paint
  Paint --> Terrain
  Terrain --> Canvas
  Terrain -. dev .-> TileBatch
  Field --> Canvas
```

| 0.4.1 | 0.5 | 保留的边界 |
|---|---|---|
| Run 内部完成飞行、接镖、F | Weapon 契约与 BladeWeapon，Run 委托执行 | 旧 BoomerangModel 的阶段与去回命中集合 |
| 唯一玩家 | 单机 Run 和竞技 Fighter 共享步进，Arena 持有两个 Fighter | 同一份输入缓冲、伤害保护与控制器 |
| 单机遭遇、命中停顿 | 模式区分，Arena 自行调度中立敌人，Fighter 不执行全局冻结 | 单机停顿保留 |
| 固定末区编号 | 区域数据定义首领类型、下一节点与入口，镜头边界来自 world | 现有线性路线和障碍物 |
| 所有地形由 Canvas 合成 | 生产仍用 Canvas，开发可试 WebGL2 纹理数组合成地面 | 前景、动态角色、动作与特效依然为 2D |
| 单机浏览器输入 | 浏览器本地输入或服务端指令，音效由客户端播放 | 调试接口仅在开发构建开放 |

## 规则与数据
共享逻辑在 src/game/core，类型引用不导入浏览器音频模块。每步先推进技能与蓄势，再处理控制、受击位移及扫掠命中。近身分离保留按 ID 的结算顺序，先按两轴 62 单位筛选，再计算距离。单机及竞技都能在 Node 中无画面运行。

src/arena/map.ts 维护 3200×2000 地图、营地、边界、基地与强化配置。玩家 ID 0、1 也表示当前的两个阵营。野怪 ID 10–16 对应出生点，复活复用该营地 ID。玩家碰撞代理仅用于飞刃和旋风检测，实际扣血回写 Fighter。远程弹体携带 owner。GameEvent 用单调 ID 去重，DamageEvent 表示飞刃或技能造成的伤害。伤害采用十分位舍入。

## 渲染

单机保留 Phaser 的输入、场景事件和 UI，竞技使用自己的浏览器循环。两者都可在创建主画布时选择 WorldRenderer 的 WebGL 2 混合模式。先提交地形，再绘制低层矢量装饰和预警，精灵图集按原顺序提交角色、血条和战斗效果，透明主画布接收前景、瞄准标记与界面。主画布保持唯一输入入口。初始化失败或丢失任一 GL 上下文即撤下附加层，继续使用原有 Canvas 绘制，不重建游戏状态。[设计与实测](WEBGL_051.md)

## 扩展约束
Fighter 仍继承 Run，Weapon 接口仍暴露飞刃阶段，下一件非投掷武器需以实际需求再抽取通用动作。地图连接当前是单后继，不支持任意分支图。快照用于表现和状态核对，不是完整存档。
