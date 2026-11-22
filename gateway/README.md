# AI NPC 网关

游戏里三个家人的行为由本地大模型现场决定。这个目录里是网关，游戏通过 HTTPS 调它的 `/decide`。

网关只用 Python 标准库（`http.server` + `urllib`），没有第三方依赖。

## 它做什么

```
POST /decide
  ← 游戏发来的快照（三个人的位置、戒备、这一局发生过什么、当前分数）
  → 按角色挑出可选动作（白名单）
  → 组提示词，带上角色人设与这局的记忆
  → 调 ollama 的 /api/chat，JSON Schema 强约束输出
  → 校验动作是否在白名单内，不在就丢掉
  → 撞重复动作时本地换一个（不二次调模型，省时间）
  → 写一行 decisions.jsonl
  → 返回 {action, line, reason, ms}
```

`GET /health` 返回网关和模型是否就绪，游戏启动时用它做 1 秒探测。

## 跑起来

```bash
# 1. 装模型（Qwen2.5-7B-Instruct，Q4_K_M 约 4.7GB）
ollama pull qwen2.5:7b-instruct-q4_K_M
ollama cp qwen2.5:7b-instruct-q4_K_M qwen-npc

# 2. 起网关（默认 127.0.0.1:8787）
python3 gateway.py

# 3. 从公网访问（可选，一个临时隧道）
cloudflared tunnel --url http://127.0.0.1:8787
```

拿到公网地址后，把游戏 `index.html` 里的 `AI_GATEWAY` 改成它，或者在地址栏加 `?ai=https://你的地址`。

## 参数

| 环境变量 | 默认 | 说明 |
|---|---|---|
| `NPC_MODEL` | `qwen-npc` | ollama 里的模型名 |
| `NPC_PORT` | `8787` | 监听端口 |

模型侧建议加 `keep_alive: 30m`，否则闲置 5 分钟会被卸载，玩家第一手就吃冷启动。

## 六个动作

| 动作 | 效果 |
|---|---|
| `watch` | 走到鱼缸前盯着看（那几秒谁在客厅动手都会被看见） |
| `guard_child` | 把女儿抱在身边，两人一直待在同一间屋 |
| `cover_tank` | 拿毯子把鱼缸围起来（念力被削弱） |
| `open_light` | 把黑着的房间灯打开（黑暗加成失效） |
| `call_family` | 把另一个房间的家人叫过来（这间不再独处） |
| `check_room` | 去另一个房间看看（自己离开当前房间） |

动作有真实后果，不是只换台词。这也是这个项目里「AI 深度参与运行时」的部分。

## 降级

网关超时（8 秒）、离线、或以 `file://` 打开页面时，游戏会立刻用内置的本地规则接管，不掉帧、不卡死。

## 调它

```bash
curl -s localhost:8787/health
tail -f ~/npc/decisions.jsonl     # 每次决策一行，含耗时与理由
```
