#!/usr/bin/env python3
# 邪神复苏日记 · AI NPC 网关（v3，无第三方依赖）
# 收快照 → 组提示词（按角色限定动作）→ 调 ollama（JSON Schema 强约束）→ 校验 → 去重采样 → 写决策日志 → 返回
import json, os, random, sys, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

OLLAMA = "http://127.0.0.1:11434/api/chat"
MODEL = os.environ.get("NPC_MODEL", "qwen-npc")
LOG = os.path.expanduser("~/npc/decisions.jsonl")
PORT = int(os.environ.get("NPC_PORT", "8787"))

LINE_CN = {
    "cover_tank": "盖上，别出来。",
    "guard_child": "别乱跑，跟着我。",
    "watch": "我盯着它。",
    "open_light": "灯开着，看得清。",
    "call_family": "你们都过来。",
    "check_room": "我四处看看。",
    "take_item": "这东西先收起来。",
    "lock_room": "把门锁上。",
}

DESC = {
    "watch": "走到鱼缸前盯着看（那几秒谁在客厅动手都会被看见）",
    "guard_child": "把女儿抱在身边，两人一直待在同一间屋",
    "cover_tank": "拿毯子把鱼缸围起来（念力被削弱）",
    "open_light": "把黑着的房间灯打开（黑暗加成失效）；说你这一间就只亮这一间，说「全打开/都打开」就会真的点亮三间",
    "call_family": "把另一个房间的家人叫过来（这间不再独处）",
    "check_room": "去另一个房间看看（自己离开当前房间）",
    "take_item": "把这屋里的一个东西收起来（玩家 8 秒内点不到它）；它老用念力时，优先收遥控器、皮球这类能挪的东西",
    "lock_room": "把这间房的门锁上（玩家 6 秒内对这间房用不了念力和幻觉）",
}

ACTIONS_BY_NPC = {
    "mia": ["cover_tank", "watch", "take_item", "check_room"],
    "anna": ["guard_child", "open_light", "call_family", "watch", "take_item", "lock_room", "check_room"],
    "mike": ["open_light", "call_family", "check_room", "watch", "take_item", "lock_room"],
}

REASON_CN = {
    "cover_tank": "鱼缸那边又在动，先盖住",
    "guard_child": "孩子在旁边，先护住",
    "watch": "盯着它，别让它再动",
    "open_light": "太黑了，开灯看清",
    "call_family": "一个人不敢待，把人叫齐",
    "check_room": "屋里没什么动静，先看看别处",
    "take_item": "它总动这东西，先收走",
    "lock_room": "先把门锁上，别让它进来",
}

PERSONA = {
    "mia": "米娅，9 岁，家里最不怕它的那个。她相信鱼缸里有东西，会跟它说话，也会想把它关住。不会开灯，也不会叫大人来。说话短、像小孩。",
    "anna": "安娜，妈妈。她怕自己被当成不合格的妈妈，怕家里失控，怕女儿疏远她。她第一反应是护住家里：抱紧女儿、开灯、把家人叫到一起。说话短、带点压着的火。",
    "mike": "迈克，爸爸。他怕被人看出自己撑不住这个家，怕电器坏，怕老婆发现他失业。他会先装作没事、再自己去看、或者把人都叫齐。说话短、硬撑。",
}

SYSTEM = """你在演这家人里的一个人，住在这套房子里。客厅鱼缸里有一只不该存在的东西，你们都被它吓过。
根据「最近发生了什么」决定下一步做什么，并说一句很短的话（不超过 18 个字，像这个人会说的话，不要解释规则、不要旁白）。
只能从给定动作里选一个。原则：
- 尽量别重复最近一次用过的动作（除非新发生的事更严重）。
- 事情越具体（亲眼看见东西自己动），越要选能当场阻止它的动作。
- 快照里的 memory 记的是「那个东西对你用过几次念力/幻觉/声音」，most 是它对你用得最多的那招。
- 如果你已经吃过某招好几次（memory 里那个数最大，且 most 就是它），可以 take_item 把屋里能吓人的东西收起来，或者 lock_room 把门锁上——这两招是防它，不是躲。
- 看到 memory 时先想一件事：它最常用哪招（most）。
  · most 是 tk（总动东西）→ 优先 take_item，把能挪的东西收起来；没有可收的就 lock_room。
  · most 是 illu（总让你看见东西）→ 优先 open_light 或 lock_room；盖鱼缸布只在它确实是鱼缸那边出事时用。
  · most 是 voice（总出声）→ 优先 call_family 或 check_room，别一个人待着。
- check_room 是最后手段：实在想不出别的才选它。
- 事情和鱼缸直接相关（水晃、缸里有动静、看见它在动）时，优先 cover_tank 或 watch。
- 快照里的 left 是本局剩余秒数；others 是另外两个人（在哪个房间、戒备多少、是不是已经怕到底）；objs 是这间屋里能挪动的东西，moved=true 表示这一局真的被动过。
- take_item 只有在 objs 里存在 moved=true 的东西时才能选；没有就别选它，否则等于空喊。
- reason 只写眼前这件具体事（例："它刚动了遥控器，先收走"），不要写自我怀疑、做梦、是不是在鱼缸里这类感慨。
只输出 JSON，不要多余文字。"""

SCHEMA_BASE = {
    "type": "object",
    "properties": {
        "npc": {"type": "string", "enum": ["mike", "anna", "mia"]},
        "action": {"type": "string", "enum": []},
        "line": {"type": "string"},
        "reason": {"type": "string"},
    },
    "required": ["npc", "action", "line", "reason"],
}

FEWSHOT = [
    {"role": "user", "content": json.dumps({"me": "mia", "round": 3, "happened": "鱼缸里的水自己晃了一下", "last": []}, ensure_ascii=False)},
    {"role": "assistant", "content": json.dumps({"npc": "mia", "action": "cover_tank", "line": "盖上你就出不来了。", "reason": "想把鱼缸关住"}, ensure_ascii=False)},
    {"role": "user", "content": json.dumps({"me": "anna", "round": 4, "happened": "厨房听见有人喊爸爸，她一个人", "last": ["guard_child"]}, ensure_ascii=False)},
    {"role": "assistant", "content": json.dumps({"npc": "anna", "action": "open_light", "line": "把灯都开着。", "reason": "怕黑，想看清"}, ensure_ascii=False)},
    {"role": "user", "content": json.dumps({"me": "mike", "round": 5, "happened": "厨房的碗自己掉地上了，老婆孩子在客厅", "last": ["check_room"]}, ensure_ascii=False)},
    {"role": "assistant", "content": json.dumps({"npc": "mike", "action": "call_family", "line": "都到客厅来。", "reason": "一个人不敢待，把人叫齐"}, ensure_ascii=False)},
    {"role": "user", "content": json.dumps({"me": "mike", "round": 6, "happened": "这已经是第三次电视自己开了，客厅只有他", "last": ["watch", "watch"]}, ensure_ascii=False)},
    {"role": "assistant", "content": json.dumps({"npc": "mike", "action": "open_light", "line": "灯全打开。", "reason": "想看清是什么在动"}, ensure_ascii=False)},
    {"role": "user", "content": json.dumps({"me": "anna", "round": 5, "happened": "遥控器又自己动了", "state": {"room": 0, "alone": False, "guard": 2},
        "memory": {"tk": 4, "illu": 1, "voice": 0, "most": "tk"}, "last": ["open_light"]}, ensure_ascii=False)},
    {"role": "assistant", "content": json.dumps({"npc": "anna", "action": "take_item", "line": "把这东西收起来。", "reason": "它老是动遥控器，先收走"}, ensure_ascii=False)},
    {"role": "user", "content": json.dumps({"me": "mike", "round": 6, "happened": "卧室的门自己开了，只有他一个人在里面", "state": {"room": 2, "alone": True, "guard": 3},
        "memory": {"tk": 2, "illu": 3, "voice": 1, "most": "illu"}, "last": ["watch", "open_light"]}, ensure_ascii=False)},
    {"role": "assistant", "content": json.dumps({"npc": "mike", "action": "lock_room", "line": "门锁上。", "reason": "一个人待着，先把门锁了"}, ensure_ascii=False)},
]


def ollama_chat(messages, schema, temperature=0.6, timeout=7):   # 2026-11-22：前端只有 8 秒，这里给 6 秒，超时就走兜底
    body = json.dumps({
        "model": MODEL, "messages": messages, "stream": False, "format": schema,
        "options": {"temperature": temperature, "num_ctx": 2048, "num_predict": 96},
        "keep_alive": "30m",   # 2026-11-22：别让 ollama 闲置 5 分钟就把模型卸了，玩家第一手会吃到冷启动兜底
    }).encode()
    req = urllib.request.Request(OLLAMA, data=body, headers={"Content-Type": "application/json"})
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = json.loads(r.read().decode())
    return json.loads(data["message"]["content"]), round(time.time() - t0, 2)


def decide(snap):
    npc = snap.get("me") if snap.get("me") in ACTIONS_BY_NPC else "mike"
    last = list(snap.get("last") or [])
    allowed = ACTIONS_BY_NPC[npc]
    schema = json.loads(json.dumps(SCHEMA_BASE))
    enum = list(allowed)
    random.shuffle(enum)
    schema["properties"]["action"]["enum"] = enum

    sysmsg = SYSTEM + "\n你是谁：" + PERSONA[npc] + "\n可用动作：\n" + "\n".join(f"- {a}：{DESC[a]}" for a in allowed)
    user = {"me": npc, "round": snap.get("round"), "left": snap.get("left"),
            "happened": snap.get("happened", ""),
            "state": snap.get("state", {}), "memory": snap.get("memory") or {},
            "others": snap.get("others") or [], "objs": snap.get("objs") or [],
            "last": last, "hint": "别重复最近的动作" if last else ""}
    msgs = [{"role": "system", "content": sysmsg}] + FEWSHOT + [{"role": "user", "content": json.dumps(user, ensure_ascii=False)}]

    out, ms = ollama_chat(msgs, schema)
    resampled = False
    if last and out.get("action") == last[-1]:
        # 2026-11-22：不再二次采样（会把延迟翻倍、还会顶爆前端超时），本地换一个不重复的动作
        alts = [a for a in allowed if a != last[-1]]
        if alts:
            out["action"] = alts[0]
            # 换了动作就必须换台词：否则面板里会出现"抱紧孩子 + 看看有没有异常"这种对不上的组合
            out["line"] = LINE_CN.get(alts[0], out.get("line") or "")
            out["reason"] = REASON_CN.get(out["action"], out.get("reason") or "")

    if out.get("action") not in allowed:
        out["action"] = allowed[0]
        out["reason"] = out.get("reason") or "兜底"
    out["npc"] = npc
    out["ms"] = ms
    out["resampled"] = resampled
    return out


class H(BaseHTTPRequestHandler):
    def _send(self, code, obj):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_OPTIONS(self):
        self._send(204, {})

    def do_GET(self):
        if self.path == "/health":
            self._send(200, {"ok": True, "model": MODEL})
        else:
            self._send(404, {"error": "not found"})

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(n).decode() if n else "{}"
        try:
            snap = json.loads(raw)
        except Exception as e:
            return self._send(400, {"error": "bad json", "detail": str(e)})
        if self.path != "/decide":
            return self._send(404, {"error": "not found"})
        t0 = time.time()
        try:
            out = decide(snap)
        except Exception as e:
            out = {"npc": snap.get("me", "mike"), "action": "watch", "line": "……",
                   "reason": "网关没赶上，按本地规则", "fallback": True, "error": str(e)[:200], "ms": -1}
        rec = {"t": time.strftime("%Y-%m-%dT%H:%M:%S"), "in": snap, "out": out, "wall": round(time.time() - t0, 2)}
        try:
            os.makedirs(os.path.dirname(LOG), exist_ok=True)
            with open(LOG, "a", encoding="utf-8") as f:
                f.write(json.dumps(rec, ensure_ascii=False) + "\n")
        except Exception:
            pass
        self._send(200, out)

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (time.strftime("%H:%M:%S"), fmt % args))


def _warm():
    try:
        decide({"me": "mike", "round": 1, "happened": "客厅的灯自己灭了一下", "state": {}, "last": []})
        print("[warmup] model loaded", flush=True)
    except Exception as e:
        print("[warmup] failed:", e, flush=True)


if __name__ == "__main__":
    import threading
    from http.server import ThreadingHTTPServer
    os.makedirs(os.path.dirname(LOG), exist_ok=True)
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), H)
    print(f"gateway v4 on 127.0.0.1:{PORT}, model={MODEL}", flush=True)
    threading.Thread(target=_warm, daemon=True).start()   # 2026-11-22：冷启动约 6 秒，先热一下
    srv.serve_forever()
