# 🃏 掼蛋 - 微信亲友联机版

在线掼蛋游戏，支持微信内直接打开链接与亲友联机打牌。

## 功能特性

- 🎮 **完整掼蛋规则** - 两副牌、逢人配、升级、进贡、回贡
- 👥 **4人联机** - 2对2组队，实时WebSocket通信
- 📱 **微信友好** - 移动端适配，微信内直接打开
- 🎨 **精美界面** - 扑克牌样式、动画效果
- 💬 **内置聊天** - 游戏内实时聊天
- 🏆 **火力计算** - 自动计算炸弹和火力值

## 技术栈

- **前端**: 纯 HTML/CSS/JavaScript（无框架依赖）
- **后端**: Node.js + Express + WebSocket (ws)
- **部署**: Render 免费托管（HTTPS域名）

## 快速开始

### 本地开发

```bash
# 安装依赖
npm install

# 启动服务器
npm start
```

访问 http://localhost:3001

### 部署到 Render

1. 将代码推送到 GitHub
2. 在 Render 创建新 Web Service
3. 选择仓库，自动识别 `render.yaml`
4. 部署完成后获得 HTTPS 域名

### 部署到其他平台

支持任何 Node.js 平台：

- **Vercel**: 需要配置 WebSocket 支持
- **Railway**: 一键部署
- **腾讯云/阿里云**: ECS 部署

## 游戏规则

### 基本规则

1. 4人游戏，两两结对（东&西 vs 南&北）
2. 使用两副牌共108张
3. 从2开始打，先打过A的一方获胜
4. 红桃级牌为"逢人配"，可当任意牌使用

### 牌型

| 牌型 | 说明 | 示例 |
|------|------|------|
| 单张 | 任意一张牌 | ♠3 |
| 对子 | 两张相同牌 | ♠3♥3 |
| 三张 | 三张相同牌 | ♠3♥3♣3 |
| 三带二 | 三张+一对 | ♠3♥3♣3 + ♠4♥4 |
| 顺子 | 5张连续单牌 | 3-4-5-6-7 |
| 连对 | 3对连续对子 | 33-44-55 |
| 钢板 | 2组连续三张 | 333-444 |
| 炸弹 | 4张及以上相同 | ♠3♥3♣3♦3 |
| 同花顺 | 同花色5张连续 | ♥3-4-5-6-7 |
| 火箭 | 4张王 | 大小王各两张 |

### 进贡规则

- 最后一名向第一名进贡最大牌
- 双下时两人同时进贡
- 拿到两张级牌可抗贡

## 项目结构

```
guandangame/
├── server/
│   ├── index.js      # WebSocket服务器
│   ├── cards.js      # 牌型识别与比较
│   └── game-room.js  # 游戏房间逻辑
├── public/
│   ├── index.html    # 游戏页面
│   ├── css/
│   │   └── style.css # 样式表
│   └── js/
│       └── game.js   # 前端游戏逻辑
├── package.json
└── render.yaml       # Render部署配置
```

## API 接口

### WebSocket 消息

#### 客户端 → 服务器

| 消息类型 | 参数 | 说明 |
|----------|------|------|
| `create_room` | playerName | 创建房间 |
| `join` | roomId, playerName | 加入房间 |
| `ready` | - | 准备 |
| `play_cards` | cardIds[] | 出牌 |
| `pass` | - | 过牌 |
| `tribute` | cardIds[] | 进贡 |
| `chat` | content | 聊天 |
| `leave_room` | - | 离开房间 |

#### 服务器 → 客户端

| 消息类型 | 参数 | 说明 |
|----------|------|------|
| `welcome` | clientId | 连接成功 |
| `room_created` | roomId, players | 房间创建 |
| `player_joined` | players | 玩家加入 |
| `game_start` | currentLevel, players | 游戏开始 |
| `deal` | hand, handIds, team | 发牌 |
| `turn_start` | currentPlayer | 回合开始 |
| `your_turn` | canPass, lastHand | 轮到你出牌 |
| `play_cards` | cards, handInfo | 出牌事件 |
| `player_pass` | playerName | 玩家过牌 |
| `game_end` | finishOrder, result | 游戏结束 |
| `error` | message | 错误信息 |

## 开发计划

- [x] 基础游戏框架
- [x] 牌型识别系统
- [x] WebSocket实时通信
- [x] 移动端适配
- [ ] AI机器人（单人练习）
- [ ] 观战模式
- [ ] 战绩统计
- [ ] 表情包/快捷消息
- [ ] 音效系统

## License

MIT
