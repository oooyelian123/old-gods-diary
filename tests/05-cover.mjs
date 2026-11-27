// M1 4步法第3步新增测试：防备墙一级「盖缸」
// 单独跑（不挂进 all.mjs，保持 76 条口径）：
//   node 自测脚本/run.mjs 邪神复苏日记-第一章.html 自测脚本/05-cover.mjs [截图目录]
export default async function (t) {
  const C = JSON.parse(await t.ev('JSON.stringify(C)'));
  const near = (a, b, e = 0.051) => Math.abs(a - b) <= e;
  const J = async expr => JSON.parse(await t.ev('JSON.stringify(' + expr + ')'));
  const hasWords = (s, ...words) => words.every(word => s.includes(word));
  const hasNumbers = (s, ...values) => JSON.stringify((s.match(/\d+(?:\.\d+)?/g)||[]).map(Number)) === JSON.stringify(values);

  // 造一局可控的场景：非教学、三能力齐、钉住位置、灯全亮
  const setup = cover => t.ev(`resetMeta(); M.rounds=1; M.cover=${cover};
    M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;});
    S.lit=[true,true,true]; 1`);
  const gainOf = ab => t.ev(`(()=>{const n=S.npcs.find(q=>q.id==='mike');n.guard=0;n.calm=0;const b=S.scare;scare(n,'${ab}');return Math.round((S.scare-b)*10)/10;})()`);

  // —— 1. 常量与存档字段 ——
  t.ok(C.COVER_PENALTY === 0.6, 'C.COVER_PENALTY = 0.6（只削弱念力/幻觉）');
  await t.ev('resetMeta(); enterTitle(); 1');
  t.ok(await t.ev('M.cover') === 0, '新存档 cover=0（未盖缸）');

  // —— 2. 伤害：先算对口/情景加成，再乘 0.6；声音不乘 ——
  const base = C.SCARE_COUNTER * C.DECAY[0] * C.ALONE * C.LV_MULT[1];   // 迈克对口念力，独处，灯亮
  await setup(0);
  const tk0 = await gainOf('tk'), voice0 = await gainOf('voice');
  await setup(1);
  const tk1 = await gainOf('tk'), voice1 = await gainOf('voice');
  t.ok(near(tk0, Math.round(base * 10) / 10), '未盖缸：对口念力 = ' + tk0 + '（对口优先）');
  t.ok(near(tk1, Math.round(base * C.COVER_PENALTY * 10) / 10), '盖缸后：念力 ×0.6 = ' + tk1);
  t.ok(near(voice0, Math.round(base * 10) / 10) && near(voice1, voice0), '盖缸后声音不乘惩罚：' + voice1);

  // —— 3. bank()：只在第一个确认置 cover / 给预告 ——
  await t.ev(`resetMeta(); M.rounds=1; newRound(); S.newConfirms=['mia']; endRound('time'); 1`);
  const r1 = await J('S.result');
  t.ok(await t.ev('M.cover') === 1 && r1.coverNotice === 1, '第一个确认 → M.cover=1、结算预告一次');
  await t.ev(`newRound(); S.newConfirms=['anna']; endRound('time'); 1`);
  const r2 = await J('S.result');
  t.ok(await t.ev('M.cover') === 1 && r2.coverNotice === 0, '第二个确认 → 不再预告（只在首次显示）');

  // —— 4. 跨局保留（存档读回）——
  const before = await t.ev('JSON.stringify(M)');
  await t.reload();
  t.ok(await t.ev('JSON.stringify(M)') === before && await t.ev('M.cover') === 1, '刷新页面：盖缸状态跨局读回');

  // —— 5. 米娅台词（盖缸后第一局，只播一次）——
  await t.ev('resetMeta(); M.cover=1; M.rounds=1; M.organs.eyes=1; startRound(); 1');
  const line = await t.ev("S.npcs.find(n=>n.id==='mia').bubbleText");
  t.ok(typeof line === 'string' && line.includes('是不是有什么东西'), '米娅台词：' + line);
  t.ok(await t.ev('M.tips.coverLine') === 1, '台词只播一次（记入 tips）');

  // —— 6. 截图：盖缸布 / 结算预告 ——
  await t.ev('G.speed=1; 1');
  await t.sleep(300); await t.shot('50-cover-tank');
  await t.ev(`resetMeta(); M.rounds=1; newRound(); S.newConfirms=['mia']; S.scare=12; endRound('time'); S.overT=1; 1`);
  await t.sleep(300); await t.shot('51-cover-notice');
  const rr = await J('S.result');
  t.ok(rr.coverNotice === 1, '结算面板预告行对应的 result.coverNotice=1');

  // —— 7. 坐实门槛（R01）：等级不够 = 他还不信；等级够了 = 一定成 ——
  const gateSetup = () => t.ev(`resetMeta(); M.rounds=1; M.cover=0;
    M.organs.brain=1; M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;});
    S.lit=[true,true,true]; S.newConfirms=[]; S.cut=null; 1`);

  await gateSetup();
  const g1 = await J(`(()=>{
    const find=id=>S.npcs.find(q=>q.id===id);
    const anna=find('anna'), mike=find('mike'), mia=find('mia');
    return { annaOk:gateOk(anna), annaText:gateText(anna), annaCan:canConfirm(anna),
             mikeOk:gateOk(mike), mikeText:gateText(mike),
             miaOk:gateOk(mia), miaText:gateText(mia) };
  })()`);
  t.ok(g1.annaOk===false && hasWords(g1.annaText,'千目','Lv2') && g1.annaCan===false,
    '门槛未到：安娜千目 Lv1 → gateOk=false、gateText="千目 Lv2"、canConfirm=false（点不出确认）');
  t.ok(g1.mikeOk===false && hasWords(g1.mikeText,'大脑 Lv3','喉囊 Lv2') && g1.miaOk===true && g1.miaText==='',
    '门槛文案：迈克缺"大脑 Lv3+喉囊 Lv2"；米娅无门槛 gateOk=true、gateText 为空');

  await gateSetup();
  const g2 = await J(`(()=>{
    Object.values(C.CONFIRM_GATE).flat().forEach(([o,lv])=>{M.organs[o]=Math.max(M.organs[o]||0,lv)});
    const before=S.scare, out=[];
    for(const n of S.npcs) out.push({id:n.id, can:canConfirm(n), ok:doConfirm(n)});
    return {before, after:S.scare, out, conf:S.newConfirms.slice(), boost:S.boostCount};
  })()`);
  t.ok(g2.out.every(x=>x.can&&x.ok) && g2.after===g2.before+3*C.CONFIRM_POINTS && g2.conf.length===3 && g2.boost===3,
    '门槛齐了：同一局连点三次坐实全部成立，三次共 +3×CONFIRM_POINTS、没有第二次拦截');

  // —— 8. 恐惧升温（第 8 步 + 第 9 步修）：只按「本局」确认数加价，跨局必须清零 ——
  // 直接读 scare() 的返回值（精确 gain），不走 S.scare 差值取整；每次重建场景保证「同一动作」可比
  const boostSetup = conf => t.ev(`resetMeta(); M.rounds=1; M.cover=0;
    M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;});
    S.lit=[true,true,true]; ${conf} 1`);
  const rawGain = ab => t.ev(`(()=>{const n=S.npcs.find(q=>q.id==='mike');return scare(n,'${ab}');})()`);

  await boostSetup('');
  const bg0 = await rawGain('tk');
  await boostSetup("S.newConfirms.push('mia'); S.boostCount=1;");
  const bg1 = await rawGain('tk');
  await boostSetup("S.newConfirms.push('mia','anna'); S.boostCount=2;");
  const bg2 = await rawGain('tk');
  t.ok(bg0 > 0 && Math.abs(bg1 - bg0 * (1 + C.CONFIRM_BOOST)) < 1e-9,
    '本局 1 个确认：gain ' + bg0 + ' → ' + bg1 + '，恰好 ×' + (1 + C.CONFIRM_BOOST).toFixed(2));
  t.ok(Math.abs(bg2 - bg0 * (1 + 2 * C.CONFIRM_BOOST)) < 1e-9,
    '本局 2 个确认：gain → ' + bg2 + '，恰好 ×' + (1 + 2 * C.CONFIRM_BOOST).toFixed(2));

  // 跨局：上一局/上一章已经坐实过的人，不许把倍率带进新一局（第 9 步修的就是这个）
  const cross = await J(`(()=>{
    const fields=Object.keys(M).filter(k=>/boost|mul|fear/i.test(k));
    const scene=()=>{ newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
      S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;});
      S.lit=[true,true,true]; };
    resetMeta(); M.rounds=1; M.cover=0; M.organs.eyes=1; M.organs.throat=1;
    M.confirmed.mia=1; M.confirmed.mike=1; scene();
    const carried=M.confirmed.mia?1:0, bc=S.boostCount;
    const g=(()=>{const n=S.npcs.find(q=>q.id==='mike');return scare(n,'tk');})();
    return {fields,carried,bc,g};
  })()`);
  t.ok(cross.fields.length === 0 && cross.carried === 1 && cross.bc === 0 && Math.abs(cross.g - bg0) < 1e-9,
    '跨局清零：存档里有 2 个已坐实者，新一局 boostCount=0、gain 仍 ' + cross.g + '(×1.00)');

  // —— 9. R01 8.4：起手那一瞬的防备决定坐实（持久断言，走真实两连击）——
  // canStart 不含防备；起手把 g0 记进 n.c0，补招按 n.c0===0 判，不看补招前的 guard。
  // 用米娅（无门槛，配方 tk + illu）；两次 scare() 之间没有时间推进，天然在 COMBO_WINDOW 内。
  const comboSetup = guard => t.ev(`(()=>{
    resetMeta(); M.rounds=1; M.cover=0;
    M.organs.brain=1; M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;});
    S.lit=[true,true,true]; S.newConfirms=[]; S.boostCount=0; S.cut=null; S.floaters=[];
    const mia=S.npcs.find(q=>q.id==='mia');
    mia.guard=${guard}; mia.c0=null; mia.mark=null; return 1;
  })()`);
  const combo = bump => J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mia');
    const startOk=canStart(n), alone=npcsInRoom(n.room).length===1;
    scare(n,'tk');                                  // 起手：把这一瞬的防备记进 n.c0
    const c0=n.c0, beforeT=n.mark?n.mark.t:0, firstGuard=n.guard;
    ${bump}                                        // 补招前人为推高防备（只有 8.4-3 用）
    const beforeSecond=n.guard;
    scare(n,'illu');                                // COMBO_WINDOW 内补第二招
    return {startOk, alone, c0, beforeT, firstGuard, beforeSecond,
            conf:S.newConfirms.slice(), cut:!!S.cut, words:S.floaters.map(f=>f.s)};
  })()`);
  const failedWord = r => r.words.some(s=>hasWords(s,'戒备','太高'));

  await comboSetup(0);
  const q1 = await combo('');
  t.ok(q1.startOk && q1.alone && q1.c0===0 && q1.beforeT===C.COMBO_WINDOW && q1.conf.indexOf('mia')>=0 && q1.cut,
    '8.4-1 防备 0 起手、两招 '+C.COMBO_WINDOW+' 秒内接上 → 坐实成立（c0=0，米娅进 newConfirms）');

  await comboSetup(1);
  const q2 = await combo('');
  t.ok(q2.startOk && q2.alone && q2.c0===1 && q2.conf.length===0 && !q2.cut && failedWord(q2),
    '8.4-2 防备 1 起手、同样两招 → 不成立且飘「防备太高，没坐实」（c0=1，确认数 0）');

  await comboSetup(0);
  const q3 = await combo('n.guard=2;');
  t.ok(q3.startOk && q3.alone && q3.c0===0 && q3.beforeSecond===2 && q3.conf.indexOf('mia')>=0 && q3.cut,
    '8.4-3 防备 0 起手、补招前他防备升到 2 → 仍成立（判 c0，不判补招前 guard）');

  // —— 10. 第一分钟（R05）：绿圈条件 / 缺招判定 / 第一局结算文案（持久断言）——
  // 只调只读派生函数 readyFx / nextAbilityFx 与结算结构，不改 canConfirm、不改任何数值
  const minuteSetup = () => t.ev(`resetMeta(); M.rounds=1; M.cover=0;
    M.organs.brain=1; M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;});
    S.lit=[true,true,true]; S.newConfirms=[]; S.cut=null; 1`);

  await minuteSetup();
  const m1 = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mia');
    n.guard=0; const a={start:canStart(n),ready:readyFx(n)};
    n.guard=1; const b={start:canStart(n),ready:readyFx(n)};
    return {a,b,gate:gateOk(n),alone:npcsInRoom(n.room).length===1};
  })()`);
  t.ok(m1.gate && m1.alone && m1.a.start && m1.a.ready && m1.b.start && !m1.b.ready,
    '绿圈条件：米娅独处、门槛齐、防备 0 → readyFx 真；防备 1 → 假（canStart 两者都真，防备只在 canConfirm）');

  await minuteSetup();
  const m2 = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mia');
    n.guard=0; n.mark={ab:'tk',t:C.COMBO_WINDOW};
    const one=nextAbilityFx(n);
    n.mark=null;
    const none=nextAbilityFx(n);
    return {one,none};
  })()`);
  t.ok(m2.one==='illu' && m2.none===null,
    '缺招判定：只给念力时返回「缺幻觉」('+m2.one+')；两招都齐、无起疑时返回 null');

  // R05b：作者否掉三行面板，结算统一旧版。三条持久断言：
  // ① 渲染分支不再受 r.firstMinute 影响（源码里没有 firstMinute/「这一局」）；
  // ② 两个按钮文案为「去进化」「再来一局」；
  // ③ 「去进化」矩形罩住 (640,495)——三套脚本与 04-bot 硬编码该坐标进技能树。
  // 直接调 drawSettle(ctx) 让 btn() 把真实矩形注册进 G.btns，几何用实跑结果验。
  const m3 = await J(`(()=>{
    resetMeta(); M.rounds=0; M.cover=0;
    M.organs.brain=1; M.organs.eyes=1; M.organs.throat=1;
    M.treeSeen=1;                   // R08：第 10 节仍验「两按钮同款面板」，闸门单列到第 13 节
    newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.hits=2; S.scare=5; endRound('time'); S.overT=1;
    const src=drawSettle.toString();
    const uniform=!src.includes('firstMinute') && !src.includes('这一局');
    setScreen('settle');            // 清空 G.btns / G.primary
    const labels=[], oldBtn=btn;
    try { btn=(c,x,y,w,h,label,...rest)=>{labels.push(label);return oldBtn(c,x,y,w,h,label,...rest)}; drawSettle(ctx); }
    finally { btn=oldBtn; }
    const bs=G.btns.map(b=>({x:b.x,y:b.y,w:b.w,h:b.h}));
    const hit=bs.find(b=>640>=b.x&&640<b.x+b.w&&495>=b.y&&495<b.y+b.h);
    return {uniform, labels, n:bs.length, hit:!!hit,
            primaryIsTree:String(G.primary).includes('openTree')};
  })()`);
  t.ok(m3.uniform && m3.labels.length===2 && hasWords(m3.labels[0],'进化') && hasWords(m3.labels[1],'再来')
       && m3.n===2 && m3.hit && m3.primaryIsTree,
    'R05b 结算面板：第一局与后续局同一面板（源码无 firstMinute 分支/「这一局」）；两按钮「去进化」「再来一局」；「去进化」矩形含 (640,495) 且主按钮仍 openTree');

  // —— 11. R06 反应层：走路 / 被吓反应 / 房间绑定 / 提示位置（持久断言）——
  // 11-1 跨房走路：n.room 立即变成目标房间（npcsInRoom/canConfirm/bot 靠它），坐标走插值，
  //      G26：原房间门口淡出 1.60s → 新房间门口淡入 1.60s，共 3.2s 走完、fade 回 1
  await t.ev(`resetMeta(); M.rounds=1; M.cover=0;
    M.organs.brain=1; M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;}); 1`);
  const w1 = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='anna');          // 安娜有厨房/客厅/走廊三处 spot
    const r0=n.room, x0=n.x;
    startWalk(n,3);                                  // 直派走廊 spot（room 2）
    const imm={room0:r0,room:n.room,walking:n.walking,phase:n.walk.phase,x:n.x};
    updateRound(0.3);                                // 淡出段中途
    const mid={x:n.x,fade:n.fade,room:n.room,walking:n.walking};
    updateRound(1.5); updateRound(1.7);              // G26：out 1.6s + in 1.6s；切段余量不结转，末段给足
    const end={room:n.room,walking:n.walking,fade:n.fade,x:n.x,y:n.y};
    return {imm,mid,end,x0};
  })()`);
  t.ok(w1.imm.walking && w1.imm.room===2 && w1.imm.room!==w1.imm.room0 && w1.imm.phase==='out',
    'R06-1a 跨房走路：startWalk 一瞬间 n.room 已是新房间、walking=true（不瞬移、room 语义不变）');
  t.ok(w1.mid.walking && w1.mid.fade<1 && w1.mid.x!==w1.imm.x,
    'R06-1b 淡出段：人还在走（x 在变）、透明度在降（fade<1），不从墙上瞬移过去');
  t.ok(!w1.end.walking && w1.end.fade===1 && w1.end.room===2 && Math.abs(w1.end.x-w1.imm.x)>50,
    'R06-1c 跨房淡出/淡入各 1.6 秒（G26 放慢）：3.3s 后 walking=false、fade 回 1、人落在走廊新位置');

  // 11-2 同房走路：G16⑥ 慢到 3.0 秒插值（起步/落脚缓动）+ 到达
  const w2 = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mia');
    const x0=n.x,y0=n.y;
    startWalk(n,1);                                  // 米娅走廊内换点（room 2 内）
    const same=n.walk.phase==='same', dur=n.walk.dur;
    updateRound(1.5);
    const midX=n.x;
    updateRound(1.5);
    return {same,dur,x0,y0,midX,x1:n.x,y1:n.y,walking:n.walking};
  })()`);
  t.ok(w2.same && w2.dur===3.0 && w2.midX>w2.x0 && w2.midX<w2.x1 && !w2.walking,
    'R06-2 同房走路：G16⑥ 慢到 3.0 秒插值（中途 x 在起终点之间）、走完落地');

  // 11-3 被吓反应：scare 后反应计时 >0，0.6 秒后归零；幻觉台词每局只播一次
  const r1v = await J(`(()=>{
    resetMeta(); M.rounds=1; M.cover=0;
    M.organs.brain=1; M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;});
    S.lit=[true,true,true]; S.reactSaid={tk:0,illu:0,voice:0};
    const n=S.npcs.find(q=>q.id==='mia'); n.guard=0;
    scare(n,'tk');
    const after={react:n.react,ab:n.reactAb};
    scare(n,'illu');                                  // 幻觉：台词「谁在那儿……」每局一次
    const said1={bubble:n.bubbleText, once:S.reactSaid.illu};
    n.guard=0; n.calm=0;                              // 清防备：别让第二吓把人吓到盯缸（盯缸会说别的台词）
    scare(n,'illu');                                  // 同局第二次：不再播反应台词（气泡是普通受惊台词）
    const said2={bubble:n.bubbleText, once:S.reactSaid.illu};
    S.cut=null;                                       // 清掉坐实演出（cut 期间停表，会挡住 updateRound）
    updateRound(0.7);                                 // 0.6s 反应窗过去
    const zero=n.react;
    return {after,said1,said2,zero};
  })()`);
  t.ok(r1v.after.react===0.6 && r1v.after.ab==='tk' && r1v.zero===0,
    'R06-3 被吓有反应：scare 后反应计时 '+r1v.after.react+' 秒，0.6 秒后归零（只做表现，不参与判定）');
  t.ok(hasWords(r1v.said1.bubble,'谁','那儿') && r1v.said1.once===1 && r1v.said2.once===1 && !hasWords(r1v.said2.bubble,'谁','那儿'),
    'R06-4 反应台词每类每局只播一次：第二吓不再播「谁在那儿……」（S.reactSaid 计数不变，气泡回到普通受惊台词）');

  // 11-5 房间绑定：0 房遥控器拖到 x=900，路上被墙卡住，松手后 x 仍 ≤ 440，并飘「隔着一堵墙，够不着」
  const b1 = await J(`(()=>{
    resetMeta(); M.rounds=1; M.cover=0;
    M.organs.brain=1; M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;});
    const o=S.objs.find(q=>q.id==='remote');          // room 0，边界 0–440
    S.drag={o,sx:o.x,sy:o.y,moved:true};
    roundMove({x:900,y:500});                         // 往走廊方向拖
    const midX=o.x, tip=S.floaters.map(f=>f.s).join('|');
    roundUp();                                        // 松手判定照旧（tkHit）
    return {midX,afterX:o.x,tip,drag:S.drag===null};
  })()`);
  t.ok(b1.midX<=440 && b1.afterX<=440 && b1.drag && hasWords(b1.tip,'墙','够不着'),
    'R06-5 道具绑房间：遥控器拖到 x=900 被卡在墙边（x≤440），飘「隔着一堵墙，够不着」，松手判定不变');

  // 11-6 提示框在顶部：drawHint 返回几何，y 在 50–120（跟吊灯同一带，不贴底、不挡 HUD 三格）
  const h1 = await J(`(()=>{
    tipNow('R06 提示位置测试：这条框应该出现在顶部吊灯那一带。',3);
    return drawHint(ctx);
  })()`);
  t.ok(h1 && h1.y>=50 && h1.y<120,
    'R06-6 提示框挪到顶部：drawHint 实测 y='+h1.y+'（<120，不再贴底 708）');

  // —— 12. R07 表现层：短提示 / 门洞 / 盯缸 / 顶栏状态 / 冷却读数 ——
  const r7hint = await J(`(()=>{
    resetMeta(); M.rounds=1; M.cover=0; M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round'); S.banner=null; S.hint=null; S.hintQ=[];
    tip('这是一句第 2 局绝不该完整显示的长规则说明文字',8,'decay');
    const text=S.hint.text, life=S.hint.t;
    updateRound(2.6);
    return {text,len:text.length,life,gone:S.hint===null};
  })()`);
  t.ok(r7hint.len<=12 && r7hint.life===2.5 && r7hint.gone,
    'R07-1 第 2 局提示短词化：「'+r7hint.text+'」'+r7hint.len+' 字（≤12），2.5 秒后自动淡出');

  const r7doors = await J('DOORS.map(d=>({x:d.x,y:d.y,w:d.w,h:d.h}))');
  t.ok(r7doors.length===2 && Math.abs(r7doors[0].x-440)<=2 && Math.abs(r7doors[1].x-880)<=2
       && r7doors.every(d=>d.w===46 && d.y===470 && d.h===90),
    'R07-2 两个门洞常量存在：x=440/880、宽 46、地面带 y=470–560（纯视觉）');

  const r7marks = await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    const n=S.npcs[0]; n.broken=true; n.guard=C.GUARD_MAX; n.fade=1; n.hidden=false; n.top=100; n.mark=null;
    M.confirmed[n.id]=0; S.newConfirms=[];
    const calls=[]; const oldR=R;
    try{ R=(...a)=>{calls.push(a);return oldR(...a)}; drawNpcMarks(bx,n,0); }finally{ R=oldR; }
    return {calls,broken:n.broken,guard:n.guard,danger:COL.danger,fx:Math.round(n.x/4)-1,top:n.top,
      marksSrc:drawNpcMarks.toString(),spriteSrc:personSprite.toString()};
  })()`);
  const r7red=r7marks.calls.filter(a=>a[5]===r7marks.danger), r7pupil=r7marks.calls.filter(a=>a[5]==='#1a1418');
  t.ok(r7marks.calls.length===4 && r7red.length===2 && r7pupil.length===2
       && r7red.every(a=>a[3]===4 && a[4]===4 && a[2]===r7marks.top-7)
       && r7pupil.every(a=>a[3]===2 && a[4]===2 && a[2]===r7marks.top-6)
       && Math.abs(r7red[0][1]-r7red[1][1])===10
       && !r7marks.spriteSrc.includes('COL.danger') && !r7marks.spriteSrc.includes("face==='broken'")
       && !r7marks.marksSrc.includes('top-9,3,3'),
    'R07-3（G16⑤）红眼移到头顶：2 个 4×4 红底 + 2 个 2×2 黑瞳、间距 10px、中心 y=top-5（红块顶边 top-7）；脸部不再画红眼');

  const r7broken = await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    for(const n of S.npcs) breakDown(n);
    return {lines:S.brokenLines.slice(),unique:new Set(S.brokenLines).size,
      every:S.npcs.every(n=>n.bubbleText===S.brokenLines[S.npcs.indexOf(n)]),
      floater:S.floaters.map(f=>f.s)};
  })()`);
  t.ok(r7broken.lines.length===3 && r7broken.unique===3 && r7broken.every
       && r7broken.floater.length===4
       && r7broken.floater.filter(s=>hasWords(s,'盯上鱼缸')&&!/余震|每人|最多|\d/.test(s)).length===3
       && r7broken.floater.filter(s=>hasWords(s,'三个人','鱼缸','谁也没说话')&&!/[（()）]/.test(s)).length===1,
    'R07-4 同局三人盯缸台词各一句且不重复；飘 3 句「他盯上鱼缸了！」+ 1 句三人同缸台词，不飘机制长句');

  const r7hud = await J(`(()=>{
    const seen=[]; const oldText=text;
    try{ text=(c,s,...a)=>{seen.push(s);return oldText(c,s,...a)}; drawHUD(ctx); }finally{ text=oldText; }
    return {readouts:seen.filter(s=>typeof s==='string'&&s.indexOf('/s')>=0),
      stare:seen.filter(s=>s==='盯鱼缸').length};
  })()`);
  t.ok(r7hud.readouts.length===0 && r7hud.stare===3,
    'R07-5 顶栏不再有产出读数：三人盯缸各显示「盯鱼缸」，无 +0.5/s（G07 删余震）');

  const r7cd = await J(`(()=>{
    S.cd.illu=1.2; S.cd.voice=1.4; S.floaters=[];
    castIllu(500,400); castVoice(500,400);
    const src=castIllu.toString()+castVoice.toString();
    return {floaters:S.floaters.length,noCooldownFloater:!/floater\\([^)]*冷却/.test(src)&&!/['"][^'"\\r\\n]*冷却[^'"\\r\\n]*['"]/.test(src),
      slotReadout:drawHUD.toString().includes("cd.toFixed(1)+'s'")};
  })()`);
  t.ok(r7cd.floaters===0 && r7cd.noCooldownFloater && r7cd.slotReadout,
    'R07-6 幻觉/声音冷却不再 floater，保留 deny 并改能力槽读数');

  // —— 13. R08 流程闸门 / 走路放慢 / 按钮降级（持久断言）——
  const r8a = await J(`(()=>{
    resetMeta();
    const fresh=freshMeta().treeSeen;
    localStorage.setItem(C.SAVE_KEY,JSON.stringify({v:2,organs:{brain:1,eyes:0,throat:0},confirmed:{}}));
    const legacy=loadMeta().treeSeen;                 // 老存档没有 treeSeen 字段，Object.assign 补 0
    resetMeta(); openTree();
    return {fresh,legacy,after:M.treeSeen,persisted:loadMeta().treeSeen,screen:G.screen};
  })()`);
  t.ok(r8a.fresh===0 && r8a.legacy===0 && r8a.after===1 && r8a.persisted===1 && r8a.screen==='tree',
    'R08-1 treeSeen 闸门存档：新档 0、老档补 0；openTree() 后置 1 且 save 后刷新仍为 1');

  const r8b = await J(`(()=>{
    resetMeta(); M.rounds=0; M.treeSeen=0; M.cover=0;
    M.organs.brain=1; M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.hits=2; S.scare=5; endRound('time'); S.overT=1;
    const rect=bs=>bs.map(b=>({x:b.x,y:b.y,w:b.w,h:b.h,fn:String(b.fn)}));
    setScreen('settle'); drawSettle(ctx);
    const before=rect(G.btns);
    G.btns=[]; G.primary=null; M.treeSeen=1; drawSettle(ctx);
    const after=rect(G.btns);
    const hitOf=bs=>bs.find(b=>640>=b.x&&640<b.x+b.w&&495>=b.y&&495<b.y+b.h);
    const a=hitOf(before), b=hitOf(after);
    const replay=after.find(q=>q.fn.includes('startRound'));
    return {before,after,hitBefore:!!a,hitAfter:!!b,
      aRect:a?[a.x,a.y,a.w,a.h]:null, bRect:b?[b.x,b.y,b.w,b.h]:null,
      replay:replay?[replay.x,replay.y,replay.w,replay.h]:null,
      primaryIsTree:String(G.primary).includes('openTree')};
  })()`);
  t.ok(r8b.before.length===1 && !r8b.before.some(b=>b.fn.includes('startRound')) && r8b.hitBefore
       && r8b.after.length===2 && r8b.hitAfter && r8b.primaryIsTree
       && JSON.stringify(r8b.aRect)===JSON.stringify(r8b.bRect)
       && JSON.stringify(r8b.aRect)===JSON.stringify([540,468,180,54]),
    'R08-2 闸门：treeSeen=0 只有去进化（点再来一局区域无 startRound），treeSeen=1 才有两按钮；(640,495) 两种状态都命中同一去进化矩形 '+JSON.stringify(r8b.aRect));

  t.ok(JSON.stringify(r8b.replay)===JSON.stringify([740,473,140,44]),
    'R08-3 再来一局降级：实测矩形 '+JSON.stringify(r8b.replay)+'（140×44、x+400、与去进化同中心 y=495）');

  const r8d = await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9});
    const a=S.npcs.find(q=>q.id==='anna'), m=S.npcs.find(q=>q.id==='mia');
    startWalk(a,3);                                   // 跨房：淡出 + 淡入
    const cross={dur:a.walk.dur,then:a.walk.then.dur,room:a.room};
    startWalk(m,1);                                   // 同房：直线插值
    const same=m.walk.dur, samePhase=m.walk.phase;
    const src=drawSettle.toString().split(String.fromCharCode(10)).find(s=>s.includes('再来')&&s.includes('btn('))||'';
    return {cross,same,samePhase,src};
  })()`);
  t.ok(r8d.same===3.0 && r8d.samePhase==='same' && r8d.cross.dur===1.60 && r8d.cross.then===1.60,
    'R08-4 走路节奏：同房 3.0s、跨房 1.6+1.6（G26 放慢，别像被吓跑）；n.room 仍立即改。实测 '
      + r8d.same + 's / ' + r8d.cross.dur + 's + ' + r8d.cross.then + 's');
  t.ok(r8d.src.includes('if(M.treeSeen)') && r8d.src.includes('size:15')
       && !r8d.src.includes('primary:true') && !r8d.src.includes("edge:'#56608a'"),
    'R08-5 再来一局样式降级：条件渲染 + 字号15 + 无主按钮标记 + 无灰色描边 → '+r8d.src.trim());

  // —— 14. R09 BGM：内嵌、单实例、用户启动、静音与结算音量 ——
  await t.reload();
  const audioSource = await J(`({prefix:BGM_SRC.slice(0,23),length:BGM_SRC.length,
    bytes:atob(BGM_SRC.split(',')[1]).length,
    constructors:(document.scripts[0].textContent.match(/new Audio\\(/g)||[]).length,
    idle:bgm===null&&!bgmStarted})`);
  t.ok(audioSource.prefix==='data:audio/mpeg;base64,' && audioSource.length===960971 && audioSource.bytes===720711,
    'R09-14a 内嵌音源：23字符前缀 + 960948字符base64，解码720711字节，合计960971字符');
  t.ok(audioSource.constructors===1 && audioSource.idle,
    'R09-14b 全文件只一处 new Audio；刷新标题页不自动创建或播放');
  await t.ev('if(M.mute) toggleMute(); resetMeta(); enterTitle(); 1');
  await t.click(640,430);
  await t.sleep(450);
  const introSilent=await J(`({screen:G.screen,bgm:bgm===null,started:bgmStarted})`);
  await t.click(1222,32);
  await t.sleep(450);
  const audioStart=await J(`({screen:G.screen,loop:bgm&&bgm.loop,volume:bgm&&bgm.volume,
    playing:bgm&&!bgm.paused,duration:bgm&&bgm.duration,started:bgmStarted})`);
  t.ok(introSilent.screen==='intro' && introSilent.bgm && !introSilent.started
       && audioStart.screen==='round' && audioStart.loop && audioStart.volume===0.50 && audioStart.playing
       && audioStart.started && Math.abs(audioStart.duration-60)<0.2,
    'R09-14c（G12 改期望）点开始进开场不放音乐；跳过进第一局才播约60秒循环，loop=true、volume=0.50');
  const audioMute=await J(`(()=>{ const original=bgm; toggleMute();
    const off=M.mute&&bgm.paused&&(!AU.master||AU.master.gain.value===0);
    startBgm(); const staysOff=bgm.paused;
    toggleMute(); return {off,staysOff,same:bgm===original,on:!M.mute&&!bgm.paused}; })()`);
  t.ok(audioMute.off && audioMute.staysOff && audioMute.same && audioMute.on,
    'R09-14d 静音停音乐与音效，静音状态不重启；解除静音复用同一个音频实例');
  const audioLevels=await J(`(()=>{
    startRound(); S.hits=2; S.scare=5; endRound('time'); S.overT=1;
    drawSettle(ctx); const settle=bgm.volume;
    openTree(); const tree=bgm.volume;
    startRound(); const round=bgm.volume;
    endRound('time'); S.overT=1; drawSettle(ctx);
    toggleMute(); toggleMute(); const unmutedSettle=bgm.volume;
    return {settle,tree,round,unmutedSettle}; })()`);
  t.ok(audioLevels.settle===0.16 && audioLevels.tree===0.50 && audioLevels.round===0.50 && audioLevels.unmutedSettle===0.16,
    'R09-14e 结算0.16，退出至树/下一局0.50；结算中解除静音仍0.16');
  await t.ev('save(); 1'); await t.reload(); await t.click(640,430); await t.sleep(250);
  t.ok(await t.ev("G.screen==='tree' && bgmStarted && bgm.loop && !bgm.paused && bgm.volume===0.50"),
    'R09-14f 刷新后点击继续也启动音乐，进入技能树');

  // —— 15. R09 引导、跨房、日常姿态、成长门槛 ——
  const firstHints=await J(`(()=>{
    resetMeta(); M.rounds=1; M.organs.eyes=1; startRound();
    const first=S.hint.text, duration=S.hint.t;
    S.hint=null; S.hintQ=[]; tip('原始长提示',10,'illu'); const later=S.hint;
    M.organs.throat=1; S.hint=null; tip('原始声音提示',10,'voice'); const voice=S.hint.text;
    save(); return {first,duration,later:later.text,laterTime:later.t,voice,persisted:loadMeta().tips.illu}; })()`);
  t.ok(firstHints.first.includes('幻觉') && firstHints.first.includes('念力') && firstHints.first.length<=28
       && firstHints.duration>2.5 && hasWords(firstHints.later,'换','招') && firstHints.laterTime===2.5
       && firstHints.voice.includes('房间') && firstHints.voice.length<=28 && firstHints.persisted===1,
    'R09-15a 首次能力提示≤28字，千目讲清两招；后续恢复2.5秒短词，已看状态存档');
  await comboSetup(0);
  const guide=await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mia'); scare(n,'tk');
    const current={guard:n.guard,ready:readyFx(n),next:nextAbilityFx(n),mark:!!n.mark};
    let brackets=0; const old=npcBracket;
    try{ npcBracket=(...args)=>{brackets++;return old(...args)}; n.fade=1; drawNpcMarks(bx,n,0.1); }
    finally{npcBracket=old;}
    n.mark.t=0; const expired=nextAbilityFx(n); n.mark=null;
    return {current,brackets,expired,outside:nextAbilityFx(n)}; })()`);
  t.ok(guide.current.guard===1 && !guide.current.ready && guide.current.next==='illu'
       && guide.current.mark && guide.brackets>0 && guide.expired===null && guide.outside===null,
    'R09-15b 防备升1后保留人物与能力槽补招信号，绿圈仍关闭；窗口到期收起');
  const doors=await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    const a=S.npcs.find(n=>n.id==='anna');
    const routes=[[2,0,440],[0,2,440],[0,3,880],[3,0,880]];
    return routes.map(([from,to,boundary])=>{
      const p=a.def.spots[from]; a.room=p.room; a.x=p.x; a.y=p.y; a.walking=false;
      startWalk(a,to); const sign=Math.sign(boundary-p.x||1);
      return {boundary,exit:a.walk.x1,enter:a.walk.then.x,sign,room:a.room,target:a.def.spots[to].room};
    }); })()`);
  t.ok(startWalkHasOldRoom(await t.ev('startWalk.toString()')) && doors.every(d=>d.exit===d.boundary-14*d.sign
       && d.enter===d.boundary+14*d.sign && d.room===d.target),
    'R09-15c 原房间oldRoom决定公共墙：客厅↔厨房440、厨房↔走廊880，四向出入口正确');
  function startWalkHasOldRoom(src){ return src.includes('oldRoom=n.room') && src.includes('p.room>oldRoom'); }
  const daily=await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;n.fade=1;});
    const before=S.npcs.map(dailyPose), n=S.npcs[0];
    scare(n,'tk'); const interrupted=dailyPose(n); updateRound(2);
    const restored=dailyPose(n); n.walking=true; const walking=dailyPose(n); n.walking=false;
    n.broken=true; const broken=dailyPose(n);
    return {before,interrupted,restored,walking,broken,drawn:drawNpc.toString().includes('prop:dailyPose(n)')}; })()`);
  t.ok(JSON.stringify(daily.before)===JSON.stringify(['remote','cloth','phone']) && daily.interrupted===null
       && daily.restored==='remote' && daily.walking===null && daily.broken===null && daily.drawn,
    'R09-15d 三人日常姿态存在且接入绘制；受惊/走路/盯缸打断，平静后恢复');
  const cards=await J(`(()=>{
    resetMeta(); openTree(); const seen=[]; const old=text;
    try{ text=(c,s,...a)=>{seen.push({s,w:textW(c,s,a[2],a[5])});return old(c,s,...a)}; drawTree(); }
    finally{text=old;}
    const before=seen.map(q=>q.s).filter(s=>s.includes('需要'));
    M.organs.brain=3; M.organs.eyes=2; M.organs.throat=2; seen.length=0;
    try{ text=(c,s,...a)=>{seen.push({s,w:textW(c,s,a[2],a[5])});return old(c,s,...a)}; drawTree(); }
    finally{text=old;}
    return {before,after:seen.filter(q=>q.s.includes('需要'))}; })()`);
  t.ok(cards.before.length===3 && cards.before.every(s=>/Lv[23]/.test(s)&&!s.includes('已达标'))
       && cards.after.length===3 && cards.after.every(q=>/Lv[23]/.test(q.s)&&q.s.includes('已达标')&&q.w<=148),
    'R09-15e 成长卡实画所需等级（迈克要大脑 Lv3）与达标状态；完整文字不越出160像素卡片');

  // —— 16. R10 首局之后：开场无音乐 / 提示下移 / 戒备看得见 / 跨房不瞬移 ——
  const introAudio=await J(`(()=>{
    if(M.mute) toggleMute();
    resetMeta(); startRound(); const roundPlaying=!!bgm&&!bgm.paused;
    startIntro(); const intro={paused:bgm.paused,started:bgmStarted};
    toggleMute(); toggleMute(); const afterUnmute=bgm.paused;
    while(G.screen==='intro') introNext();
    return {roundPlaying,intro,afterUnmute,screen:G.screen,playing:!bgm.paused,volume:bgm.volume,
      introSrc:startIntro.toString().includes('startBgm'),roundSrc:startRound.toString().includes('startBgm()')}; })()`);
  t.ok(introAudio.roundPlaying && introAudio.intro.paused && !introAudio.intro.started && introAudio.afterUnmute
       && introAudio.screen==='round' && introAudio.playing && introAudio.volume===0.50
       && !introAudio.introSrc && introAudio.roundSrc,
    'R10-16a 开场动画不放音乐：重玩进开场时停掉、开场中解除静音也不播；进第一局才启动（0.50）');
  const hintPos=await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    tipNow('R10 提示位置测试',3); const round=drawHint(ctx);
    resetMeta(); newRound(); setScreen('round'); const tut=S.tutorial;
    tipNow('R10 教学提示位置测试',3); const tutorial=drawHint(ctx);
    return {HINT_Y,round:round.y,tut,tutorial:tutorial.y,literal:/y=56/.test(drawHint.toString())}; })()`);
  t.ok(hintPos.HINT_Y===92 && hintPos.round===92 && hintPos.tut && hintPos.tutorial===56 && !hintPos.literal,
    'R10-16b 提示框下移到顶栏之下：非教学局 y=HINT_Y='+hintPos.round+'；教学局保持 y='+hintPos.tutorial);
  const guardFx=await J(`(()=>{
    const count=()=>S.floaters.filter(f=>f.s.includes('戒备') && /\\+\\s*1(?!\\d)/.test(f.s)).length;
    resetMeta(); M.rounds=1; M.cover=0; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;});
    const mk=S.npcs.find(q=>q.id==='mike'); const seq=[];
    for(let i=0;i<3;i++){ const g0=mk.guard; scare(mk,'tk'); seq.push([g0,mk.guard,count()]); }
    const fl=S.floaters.find(f=>f.s.includes('戒备') && /\\+\\s*1(?!\\d)/.test(f.s));
    resetMeta(); newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    const tm=S.npcs.find(q=>q.id==='mike'); scare(tm,'tk');
    return {seq,broken:mk.broken,color:fl&&fl.color,guardCol:COL.guard[0],tutorial:S.tutorial,tutCount:count(),tutGuard:tm.guard}; })()`);
  // 2026-11-18：教学局也要飘「戒备 +1」——第二步的「等黄符号消失」就在用这个状态，
  // 不飘的话玩家先看见符号、后听到解释。长机制提示仍只在正式局讲（见 G05-22b）。
  t.ok(JSON.stringify(guardFx.seq)===JSON.stringify([[0,1,1],[1,2,2],[2,3,2]]) && guardFx.broken
       && guardFx.color===guardFx.guardCol && guardFx.tutorial && guardFx.tutGuard===1 && guardFx.tutCount===1,
    'R10-16c 戒备 0→1、1→2 各飘一次「戒备 +1」（黄），2→3 盯缸不飘；教学局也飘（符号先出现就得先有因） → '+JSON.stringify(guardFx.seq));
  const alertTip=await J(`(()=>{
    resetMeta(); M.rounds=1; M.cover=0; M.tips.alone=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;});
    const mk=S.npcs.find(q=>q.id==='mike'); scare(mk,'tk');
    const h=S.hint; const at1={id:h&&h.id,text:h&&h.text,t:h&&h.t,guard:mk.guard,seen:M.tips.guard1};
    S.hint=null; S.hintQ=[]; scare(mk,'tk');
    const again=(S.hint&&S.hint.id==='guard1')||S.hintQ.some(q=>q.id==='guard1');
    return {at1,again}; })()`);
  t.ok(alertTip.at1.id==='guard1' && alertTip.at1.guard===1 && alertTip.at1.seen===1
       && alertTip.at1.text.length<=20 && hasWords(alertTip.at1.text,'提防','值钱') && !alertTip.again,
    'R10-16d + G09⑩ 第一次加戒备（guard=1）给短提示「'+alertTip.at1.text+'」（≤20字、整局一次），旧 alert 长句按追加单作废');
  const miaWalk=await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>n.dwell=1e9);
    const m=S.npcs.find(n=>n.id==='mia'), p=m.def.spots[0];
    m.spot=0; m.room=p.room; m.x=p.x; m.y=p.y; m.walking=false; m.fade=1;
    startWalk(m,2);
    const w={room:m.room,out:m.walk.dur,inn:m.walk.then.dur,exit:m.walk.x1,enter:m.walk.then.x};
    const vis=new Set(); let kitchen=0, outRooms=new Set(), t=0;
    while(m.walking&&t<5){ updateRound(1/60); t+=1/60;
      if(m.fade>0.05){ vis.add(roomOf(m.x)); if(roomOf(m.x)===1) kitchen++; }
      if(m.walk&&m.walk.phase==='out') outRooms.add(roomOf(m.x)); }
    return {...w,vis:[...vis].sort(),kitchen,outRooms:[...outRooms],t:+t.toFixed(2),endRoom:roomOf(m.x)}; })()`);
  // G37 起：隔一间房的人先落中间房间再继续，这里改成验「真的走过厨房」
  t.ok(miaWalk.room===1 && miaWalk.kitchen>0 && JSON.stringify(miaWalk.vis)==='[0,1,2]'
       && miaWalk.endRoom===0 && miaWalk.t>4.5 && miaWalk.t<5.6,
    'R10-16e 米娅走廊→鱼缸改走两段：先落厨房（可见 ' + miaWalk.kitchen + ' 帧）、再从厨房进客厅，全程约 5 秒，不再一步横穿');
  const nearestCall=await J(`(()=>{
    resetMeta(); M.rounds=1; M.organs.throat=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;placeNpc(n,0);});
    const [m,a,b]=S.npcs; placeNpc(m,2); m.room=1; m.x=450; m.guard=2;
    a.x=600; b.x=1000; castVoice(400,250);
    return {called:S.npcs.filter(n=>n.walk&&n.walk.called).map(n=>n.id),
      room:a.room,guard:a.guard,movedHigh:m.walking,movedFar:b.walking}; })()`);
  t.ok(JSON.stringify(nearestCall.called)==='["anna"]' && nearestCall.room===0 && nearestCall.guard===0
       && !nearestCall.movedHigh && !nearestCall.movedFar,
    'G01-17a 只叫其他房间中最近的低戒备家人；较近但戒备2的迈克不理，远处米娅不动');
  const arrivals=await J(`(()=>{
    const results=[];
    for(const guard of [0,1]){
      resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
      S.npcs.forEach(n=>{n.dwell=1e9;placeNpc(n,0);n.guard=3;n.broken=true;});
      const n=S.npcs[1]; n.guard=guard; n.broken=false;
      castVoice(350,250);
      for(let i=0;i<195;i++) updateRound(0.01);
      const before={walking:n.walking,guard:n.guard};
      for(let i=0;i<10;i++) updateRound(0.01);
      const fs=S.floaters.filter(f=>f.s.includes('戒备') && /\\+\\s*1(?!\\d)/.test(f.s));
      const after={walking:n.walking,guard:n.guard,calm:n.calm,count:fs.length,color:fs[0]&&fs[0].color};
      for(let i=0;i<10;i++) updateRound(0.01);
      results.push({before,after,final:n.guard,count:S.floaters.filter(f=>f.s.includes('戒备') && /\\+\\s*1(?!\\d)/.test(f.s)).length,color:COL.guard[0]});
    }
    return results; })()`);
  t.ok(arrivals.every((r,i)=>r.before.walking && r.before.guard===i && !r.after.walking
       && r.after.guard===i+1 && r.after.calm<0.1 && r.after.count===1 && r.after.color===r.color
       && r.final===i+1 && r.count===1),
    'G01-17b 到达才加戒备：0→1、1→2；黄色「戒备 +1」各一次，安静计时归零，走路未结束不收费');
  const ignoreCall=await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach((n,i)=>{placeNpc(n,0);n.dwell=1e9;n.guard=i===1?3:2;n.broken=i===1;});
    placeNpc(S.npcs[0],2);
    const before=S.npcs.map(n=>[n.x,n.y,n.room,n.guard]); castVoice(200,250);
    return {before,after:S.npcs.map(n=>[n.x,n.y,n.room,n.guard]),walking:S.npcs.some(n=>n.walking),
      ignored:S.floaters.filter(f=>f.s.includes('没听见')).map(f=>f.sub),hits:S.hits}; })()`);
  t.ok(JSON.stringify(ignoreCall.before)===JSON.stringify(ignoreCall.after) && !ignoreCall.walking
       && ignoreCall.ignored.length===3 && ignoreCall.ignored.every(s=>hasWords(s,'戒备','太高')) && ignoreCall.hits===0,
    'G01-17c 戒备2、满3且盯缸者均不理：位置与戒备不变，头顶「装作没听见」＋「戒备太高，稍等一下」');
  const callRoutes=await J(`(()=>{
    const rows=[];
    for(let i=0;i<3;i++) for(let target=0;target<3;target++){
      resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
      S.npcs.forEach(n=>{n.dwell=1e9;n.guard=3;n.broken=true;});
      const n=S.npcs[i], source=n.room; if(source===target) continue;
      n.guard=0; n.broken=false; const rm=C.ROOMS[target]; castVoice(rm.x+rm.w/2,250);
      const w=n.walk, initial={phase:w.phase,out:C.CALL_FADE_OUT,inn:w.then.dur,room:n.room};
      let elapsed=0; const vis=new Set(); const phases=new Set();
      while(n.walking&&elapsed<6){phases.add(n.walk.phase);updateRound(0.01);elapsed+=0.01;if(n.fade>0.05) vis.add(roomOf(n.x));}
      rows.push({id:n.id,source,target,initial,elapsed:+elapsed.toFixed(2),phases:[...phases],vis:[...vis],
        landed:roomOf(n.x),guard:n.guard,spotValid:!!n.def.spots[n.spot]});
    }
    return rows; })()`);
  // G37 改了设计：隔一间房的人要"逐间走过"，不再淡出淡入直接横穿中间那间。
  // 每段都沿用"被叫过去"的节奏：跑到门口 1 秒 + 淡出 0.5 + 淡入 0.5 ≈ 2 秒，隔一间就是两段。
  t.ok(callRoutes.length===6 && callRoutes.every(r=>{
         const hops=Math.abs(r.source-r.target), lo=Math.min(r.source,r.target), hi=Math.max(r.source,r.target);
         // phases 是 Set（同名阶段会合并），所以只校验"三种阶段都出现过"
         return r.initial.out===0.5 && r.initial.inn===0.5
           && near(r.elapsed,2*hops,0.08) && r.phases.length===3
           && r.landed===r.target && r.guard===1 && r.spotValid
           && r.vis.every(room=>room>=lo&&room<=hi);
       }),
    'G01-17d 六条跨房路线逐间走过：每段约 2 秒（隔一间 4 秒），只经过起点到终点之间的房间，最终落地正确');
  const familyCall=await J(`(()=>{
    const run=(guard2)=>{
      resetMeta(); M.rounds=2; newRound(); setScreen('round');
      S.npcs.forEach(n=>{n.blocked=true;n.broken=false;n.guard=0;n.dwell=1e9;n.walking=false;n.walk=null;});
      S.npcs[0].room=0; S.npcs[0].x=C.ROOMS[0].x+150; S.npcs[0].y=520;
      S.npcs[1].room=1; S.npcs[1].x=C.ROOMS[1].x+150; S.npcs[1].y=520; S.npcs[1].guard=guard2;
      S.npcs[2].room=2; S.npcs[2].x=C.ROOMS[2].x+150; S.npcs[2].y=520;
      const got=callFamily(0,200,520);
      return {got, walking:S.npcs.filter(n=>n.walking).map(n=>n.id)};
    };
    return JSON.stringify({free:run(0), blocked:run(2)});
  })()`);
  const fc=JSON.parse(familyCall);
  t.ok(fc.free.got===2 && fc.free.walking.length===2 && JSON.stringify(fc.free.walking.sort())===JSON.stringify(['anna','mia'])
       && fc.blocked.got===1 && fc.blocked.walking.length===1 && fc.blocked.walking[0]==='mia',
    'G37a 「把大家叫来」会真的叫所有人：戒备 0 的两人都动身；戒备 ≥2 的那个人装作没听见、原地不动');
  const wanderHop=await J(`(()=>{
    resetMeta(); M.rounds=2; newRound(); setScreen('round');
    const n=S.npcs[2]; n.blocked=true; n.broken=false; n.guard=0; n.dwell=1e9;
    n.room=0; n.x=C.ROOMS[0].x+200; n.y=520;
    const mi=n.def.spots.findIndex(s=>s&&s.room===2);   // 直接去走廊（隔一间）
    startWalk(n,mi);
    const chained=!!n.walkNext && n.room===1;            // 先落到厨房，再接着走
    let el=0,hops=0; const vis=new Set();
    while(n.walking&&el<7){ if(n.walk&&n.walk.phase==='out') hops=Math.max(hops,1); updateRound(0.01); el+=0.01; if(n.fade>0.05) vis.add(roomOf(n.x)); }
    return JSON.stringify({chained:chained, landed:roomOf(n.x), vis:Array.from(vis), el:+el.toFixed(1)});
  })()`);
  const wh=JSON.parse(wanderHop);
  t.ok(wh.chained===true && wh.landed===2 && wh.vis.length===3 && wh.el>=3.6,
    'G37b 自己溜达跨两间房也逐间走：先落厨房再进走廊，中途真的经过中间房间，总时长约 4 秒');
  const pickWhileWalking=await J(`(()=>{
    resetMeta(); M.rounds=2; newRound(); setScreen('round');
    S.npcs.forEach(n=>{n.broken=false;n.hidden=false;n.walking=false;n.guard=0;});
    S.npcs[0].guard=3; S.npcs[0].walking=true;          // 戒备最高但正在走路
    const busy=aiPickTarget();
    S.npcs[0].walking=false;
    const idle=aiPickTarget();
    return JSON.stringify({busy:busy&&busy.id, idle:idle&&idle.id});
  })()`);
  const pw=JSON.parse(pickWhileWalking);
  t.ok(pw.busy!=='mike' && pw.idle==='mike',
    'G38 正在走路的人不接新决策：戒备最高的迈克在走路时不会被选中，站定后才轮到（否则刚被喊动身的人会被改道）');
  const redirectCall=await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;placeNpc(n,0);});
    const [m,a,b]=S.npcs; placeNpc(a,3); b.guard=2;
    startWalk(m,1); updateRound(0.2); const x=m.x;
    castVoice(600,250); const start={id:S.npcs.find(n=>n.walk&&n.walk.called).id,x:m.walk.x0,room:m.room};
    for(let i=0;i<210;i++) updateRound(0.01);
    return {x,start,end:m.room,physical:roomOf(m.x),guard:m.guard,walking:m.walking}; })()`);
  t.ok(redirectCall.start.id==='mike' && redirectCall.start.x===redirectCall.x && redirectCall.start.room===1
       && redirectCall.end===1 && redirectCall.physical===1 && redirectCall.guard===1 && !redirectCall.walking,
    'G01-17e 最近者正在走路也响应：从当前可见位置改道，到达厨房后戒备＋1');
  const firstCallTip=await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.guard=3;n.broken=true;n.dwell=1e9;});
    S.hint={text:'排队占位',t:9,age:0}; castVoice(200,250);
    const queued=S.hintQ.filter(h=>h.id==='call').map(h=>({...h})); tipOnce('call',FIRST_ABILITY_HINTS.call,8);
    const count=S.hintQ.filter(h=>h.id==='call').length;
    for(let i=0;i<360;i++) updateRound(0.01);
    const seen=M.tips.call; S.hint=null; S.hintQ=[]; S.cd.voice=0; castVoice(200,250);
    const again=(S.hint&&S.hint.id==='call')||S.hintQ.some(h=>h.id==='call');
    resetMeta(); newRound(); setScreen('round'); castVoice(200,250);
    return {queued,count,seen,again,tutorial:S.tutorial,tutCall:(S.hint&&S.hint.id==='call')||S.hintQ.some(h=>h.id==='call')}; })()`);
  t.ok(firstCallTip.queued.length===1 && hasWords(firstCallTip.queued[0].text,'声音','叫','戒备')
       && firstCallTip.queued[0].t===8 && firstCallTip.count===1 && firstCallTip.seen===1 && !firstCallTip.again
       && firstCallTip.tutorial && !firstCallTip.tutCall,
    'G01-17f 首次声音整句提示不缩写，排队不重复、显示后不再提示；教学局不插新提示');
  const repeatedCalls=await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round'); S.t=999;
    S.npcs.forEach(n=>{n.guard=3;n.broken=true;n.dwell=1e9;});
    // G07：盯缸的人挨能力会触发被发现，把两位围观者挪去走廊，别挡在目标房间（0/1）里
    S.npcs.slice(1).forEach(n=>{n.room=2;n.x=1000;n.y=520;});
    const n=S.npcs[0]; n.guard=0; n.broken=false; const results=[];
    for(let i=0;i<6;i++){
      const target=i%2?0:1, rm=C.ROOMS[target]; castVoice(rm.x+rm.w/2,250);
      results.push(!!n.walk&&!!n.walk.called);
      for(let j=0;j<210;j++) updateRound(0.01);
      results.push(n.room===target&&!n.walking&&n.guard===1);
      for(let j=0;j<550;j++) updateRound(0.01);
      results.push(S.cd.voice===0&&n.guard===0);
    }
    return results; })()`);
  t.ok(repeatedCalls.length===18 && repeatedCalls.every(Boolean),
    'G01-17g 连续六次真实冷却＋安静回落后都能叫人，无每局次数上限');
  const cappedArrival=await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.guard=3;n.broken=true;n.dwell=1e9;});
    const n=S.npcs[1]; n.guard=1; n.broken=false; castVoice(200,250);
    n.guard=2; for(let i=0;i<210;i++) updateRound(0.01);
    return {guard:n.guard,broken:n.broken,floater:S.floaters.some(f=>f.s.includes('戒备') && /\\+\\s*1(?!\\d)/.test(f.s))}; })()`);
  t.ok(cappedArrival.guard===3 && cappedArrival.broken && cappedArrival.floater,
    'G01-17h 半路戒备变2，到达加1封顶3并沿用盯缸规则，仍飘「戒备 +1」');
  // —— 第 18 节：G02 界面词、一次性提示与逐局信息预算 ——
  const readDraw = async body => J(`(()=>{
    const words=[], oldText=text;
    text=(c,s,x,y,size,...rest)=>{words.push({s:String(s),x,y,size});return oldText(c,s,x,y,size,...rest)};
    try { ${body}; return words; } finally { text=oldText; }
  })()`);
  await setup(0);
  await t.ev("M.organs={brain:3,eyes:3,throat:3};M.confirmed.mike=1;1");
  const hudWords=await readDraw('drawHUD(ctx)');
  t.ok(hudWords.some(w=>hasWords(w.s,'已完成')) && hudWords.some(w=>hasWords(w.s,'趁现在'))
       && !hudWords.some(w=>/坐实/.test(w.s)),
    'G02-18a 顶栏实际绘制完成状态与「趁现在」，不再出现旧词');
  const discoveryBoxes=await J(`(()=>{
    const boxes=[],oldRect=ctx.fillRect;
    ctx.fillRect=function(x,y,w,h){if(y===18&&w===18&&h===12)boxes.push({x,on:this.fillStyle===COL.danger});return oldRect.call(this,x,y,w,h)};
    try{drawHUD(ctx)}finally{ctx.fillRect=oldRect}
    return {count:S.witness,max:C.WITNESS_MAX,boxes};
  })()`);
  t.ok(hudWords.some(w=>hasWords(w.s,'被发现')&&w.x===1098&&w.y===25) && !hudWords.some(w=>hasWords(w.s,'目击'))
       && discoveryBoxes.count===0 && discoveryBoxes.boxes.length===discoveryBoxes.max
       && discoveryBoxes.boxes.every((b,i)=>b.x===1134+i*24&&!b.on),
    'G02-18b（G05 改）顶栏实际绘制「被发现」与 0/3 图标计数：整体右移 40px 给「技能 n/3」让位，相对间距不变');
  const failPhrases=await J(`(()=>{
    const sample=crowded=>{
      resetMeta();M.rounds=1;M.organs={brain:3,eyes:3,throat:3};newRound();setScreen('round');
      S.npcs.forEach(n=>{n.dwell=1e9;placeNpc(n,0)});
      const n=S.npcs[0];n.mark={ab:'tk',t:C.COMBO_WINDOW};n.c0=crowded?0:1;n.guard=n.c0;
      if(crowded) S.npcs[1].room=n.room;
      scare(n,'voice');return S.floaters.map(f=>f.s);
    };
    return {guard:sample(false),crowded:sample(true)};
  })()`);
  t.ok(failPhrases.guard.some(s=>hasWords(s,'戒备','太高')) && failPhrases.crowded.some(s=>hasWords(s,'旁边','有人')),
    'G02-18c 两种失败实际飘字包含对应原因关键词');
  await setup(0);
  const currency=await J(`(()=>{
    openTree();const first=G.tree.currencyHint;
    const words=[],oldText=text;text=(c,s,x,y,size,...rest)=>{words.push({s:String(s),size});return oldText(c,s,x,y,size,...rest)};
    try{drawTree()}finally{text=oldText}
    openTree();return {first,words,again:G.tree.currencyHint,seen:M.tips.currency};
  })()`);
  t.ok(currency.first && currency.seen===1 && !currency.again
       && currency.words.filter(w=>hasWords(w.s,'惊吓值','等级','进化点','解锁','器官') && w.size===14).length===1,
    'G02-18d 首次技能树实际画出一行 14px 货币说明，再进不重复');
  await setup(0);
  const aloneHint=await J(`(()=>{
    M.tips.guard1=1;const n=S.npcs[0],gain=scare(n,'tk'),first={...S.hint};
    S.hint=null;S.hintQ=[];scare(n,'tk');
    return {gain,first,seen:M.tips.alone,again:(S.hint&&S.hint.id==='alone')||S.hintQ.some(h=>h.id==='alone')};
  })()`);
  t.ok(aloneHint.gain>0 && aloneHint.first.id==='alone' && aloneHint.first.t===6
       && hasWords(aloneHint.first.text,'一个人','吓','效果') && hasNumbers(aloneHint.first.text,C.ALONE) && aloneHint.seen===1 && !aloneHint.again,
    'G02-18e 真正获得独处收益后显示完整 6 秒提示，显示过就不再弹');
  await setup(0);
  const notAlone=await J(`(()=>{
    const n=S.npcs[0];S.npcs[1].room=n.room;scare(n,'tk');
    const crowded=!!M.tips.alone||S.hintQ.some(h=>h.id==='alone');
    resetMeta();M.rounds=1;newRound();S.npcs.forEach(n=>{n.dwell=1e9;placeNpc(n,0)});
    S.npcs[0].used.tk=C.DECAY.length-1;scare(S.npcs[0],'tk');
    const zero=!!M.tips.alone||S.hintQ.some(h=>h.id==='alone');
    resetMeta();startRound();scare(S.npcs[0],'tk');
    return {crowded,zero,tutorial:!!M.tips.alone||S.hintQ.some(h=>h.id==='alone')};
  })()`);
  t.ok(!notAlone.crowded && !notAlone.zero && !notAlone.tutorial,
    'G02-18f 同室多人、零收益、教学局都不触发独处新提示');
  const dragHint=await J(`(()=>{
    resetMeta();M.rounds=1;M.organs.eyes=1;startRound();
    const initial=S.hint&&S.hint.id,queued=S.hintQ.filter(h=>h.id==='drag').map(h=>({...h})),before=M.tips.drag;
    for(let i=0;i<360;i++)updateRound(0.01);
    const shown=S.hint&&{...S.hint},seen=M.tips.drag;
    startRound();return {initial,queued,before,shown,seen,again:(S.hint&&S.hint.id==='drag')||S.hintQ.some(h=>h.id==='drag')};
  })()`);
  t.ok(dragHint.initial==='illu' && dragHint.queued.length===1 && !dragHint.before
       && hasWords(dragHint.queued[0].text,'念力','按住','拖','别处') && dragHint.queued[0].text.length<=14
       && dragHint.shown.id==='drag' && dragHint.seen===1 && !dragHint.again,
    'G02-18g 第二局保留幻觉先讲，随后显示 ≤14 字拖拽提示，排队不抢先记看过');
  await setup(0);
  const brokenHint=await J(`(()=>{breakDown(S.npcs[0]);return {...S.hint}})()`);
  t.ok(brokenHint.id==='broken' && hasWords(brokenHint.text,'盯上鱼缸') && brokenHint.t===2.5,
    'G02-18h 盯缸短提示实显「他盯上鱼缸了」，保持原短提示时长');
  const thirdHint=await J(`(()=>{
    resetMeta();M.rounds=2;startRound();const first={...S.hint},seen=M.tips.r3;
    startRound();return {first,seen,again:(S.hint&&S.hint.id==='r3')||S.hintQ.some(h=>h.id==='r3')};
  })()`);
  t.ok(thirdHint.first.id==='r3' && hasWords(thirdHint.first.text,'戒备','被看见','次','结束') && hasNumbers(thirdHint.first.text,C.WITNESS_MAX) && !thirdHint.first.text.includes('警觉')
       && thirdHint.seen===1 && !thirdHint.again,
    'G02-18i 第三局首次开场显示完整被看见规则，再开不重复');
  const fourthHint=await J(`(()=>{
    resetMeta();M.rounds=3;M.organs={brain:3,eyes:3,throat:3};startRound();
    S.npcs.forEach(n=>{n.dwell=1e9;placeNpc(n,0)});scare(S.npcs[0],'tk');breakDown(S.npcs[1]);
    tipOnce('call',FIRST_ABILITY_HINTS.call,8);tipOnce('decay','同招衰减',8);
    return {hint:S.hint,queue:S.hintQ,seen:M.tips};
  })()`);
  t.ok(fourthHint.hint && fourthHint.hint.id==='broken' && fourthHint.queue.length===0
       && !fourthHint.seen.alone && !fourthHint.seen.call && !fourthHint.seen.decay
       && fourthHint.seen.guard1===1 && fourthHint.seen.broken===1,
    'G02-18j + G09⑩（G05 改）第四局起独处/调人/衰减等非关键新概念不再首弹；guard1/broken 是关键提示，首次遇到仍必达');
  await setup(0);
  await t.ev("S.overWhy='busted';S.overT=2;S.result={scare:1,hits:3,witness:3,confirms:[],ep:0,gift:0,coverNotice:true};1");
  const settleWords=await readDraw('drawSettle(ctx)');
  t.ok(settleWords.some(w=>hasWords(w.s,'被发现')) && settleWords.some(w=>hasWords(w.s,'目标','完成'))
       && settleWords.some(w=>hasWords(w.s,'鱼缸','盖'))
       && !settleWords.some(w=>/余震|坐实|目击|被识破|确认时刻/.test(w.s)),
    'G02-18k 结算新词与盖缸一句话实际绘制，余震行已删（G07），按钮区域不动');
  await setup(0);
  const completed=await J(`(()=>{
    M.tips.afterConfirm=0;tipOnce('afterConfirm','目标完成！进化点这局结束时带走。',6);
    const hint={...S.hint};doConfirm(S.npcs[0]);S.cut.t=1;
    const words=[],oldText=text;text=(c,s,...rest)=>{words.push(String(s));return oldText(c,s,...rest)};
    try{drawCut(ctx)}finally{text=oldText}
    return {hint,words,line:NPC_DEF[0].confirm.text};
  })()`);
  t.ok(hasWords(completed.hint.text,'目标','完成') && completed.words.some(s=>hasWords(s.replace(/\s/g,''),'目标','完成'))
       && hasWords(completed.line,'家人','聚','鱼缸','滚出去')
       && completed.words.includes(completed.line) && completed.words.some(s=>hasWords(s,'三份','恐惧')),
    'G02-18l 完成短提示、演出标题、三份恐惧与迈克台词实际绘制对应关键词');
  const gateHud = async brain => {
    await gateSetup();
    return J(`(()=>{
      M.organs.brain=${brain}; M.organs.eyes=2;
      const n=S.npcs.find(n=>n.id==='mike'), words=[], oldText=text;
      try { text=(c,s,x,y,size,...rest)=>{words.push({s:String(s),x,y,width:textW(c,s,size,rest[2])});return oldText(c,s,x,y,size,...rest)}; drawHUD(ctx); }
      finally { text=oldText; }
      return {gate:gateText(n),ok:gateOk(n),ready:canConfirm(n),words:words.filter(w=>w.x>=438&&w.x<514&&w.y===25)};
    })()`);
  };
  const bothGates=await gateHud(1);
  t.ok(!bothGates.ok && !bothGates.ready && hasWords(bothGates.gate,'大脑 Lv3','喉囊 Lv2')
       && bothGates.words.some(w=>w.s==='还差 '+bothGates.gate && w.x===438 && w.width<=76),
    'G03-19a 迈克缺两项：顶栏实画完整 gateText，宽度不超过状态区，不侵入下一人名字');
  const oneGate=await gateHud(3);
  t.ok(!oneGate.ok && !oneGate.ready && hasWords(oneGate.gate,'喉囊 Lv2') && !oneGate.gate.includes('大脑')
       && oneGate.words.some(w=>w.s==='还差 '+oneGate.gate),
    'G03-19b 大脑升级后：顶栏只剩喉囊门槛，仍不能开始');
  await t.ev('M.organs.throat=2;1');
  const readyWords=await readDraw('drawHUD(ctx)');
  t.ok(await t.ev("gateOk(S.npcs[0])&&canConfirm(S.npcs[0])&&gateText(S.npcs[0])===''")
       && readyWords.some(w=>w.x===442&&hasWords(w.s,'趁现在'))
       && !readyWords.some(w=>w.x===438&&hasWords(w.s,'还差')),
    'G03-19c 两项升满后：门槛为空、顶栏恢复趁现在，判定仍放行');

  // —— 第 12 节：G04 第一分钟（教学局降噪 / 45 秒 / 三步教学 / 结算复述 / 标题页）——
  const fmSetup = () => t.ev(`resetMeta(); M.rounds=0; M.cover=0; enterTitle(); startRound(); 1`);
  await fmSetup();
  const tutHud=await readDraw('drawHUD(ctx)');
  t.ok(await t.ev('S.tutorial===true')
       && !tutHud.some(w=>hasWords(w.s,'还差')) && !tutHud.some(w=>hasWords(w.s,'被发现'))
       && !tutHud.some(w=>hasWords(w.s,'技能'))
       && ['迈克','安娜','米娅'].every(name=>tutHud.some(w=>w.s===name)),
    'G04-20a（G05 补）教学局顶栏不画门槛「还差」、「被发现」与「技能 n/3」，三家人名字仍在');
  await gateSetup();
  await t.ev('M.organs.brain=1;M.organs.eyes=2;1');
  const normalHud=await readDraw('drawHUD(ctx)');
  t.ok(normalHud.some(w=>hasWords(w.s,'被发现')&&w.x===1098) && normalHud.some(w=>hasWords(w.s,'还差')),
    'G04-20b（G05 改）第二局起顶栏自动恢复「被发现」（x=1098）与门槛文字');
  const durations=await J(`(()=>{
    resetMeta(); M.rounds=0; enterTitle(); startRound();
    const tut={dur:S.dur,fn:awakeSeconds(),base:C.ROUND_BASE};
    M.rounds=1; const r1=awakeSeconds();
    M.organs.brain=2; const r2=awakeSeconds();
    M.organs.eyes=1; const r3=awakeSeconds();
    M.organs.throat=1; const r4=awakeSeconds();
    return {tut,r1,r2,r3,r4}; })()`);
  t.ok(durations.tut.dur===45 && durations.tut.fn===45 && durations.tut.base===30
       && durations.r1===30 && durations.r2===45 && durations.r3===60 && durations.r4===60,
    'G04-20c 教学局 45 秒；非教学局仍按 30/45/60 走，ROUND_BASE 未动');
  await fmSetup();
  const steps=await J(`(()=>{
    const snap=()=>({text:S.hint&&S.hint.text,len:S.hint?S.hint.text.length:0,target:S.tutTarget,hits:S.tutHits,q:S.hintQ.length});
    const s1=snap();
    const o=S.objs.find(q=>q.id==='remote');
    tkHit(o,'poke'); const s2=snap();
    tkHit(o,'poke'); const s2b={...snap(),g:S.npcs.find(q=>q.id==='mike').guard};   // G20：还在提防时再点不算数
    S.npcs.forEach(q=>{q.guard=0;q.calm=0;});          // 等他放松（等价于黄符号消失）
    tkHit(o,'poke'); const s3=snap();
    const hintBox=drawHint(ctx);
    return {s1,s2,s2b,s3,hintY:hintBox&&hintBox.y,endTimer:S.endTimer}; })()`);
  t.ok(hasWords(steps.s1.text,'点','遥控器') && steps.s1.len<=12 && steps.s1.target==='remote' && steps.s1.hits===0
       && steps.s2.hits===1 && hasWords(steps.s2.text,'黄符号','消失','遥控器') && steps.s2.target==='remote' && steps.s2.q===0
       && steps.s2b.hits===1 && steps.s2b.g===1
       && steps.s3.hits===2 && steps.s3.text===steps.s2.text && steps.s3.target===null && steps.s3.q===0
       && steps.hintY===56 && steps.endTimer>0,
    'G04-20d（G05 改 / G20 补）教学只两句；他还在提防时再点不算数并提示「等他放松」，等他放松后才推进第二步');
  const tutSettle=await J(`(()=>{
    endRound('spent'); S.overT=2;
    const words=[],oldText=text;text=(c,s,x,y,size,...rest)=>{words.push({s:String(s),x,y});return oldText(c,s,x,y,size,...rest)};
    setScreen('settle');
    try{drawSettle(ctx)}finally{text=oldText}
    const bs=G.btns.map(b=>({x:b.x,y:b.y,w:b.w,h:b.h}));
    const hit=bs.find(b=>640>=b.x&&640<b.x+b.w&&495>=b.y&&495<b.y+b.h);
    return {words,hits:S.result.hits,scare:S.result.scare,n:bs.length,hit:!!hit,
            primaryIsTree:String(G.primary).includes('openTree')}; })()`);
  const recap=tutSettle.words.find(w=>hasWords(w.s,'你吓了'));
  t.ok(!!recap && hasWords(recap.s,'次','攒','点','力气用完','回神','设定') && hasNumbers(recap.s,tutSettle.hits,tutSettle.scare)
       && tutSettle.n===1 && tutSettle.hit && tutSettle.primaryIsTree,
    'G04-20e（G05 补）教学局结算复述含「力气用完了就回神，这是设定」，数字与结算同源；未进树时只有「去进化」且仍罩住 (640,495)');
  await setup(0);
  await t.ev("endRound('time');S.overT=2;1");
  const normalSettle=await readDraw('drawSettle(ctx)');
  t.ok(!normalSettle.some(w=>hasWords(w.s,'你吓了')),
    'G04-20f 非教学局结算不出现教学复述行');
  await t.ev('resetMeta();enterTitle();1');
  const titleWords=await readDraw('drawTitle(ctx)');
  t.ok(titleWords.some(w=>hasWords(w.s,'吓这家人','攒够恐惧','撑破鱼缸'))
       && !titleWords.some(w=>/试玩|v0\.2|上古之神/.test(w.s)),
    'G04-20g 标题页副标题说清章节目标，「试玩 v0.2」角标与旧副标题已删');
  // —— 第 13 节：G05 学满通关 / 技能进度 / 教学收尾 / 信息预算 / 开场与标题 ——
  const maxFn=await J(`(()=>{
    resetMeta();
    const probe=o=>{M.organs=o;return {n:organsMaxedCount(),ok:allOrgansMaxed()};};
    return {full:probe({brain:3,eyes:3,throat:3}),two:probe({brain:3,eyes:3,throat:2}),none:probe({brain:1,eyes:1,throat:1})};
  })()`);
  t.ok(maxFn.full.n===3 && maxFn.full.ok && maxFn.two.n===2 && !maxFn.two.ok && maxFn.none.n===0 && !maxFn.none.ok,
    'G05-21a allOrgansMaxed 纯函数：三器官全 Lv3 才算学满，2 个 Lv3 / 全 Lv1 都不算');
  await t.ev(`resetMeta(); M.rounds=2; M.organs={brain:3,eyes:3,throat:2}; M.scare=999; M.ep=5;
    newRound(); setScreen('round'); S.over=true; S.result={scare:0,hits:0,witness:0,confirms:[],ep:0,gift:0};
    openTree(); 1`);
  const beforeBuy=await J('({scare:M.scare,ep:M.ep,rounds:M.rounds})');
  await t.click(808,275); await t.sleep(250);
  const afterBuy=await J('({screen:G.screen,done:M.done,scare:M.scare,ep:M.ep,rounds:M.rounds,lv:M.organs.throat,over:S.over})');
  t.ok(afterBuy.lv===3 && afterBuy.screen==='tree' && afterBuy.over===true && afterBuy.done===false
       && afterBuy.rounds===beforeBuy.rounds && afterBuy.scare===beforeBuy.scare-C.PRICE.throat.lv3 && afterBuy.ep===beforeBuy.ep,
    'G05-21b（G18）树里买到第三个 Lv3 → 停在技能树里，不跳结算、不 bank；只扣升级价、不扣破缸点');
  const cutGate=await J(`(()=>{
    resetMeta(); M.rounds=1; M.organs={brain:3,eyes:3,throat:2}; M.confirmed={mia:1,anna:1,mike:1};
    newRound(); setScreen('round'); S.cut={t:1.2}; closeCut();
    const notMax={screen:G.screen,cut:S.cut,maxed:allOrgansMaxed(),conf:confirmedCount()};
    M.organs.throat=3; S.cut={t:1.2}; closeCut();
    return {notMax,now:{screen:G.screen,done:M.done,over:S.over}};
  })()`);
  t.ok(cutGate.notMax.conf===3 && !cutGate.notMax.maxed && cutGate.notMax.screen==='round' && cutGate.notMax.cut===null
       && cutGate.now.screen==='round' && cutGate.now.over===false && cutGate.now.done===false,
    'G05-21c（G18）closeCut：未学满 → 关演出继续本局；已学满 → 也不跳结算，只在游戏里提示去进化页出海');
  const hudStates=[];
  for(const [o,exp] of [[{brain:1,eyes:1,throat:1},'0/3'],[{brain:3,eyes:3,throat:2},'2/3'],[{brain:3,eyes:3,throat:3},'3/3']]){
    await setup(0);
    await t.ev(`M.organs=${JSON.stringify(o)};1`);
    const w=await readDraw('drawHUD(ctx)');
    hudStates.push({label:w.some(x=>x.s==='技能'&&x.x===1030),count:w.some(x=>x.s===exp&&x.x===1062)});
  }
  t.ok(hudStates.every(s=>s.label&&s.count), 'G05-21d 顶栏「技能 n/3」实画三态 0/3、2/3、3/3，位置在「被发现」左边');
  // 2026-11-21：那条「学满：三种器官各 Lv3……」从成长页底部挪到对局顶栏；
  // 收割期（三人坐实）时顶栏在「技能 n/3」下方并列画「恐慌 ×1.4」。
  await setup(0);
  await t.ev("M.confirmed={mia:1,anna:1,mike:1};1");
  const panicDraw=await readDraw('drawHUD(ctx)');
  t.ok(panicDraw.some(w=>hasWords(w.s,'恐慌','×1.4')&&w.x===1030&&w.y===41),
    'G05-21e 收割期顶栏实画「恐慌 ×1.4」（技能 n/3 下方，与左侧恐惧升温同排）');
  await t.ev('M.organs={brain:3,eyes:2,throat:1};openTree();1');
  const treeWords=await readDraw('drawTree()');
  // 2026-11-21：通关后再来一局，三份恐惧要清零（否则第二把一开局就进收割期）
  await t.ev("M.organs={brain:3,eyes:3,throat:3};M.confirmed={mike:1,anna:1,mia:1};startRound();1");
  t.ok(await t.ev("Object.values(M.confirmed).every(v=>v===1)"),
    'G05-21f 学满后「再次清醒」不重置三份恐惧（重置只属于二周目）');
  await t.ev("resetMeta();1");
  // 2026-11-21：收割期说明必须是完整句子、停留 >= 6 秒（第二局起也不能被短词截成 2.5 秒）
  const harvestHint = await t.ev("(()=>{M.rounds=3;M.tips={};M.confirmed={mike:1,anna:1,mia:1};S.tutorial=false;closeCut();return {t:S.hint&&S.hint.t,s:S.hint&&S.hint.text};})()");
  t.ok(harvestHint && harvestHint.s && harvestHint.s.includes('恐慌时刻') && harvestHint.t >= 6,
    'G05-21g 收割期说明是完整句且停留 >=6 秒：' + JSON.stringify(harvestHint));
  const pausedT = await t.ev("(()=>{S.t=20;openSettings();step(1);const v=S.t;closeSettings();return v;})()");
  t.ok(Math.abs(pausedT-20)<0.01, 'G31-1 打开设置面板时局内计时暂停（S.t='+pausedT+'）');
  const badSave = await t.ev("(()=>{const key=C.SAVE_KEY;localStorage.setItem(key,'{oops');const m=loadMeta();const bak=localStorage.getItem(key+'_bad');localStorage.removeItem(key);localStorage.removeItem(key+'_bad');return JSON.stringify({rounds:m.rounds,bak:!!bak});})()");
  const bs = JSON.parse(badSave);
  t.ok(bs.bak===true && bs.rounds===0, 'G31-2 存档读坏时先留备份再开新档：'+badSave);
  t.ok(!treeWords.some(w=>w.s.includes('学满：三种器官各 Lv3')),
    'G05-21e2 成长页底部旧句已移除（内容挪到对局顶栏）');
  const maxSayDraw=await J(`(()=>{
    // G16④：学满结算面板应出现「学满了：三种器官都到 Lv3」与「再来一局」，且「去长大」已删
    resetMeta(); M.rounds=1; M.organs={brain:3,eyes:3,throat:3}; M.scare=0; M.treeSeen=1;
    newRound(); setScreen('round'); S.over=true; S.overWhy='maxed'; S.overT=1;
    S.result={scare:10,hits:5,witness:0,confirms:[],ep:0,gift:0};
    const words=[],oldText=text;text=(c,s,...rest)=>{words.push(String(s));return oldText(c,s,...rest)};
    try{drawSettle(ctx)}finally{text=oldText}
    return {hasMaxed:words.some(s=>s.includes('学满了')),hasAgain:words.some(s=>s.includes('再来一局')),hasGrow:words.some(s=>s.includes('去长大'))};
  })()`);
  t.ok(maxSayDraw.hasMaxed && maxSayDraw.hasAgain && !maxSayDraw.hasGrow, 'G05-21f（G16④）学满结算面板画「学满了：三种器官都到 Lv3」+「再来一局」，且无「去长大」');
  await fmSetup();
  const tutSettleG05=await J(`(()=>{
    endRound('spent'); S.overT=2; setScreen('settle');
    const words=[],oldText=text;text=(c,s,x,y,size,...rest)=>{words.push({s:String(s),x,y});return oldText(c,s,x,y,size,...rest)};
    try{drawSettle(ctx)}finally{text=oldText}
    return {words,tutorial:S.tutorial};
  })()`);
  t.ok(tutSettleG05.tutorial && !tutSettleG05.words.some(w=>hasWords(w.s,'被发现'))
       && tutSettleG05.words.some(w=>hasWords(w.s,'你吓了')),
    'G05-22a 教学局结算隐藏「被发现 0/3」，复述行仍在');
  await fmSetup();
  const tutAlert=await J(`(()=>{
    const o=S.objs.find(q=>q.id==='remote'); tkHit(o,'poke');
    return {guard:S.npcs.find(n=>n.id==='mike').guard,alert:!!M.tips.guard1,hint:S.hint&&S.hint.text};
  })()`);
  t.ok(tutAlert.guard===1 && !tutAlert.alert && hasWords(tutAlert.hint,'黄符号'),
    'G05-22b 教学局戒备上升也不插 guard1 等新提示，全程只教学两句');
  const arrowPx=await J(`(()=>{
    resetMeta(); M.rounds=0; enterTitle(); startRound();
    const o=S.objs.find(q=>q.id==='remote'); const mk=S.npcs.find(n=>n.id==='mike');
    mk.dwell=1e9; mk.walking=false; mk.walk=null; mk.x=o.x; mk.y=o.y-44; mk.fade=1;
    drawRound();
    const bob=Math.round(Math.abs(Math.sin(G.t*4))*3);
    const ax=Math.round(o.x/4)*4, ay=(Math.round(o.y/4)-14-bob)*4;
    const at=(x,y)=>{const d=ctx.getImageData(x,y,1,1).data;return [d[0],d[1],d[2]];};
    const col=[]; for(let j=0;j<8;j++) col.push(at(ax,ay+j*4));
    ctx.globalAlpha=0.15; drawTutArrow(ctx,G.t,4);
    const forced=at(ax,ay+16); const restored=ctx.globalAlpha;
    return {col,forced,restored};
  })()`);
  t.ok(arrowPx.col.every(c=>c[0]===255&&c[1]===242&&c[2]===192)
       && arrowPx.forced[0]===255&&arrowPx.forced[1]===242&&arrowPx.forced[2]===192
       && Math.abs(arrowPx.restored-0.15)<1e-9,
    'G05-22d 教学箭头实色压在迈克身上：整帧后箭头中心列仍 #fff2c0；前层残留透明度不影响箭头，画完还原原 alpha');
  const alertKey=await J(`(()=>{
    resetMeta(); M.rounds=3; newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;});
    S.hint={text:'占位',t:9,age:0,id:'occupy'};
    S.hintQ=[{text:'q1',t:6,age:0,id:'q1'},{text:'q2',t:6,age:0,id:'q2'},{text:'q3',t:6,age:0,id:'q3'}];
    const mk=S.npcs.find(q=>q.id==='mike'); scare(mk,'tk');
    const first={id:S.hint&&S.hint.id,text:S.hint&&S.hint.text,t:S.hint&&S.hint.t,q:S.hintQ.length,seen:M.tips.guard1};
    S.hint=null; S.hintQ=[]; scare(mk,'tk');
    const again=(S.hint&&S.hint.id==='guard1')||S.hintQ.some(h=>h.id==='guard1');
    return {first,again};
  })()`);
  t.ok(alertKey.first.id==='guard1' && hasWords(alertKey.first.text,'提防','值钱')
       && alertKey.first.q===3 && alertKey.first.seen===1 && !alertKey.again,
    'G05-22c + G09⑩ 正式局（第 4 局）第一次戒备：guard1 短提示顶掉占位、不挤队列、必达；显示后写 M.tips，不再重复');
  const budget=await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round'); S.hint=null; S.hintQ=[];
    tipOnce('illu','幻觉长文案',10); tipOnce('voice','声音长文案',10);
    tipOnce('drag','拖拽',6); tipOnce('lamp','灯',7);
    const st={tipN:S.tipN,cur:S.hint&&S.hint.id,q:S.hintQ.map(h=>h.id),drag:!!M.tips.drag,lamp:!!M.tips.lamp};
    newRound();
    return {st,reset:S.tipN};
  })()`);
  t.ok(budget.st.tipN===2 && budget.st.cur==='illu' && JSON.stringify(budget.st.q)==='["voice"]'
       && !budget.st.drag && !budget.st.lamp && budget.reset===0,
    'G05-23a 同局刷 4 条非关键提示只显示前 2 条（第 3/4 条直接丢弃不排队），下一局 tipN 归零');
  const keyNoBudget=await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round'); S.hint=null; S.hintQ=[];
    tipOnce('illu','x',10); tipOnce('voice','y',10);
    S.hint=null; S.hintQ=[];
    tipOnce('broken','戒备满 3 格，他会认定鱼缸有问题，站定盯着看。',9);
    return {tipN:S.tipN,cur:S.hint&&S.hint.id,seen:M.tips.broken};
  })()`);
  t.ok(keyNoBudget.tipN===2 && keyNoBudget.cur==='broken' && keyNoBudget.seen===1,
    'G05-23b 关键提示（broken）不占预算：预算用满后仍照常显示');
  const introCfg=await J('({durs:INTRO.slice(0,4).map(f=>f.dur),last:INTRO[INTRO.length-1].cap})');
  t.ok(introCfg.durs.every(d=>d===4) && hasWords(introCfg.last,'今晚，它醒了','吓他们，攒恐惧，长回原来的样子'),
    'G05-24a 开场前四帧各 4 秒（原 5.5），末帧字幕含目标句');
  const introLast=await J(`(()=>{
    resetMeta(); newRound(); setScreen('intro'); G.intro={i:INTRO.length-1,t:1}; G.fadeT=0;
    const words=[],oldText=text;text=(c,s,...rest)=>{words.push(String(s));return oldText(c,s,...rest)};
    try{drawIntro()}finally{text=oldText}
    return {words,btn:G.btns.some(b=>b.x===560&&b.y===470&&b.w===160&&b.h===60)};
  })()`);
  t.ok(introLast.words.includes('点「苏醒」进第一局') && introLast.words.includes('今晚，它醒了。') && introLast.btn,
    'G05-24b 开场末帧停留时实画「点「苏醒」进第一局」小字，苏醒按钮位置不动');
  await t.ev('resetMeta();enterTitle();1');
  const titleG05=await readDraw('drawTitle(ctx)');
  t.ok(titleG05.some(w=>w.s==='点物件 / 点房间 / 点人 —— 吓这家人')
       && titleG05.some(w=>w.s==='攒惊吓值升器官，攒进化点长新器官')
       && titleG05.some(w=>w.s==='三种器官都升到 Lv3，就能撑破鱼缸'),
    'G05-24c 标题页副标题下实画三行玩法说明（工单 §四 原文）');
  // —— 第 20 节：G07 目击解耦（不限戒备 / 同房间 8 秒冷却 / 教学局豁免）——
  const wSetup = () => t.ev(`resetMeta(); M.rounds=1; M.cover=0;
    M.organs.brain=1; M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;});
    S.lit=[true,true,true]; 1`);
  await wSetup();
  const g7w1 = await J(`(()=>{
    const mia=S.npcs.find(q=>q.id==='mia'); const anna=S.npcs.find(q=>q.id==='anna');
    mia.guard=1;
    anna.room=2; anna.x=900; anna.y=600; anna.walking=false; anna.walk=null; anna.dwell=1e9;  // 旁观者进走廊（远离雨伞，不做受害者）
    const before=S.witness;
    tkHit(S.objs.find(q=>q.id==='umbrella'),'poke');
    return {before,after:S.witness,guard:mia.guard,watchers:watchersIn(mia.room)};
  })()`);
  t.ok(g7w1.before===0 && g7w1.after===1 && g7w1.guard===2 && g7w1.watchers,
    'G07-25a 走廊有旁观者（安娜）时，吓戒备 1 的米娅也触发被发现（目击与戒备解耦，不再要求戒备 ≥2）');
  await wSetup();
  const g7w2 = await J(`(()=>{
    const anna=S.npcs.find(q=>q.id==='anna');
    anna.room=2; anna.x=900; anna.y=600; anna.walking=false; anna.walk=null; anna.dwell=1e9;  // 旁观者进走廊
    const o1=S.objs.find(q=>q.id==='umbrella'), o2=S.objs.find(q=>q.id==='shoe');
    tkHit(o1,'poke'); const a=S.witness;
    S.t-=3; tkHit(o2,'poke'); const b=S.witness;
    S.t-=C.WITNESS_CD; tkHit(o1,'poke'); const c=S.witness;
    return {a,b,c};
  })()`);
  t.ok(g7w2.a===1 && g7w2.b===1 && g7w2.c===2,
    'G07-25b 同房间 '+C.WITNESS_CD+' 秒内连续两次动物件只计 1 次；冷却过后再动才 +1（'+g7w2.a+'/'+g7w2.b+'/'+g7w2.c+'）');
  await wSetup();
  const g7w3 = await J(`(()=>{
    const anna=S.npcs.find(q=>q.id==='anna');
    anna.room=2; anna.x=900; anna.y=600; anna.walking=false; anna.walk=null; anna.dwell=1e9;  // 旁观者先到走廊
    tkHit(S.objs.find(q=>q.id==='umbrella'),'poke'); const hall=S.witness;
    anna.room=0; anna.x=200; anna.y=560;                                                     // 旁观者换到客厅
    tkHit(S.objs.find(q=>q.id==='remote'),'poke');
    return {hall,both:S.witness};
  })()`);
  t.ok(g7w3.hall===1 && g7w3.both===2,
    'G07-25c 冷却按房间独立：走廊刚触发，客厅动手照常 +1');
  const g7w4 = await J(`(()=>{
    resetMeta(); newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    tkHit(S.objs.find(q=>q.id==='remote'),'poke');
    const tut=S.witness, tutorial=S.tutorial;
    M.rounds=1; newRound();
    return {tut,tutorial,reset:S.witnessCd.join()};
  })()`);
  t.ok(g7w4.tut===0 && g7w4.tutorial && g7w4.reset==='0,0,0',
    'G07-25d 教学局动手不触发被发现；newRound 冷却清零');
  await wSetup();
  const g7w5 = await J(`(()=>{
    castVoice(1010,250);                 // 声音打整房：房里的人都是被吓的，没有旁观者
    return S.witness;
  })()`);
  t.ok(g7w5===0, 'G07-25e 声音打整房不算被发现（房间内没有旁观者）');

  // —— 第 21 节：G07 盯鱼缸（判定 / 后果 / 姿态与红眼）——
  await wSetup();
  const g7p1 = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mike');
    n.guard=C.GUARD_MAX; breakDown(n);
    const ready=canConfirm(n), walking=n.walking, target=!!(n.walk);  // 同房走位无 then，跨房才有
    for(let i=0;i<40;i++) updateRound(0.2);          // 走到鱼缸前站定（G08①）
    const x0=n.x, room0=n.room;
    startWalk(n,1); const blocked=!n.walking;         // 到位后别的走位仍被拦
    n.dwell=0; updateRound(0.1);
    return {ready,walking,target,blocked,sameSpot:n.x===x0&&n.room===room0&&!n.walking,room:n.room,x:x0};
  })()`);
  t.ok(!g7p1.ready && g7p1.walking && g7p1.target && g7p1.blocked && g7p1.sameSpot && g7p1.room===0
       && g7p1.x>=195 && g7p1.x<=290,
    'G07-26a + G08① 满格盯缸：先走向鱼缸再冻结，canConfirm 为假，到位后 startWalk 被拦、作息到点也不游走');
  await wSetup();
  const g7p2 = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mike');
    n.guard=C.GUARD_MAX; breakDown(n);
    const anna=S.npcs.find(q=>q.id==='anna');
    anna.room=0; anna.x=200; anna.y=560; anna.walking=false; anna.walk=null; anna.dwell=1e9;  // 旁观者进客厅（G11①：受害者排除后仍需有人旁观才计目击）
    S.floaters=[]; const s0=S.scare, w0=S.witness, g0=n.guard;
    const gain=scare(n,'tk');
    const said=S.floaters.some(f=>f.s.includes('他盯着鱼缸，你没敢动'));
    const w1=S.witness, s1=S.scare;
    S.t-=C.WITNESS_CD; castIllu(n.x,headY(n)+20);
    return {gain,s0,s1,w0,w1,w2:S.witness,g0,g1:n.guard,said};
  })()`);
  t.ok(g7p2.gain===0 && g7p2.s1===g7p2.s0 && g7p2.w1===g7p2.w0+1 && g7p2.w2===g7p2.w1+1
       && g7p2.g1===g7p2.g0 && g7p2.said,
    'G07-26b 对盯缸者用能力（念力/幻觉）：只 +1 被发现，不给惊吓值、不加戒备，飘「他盯着鱼缸，你没敢动」');
  await wSetup();
  const g7p3 = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mike');
    n.guard=C.GUARD_MAX; breakDown(n); n.react=0; n.jump=0; n.fade=1; n.hidden=false;
    drawNpc(bx,n,0); const t0=n.top;
    drawNpc(bx,n,0.5); const tHalf=n.top;
    drawNpc(bx,n,1.5); const tLow=n.top;
    n.top=100; const eyes=[]; const oldR=R;
    try{ R=(...a)=>{eyes.push(a);return oldR(...a)}; drawNpcMarks(bx,n,0); }finally{ R=oldR; }
    return {t0,tHalf,tLow,eyes,fx:Math.round(n.x/4)-1,danger:COL.danger,
      src:drawNpc.toString(),sprite:personSprite.toString()};
  })()`);
  t.ok(g7p3.tHalf===g7p3.t0+1 && g7p3.tLow===g7p3.t0-1
       && g7p3.eyes.length===4 && g7p3.eyes.filter(a=>a[5]===g7p3.danger).length===2
       && !g7p3.sprite.includes('o.crouch') && !g7p3.sprite.includes('brokenPose') && g7p3.src.includes('n.broken?-1:0')
       && !g7p3.sprite.includes('#8fd0f0') && !g7p3.sprite.includes('COL.danger'),
    'G07-26c + G16⑤ 盯缸姿态：站直垂手、前倾 1px、慢呼吸；红眼移到头顶（4 次绘制、2 个红底）、脸部不再画红眼、无泪色');

  // —— 第 22 节：G07 戒备进收益公式（每格 −25%，已坐实豁免）——
  await wSetup();
  const g7g1 = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mike');
    const base=Math.round(C.SCARE_COUNTER*C.DECAY[0]*C.ALONE*C.LV_MULT[1]*10)/10;
    n.guard=0;n.calm=0;n.used.tk=0;const b0=S.scare;scare(n,'tk');const plain=S.scare-b0;
    n.guard=1;n.calm=0;n.used.tk=0;S.floaters=[];const b1=S.scare;scare(n,'tk');const g1=S.scare-b1;
    const tag1=S.floaters.some(f=>(f.sub||'').includes('戒备−'+Math.round(C.GUARD_PENALTY*100)+'%'));
    n.guard=2;n.calm=0;n.used.tk=0;S.floaters=[];const b2=S.scare;scare(n,'tk');const g2=S.scare-b2;
    const tag2=S.floaters.some(f=>(f.sub||'').includes('戒备−'+Math.round(C.GUARD_PENALTY*2*100)+'%'));
    return {base,plain,g1,g2,tag1,tag2};
  })()`);
  t.ok(near(g7g1.plain,g7g1.base) && near(g7g1.g1,g7g1.base*(1-C.GUARD_PENALTY),0.1) && g7g1.tag1,
    'G07-27a 戒备 1 格：同一动作收益 = 基线 ×'+(1-C.GUARD_PENALTY)+'（误差 0.1），飘字带「戒备−25%」（'+g7g1.plain+'→'+g7g1.g1+'）');
  t.ok(near(g7g1.g2,g7g1.base*(1-2*C.GUARD_PENALTY),0.1) && g7g1.tag2,
    'G07-27b 戒备 2 格：收益 = 基线 ×'+(1-2*C.GUARD_PENALTY)+'，飘字带「戒备−50%」（→'+g7g1.g2+'）');
  await wSetup();
  const g7g2 = await J(`(()=>{
    M.confirmed.anna=1;
    const a=S.npcs.find(q=>q.id==='anna');
    const base=Math.round(C.SCARE_BASE*C.DECAY[0]*C.ALONE*C.LV_MULT[1]*10)/10;
    a.guard=2;a.calm=0;a.used.tk=0;const b=S.scare;scare(a,'tk');
    return {gain:S.scare-b,base,guard:a.guard,broken:a.broken};
  })()`);
  t.ok(near(g7g2.gain,g7g2.base) && g7g2.guard===2 && !g7g2.broken,
    'G07-27c 已坐实者不吃戒备系数：2 格仍全额（'+g7g2.gain+'），也不涨戒备');

  // —— 第 23 节：G07 删噩梦余震（整条链，不做补偿）——
  t.ok(await t.ev('C.AFTERSHOCK===undefined && C.AFTERSHOCK_CAP_SEC===undefined && S.after===undefined'),
    'G07-28a 余震常量与局内状态已删：C.AFTERSHOCK / C.AFTERSHOCK_CAP_SEC / S.after 均不存在');
  await wSetup();
  const g7a1 = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mike');
    n.guard=C.GUARD_MAX; breakDown(n);
    const s0=S.scare; for(let i=0;i<1200;i++) updateRound(0.01);
    const s1=S.scare;
    endRound('time');
    return {s0,s1,hasAfter:'after' in S.result,src:updateRound.toString().includes('AFTERSHOCK')};
  })()`);
  t.ok(g7a1.s1===g7a1.s0 && !g7a1.hasAfter && !g7a1.src,
    'G07-28b 盯缸 12 秒零产出（不做补偿），结算结果不含 after 字段');

  // —— 第 24 节：G07 三人同时盯缸台词（每局只一次，newRound 重置）——
  await wSetup();
  const g7t1 = await J(`(()=>{
    for(const n of S.npcs){ n.guard=C.GUARD_MAX; breakDown(n); }
    const mine=S.floaters.filter(f=>f.s.includes('谁也没说话'));
    const f=mine[0]||{};
    breakDown(S.npcs[0]);   // 已盯缸的人再走一遍 breakDown：台词不许重飘
    return {n:mine.length,flag:S.threeLine,
      again:S.floaters.filter(q=>q.s.includes('谁也没说话')).length,
      x:f.x,cx:C.W/2,life:f.life,big:f.big};
  })()`);
  t.ok(g7t1.n===1 && g7t1.flag===true && g7t1.again===1 && g7t1.x===g7t1.cx && g7t1.life===2.5 && g7t1.big,
    'G07-29a 三人盯缸同一帧飘一句（居中、2.5 秒、大字），重复 breakDown 不再飘');
  await wSetup();
  const g7t2 = await J(`(()=>{
    S.over=true;
    for(const n of S.npcs){ n.guard=C.GUARD_MAX; breakDown(n); }
    const blocked=!S.threeLine && !S.floaters.some(f=>f.s.includes('谁也没说话'));
    newRound();
    return {blocked,reset:S.threeLine===false};
  })()`);
  t.ok(g7t2.blocked && g7t2.reset,
    'G07-29b 已结算（S.over）不飘三人台词；newRound 重置 S.threeLine');

  // —— 22. G08 盯缸走位 / 关门 / 抱娃 ——
  const g8Setup = () => t.ev(`resetMeta(); M.rounds=1; M.cover=0;
    M.organs.brain=1; M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    S.npcs.forEach(n=>n.blocked=true); S.calledOnce=true;  // G10①⑥ 挡招/叫人来由第24节专测
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;});
    S.lit=[true,true,true]; 1`);

  await g8Setup();
  const g8a = await J(`(()=>{
    for(const n of S.npcs){ n.guard=C.GUARD_MAX; breakDown(n); }
    for(let i=0;i<50;i++) updateRound(0.2);            // 三人都走到鱼缸前
    const ns=S.npcs.map(n=>({id:n.id,room:n.room,x:Math.round(n.x),y:Math.round(n.y),walking:n.walking}));
    return {ns,fish:FISH_SPOTS};
  })()`);
  t.ok(g8a.ns.length===3 && g8a.ns.every(n=>n.room===0 && !n.walking
       && Math.abs(n.x-g8a.fish[n.id][0])<14 && Math.abs(n.y-g8a.fish[n.id][1])<14),
    'G08-1 三人盯缸走到鱼缸前站定：三人 room 都为 0、停在 FISH_SPOTS 各自站位、走完冻结（'+g8a.ns.map(n=>n.id+'@'+n.x+','+n.y).join(' ')+'）');

  await g8Setup();
  const g8b = await J(`(()=>{
    const anna=S.npcs.find(n=>n.id==='anna');
    anna.guard=C.CALL_IGNORE_GUARD;
    startWalk(anna,2);                                 // 厨房 spot → 客厅 spot（跨 0 号门）
    return {room:anna.room,door:S.door.slice(),d:doorBetween(1,0)};
  })()`);
  t.ok(g8b.room===0 && g8b.d===0 && g8b.door[0]===true && g8b.door[1]===false,
    'G08-2 戒备 2 的人跨房带门：安娜厨房→客厅后 S.door[0]=true，另一扇保持开（同时最多一扇关）');

  const g8c = await J(`(()=>{
    const before=S.scare;
    const o=S.objs.find(q=>q.id==='remote');          // room 0；0 号门关着 → 拖向厨房被拒
    S.drag={o,sx:o.x,sy:o.y,moved:true};
    roundMove({x:700,y:500});
    const tip=S.floaters.map(f=>f.s).join('|'), blocked=!!S.drag.blockedByDoor;
    roundUp();
    const after=S.scare;
    return {before,after,tip,blocked};
  })()`);
  t.ok(g8c.before===g8c.after && g8c.blocked && g8c.tip.includes('门关着，够不着'),
    'G08-3 门关着时跨房拖物件被拒：S.scare 不变、飘「门关着，够不着」，松手不结算');

  const g8d = await J(`(()=>{
    const before=S.scare;
    const o=S.objs.find(q=>q.id==='remote');          // 本房间物件，门槛不拦
    S.drag={o,sx:o.x,sy:o.y,moved:true};
    roundMove({x:o.x-30,y:o.y-10});
    roundUp();
    return {before,after:S.scare,hits:S.hits};
  })()`);
  t.ok(g8d.after>g8d.before,
    'G08-4 门关着时点本房间物件仍然有效：拖客厅遥控器后惊吓值照常上涨');

  await g8Setup();
  const g8e = await J(`(()=>{
    const anna=S.npcs.find(n=>n.id==='anna'), mia=S.npcs.find(n=>n.id==='mia');
    mia.room=anna.room; mia.x=anna.x+80; mia.y=anna.y; mia.walking=false; mia.walk=null;   // G43：抱娃要求先同房
    anna.guard=C.CALL_IGNORE_GUARD;
    for(let i=0;i<5;i++) updateRound(0.1);          // G26：抱起用 0.35 秒滑过去，这里给 0.5 秒
    const carried=anna.carrying, sameRoom=mia.room===anna.room;
    const aloneMia=npcsInRoom(mia.room).length===1, aloneAnna=npcsInRoom(anna.room).length===1;
    // G09⑥：room 跟随判定独处；x/y 保留米娅自己的（绘制偏移交给 drawNpc），所以断言 offset 常量与判定语义
    // G26：位置已在状态里跟随（安娜 + CARRY_OFF），渲染只认 n.x/n.y
    return {carried,sameRoom,aloneMia,aloneAnna,miaRoom:mia.room,annaRoom:anna.room,off:CARRY_OFF,
      dx:Math.round(mia.x-anna.x), dy:Math.round(mia.y-anna.y)};
  })()`);
  t.ok(g8e.carried && g8e.sameRoom && !g8e.aloneMia && !g8e.aloneAnna
       && g8e.off.x===20 && g8e.off.y===-14 && g8e.dx===20 && g8e.dy===-14,
    'G08-5 + G10⑥ 安娜戒备 2 抱娃：room 跟随、独处失效；米娅坐标跟随到安娜+('
      + g8e.dx + ',' + g8e.dy + ')（G26：状态跟随，不再靠绘制偏移）');

  const g8f = await J(`(()=>{
    const anna=S.npcs.find(n=>n.id==='anna'), mia=S.npcs.find(n=>n.id==='mia');
    anna.guard=1;
    for(let i=0;i<10;i++) updateRound(0.1);   // 审计④：解除后有 0.6 秒缓冲，再自己走开
    // G26：放下后她留在原地、自己走开，不再被“抱娃跟随”钉在安娜身边
    return {carried:anna.carrying, walking:!!mia.walking,
      offset:Math.round(mia.x-anna.x)};
  })()`);
  t.ok(!g8f.carried && (g8f.walking || Math.abs(g8f.offset-20)>2),
    'G08-6 安娜戒备回落 1 后抱娃解除：carrying=' + g8f.carried + '、行走中=' + g8f.walking
      + '、与安娜横向差 ' + g8f.offset + 'px（G26：不再被跟随偏移钉住）');

  // —— 23. G09 关门可见 / 站位抱娃 / 开灯 / 追加三条 ——
  const g9setup = () => t.ev(`resetMeta(); M.rounds=1; M.cover=0; M.organs.brain=1;M.organs.eyes=1;M.organs.throat=1;
    newRound(); setScreen('round'); S.banner=null; S.hint=null; S.hintQ=[];
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;}); S.lit=[true,true,true]; 1`);

  await g9setup();
  const g9a = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='anna'); n.guard=2; startWalk(n,2);
    const said=n.bubbleText, saidDur=n.bubble;
    return {door:S.door.slice(),said,saidDur,tip:S.hint&&S.hint.id,seen:!!M.tips.door};
  })()`);
  t.ok(g9a.door[0]===true && g9a.door[1]===false && g9a.said==='把门带上。' && g9a.saidDur===1.2
       && g9a.tip==='door' && g9a.seen,
    'G09-1/2/3 关门：只关 0 号门、关门者头顶「把门带上。」1.2s、整局首次 tipOnce(door) 必达');

  const g9b = await J(`(()=>{
    const before=S.scare, o=S.objs.find(q=>q.id==='remote');
    S.drag={o,sx:o.x,sy:o.y,moved:true}; roundMove({x:700,y:500});
    const tip=S.floaters.map(f=>f.s).join('|'), blocked=!!S.drag.blockedByDoor;
    roundUp();
    return {same:S.scare===before,blocked,tip};
  })()`);
  t.ok(g9b.same && g9b.blocked && g9b.tip.includes('门关着，够不着'),
    'G09-4 门关着时跨房拖物被拒：S.scare 不变、飘「门关着，够不着」');

  const g9c = await J(`(()=>{
    const a=S.npcs.find(q=>q.id==='anna'); S.hint=null; S.hintQ=[];
    a.guard=2; startWalk(a,0);                 // 低戒备推门后再次高戒备关门
    a.guard=2; startWalk(a,2);
    const before=S.hint&&S.hint.id, seen=M.tips.door;
    return {before,seen,q:S.hintQ.map(q=>q.id)};
  })()`);
  t.ok(g9c.seen===1 && g9c.q.indexOf('door')<0 && g9c.before!=='door',
    'G09-5 第二次关门不再弹长提示：tipOnce(door) 整局一次，只飘气泡');

  const g9d = await J(`(()=>{
    const a=S.npcs.find(q=>q.id==='anna'); a.guard=2; startWalk(a,2);
    const w0=drawDoors.toString(), anim0=S.doorAnim[0];
    for(let i=0;i<3;i++) updateRound(0.1);
    const anim1=S.doorAnim[0];
    return {anim0,anim1,src:w0.includes('doorAnim')&&w0.includes('0.25')===false&&w0.includes('CARRY_OFF')===false,
      handle:w0.includes('#e6c478')};
  })()`);
  // G26：anim0 是「开始收拢后第一帧」的值，可能是 0 也可能是 1 帧（0.066），不要求恰好 0
  t.ok(g9d.anim0>=0 && g9d.anim0<0.12 && g9d.anim1>0.9 && g9d.src && g9d.handle,
    'G09-6/7 门板动画：0.25 秒收拢（anim '+g9d.anim0+'→'+g9d.anim1.toFixed(2)+'），门板有把手点');

  const g9e = await J(`(()=>{
    const k=Object.keys(FISH_SPOTS).map(id=>FISH_SPOTS[id]);
    const d=(a,b)=>Math.round(Math.hypot(a[0]-b[0],a[1]-b[1]));
    return {pairs:[d(k[0],k[1]),d(k[1],k[2]),d(k[0],k[2])],ys:k.map(p=>p[1])};
  })()`);
  t.ok(g9e.pairs.every(x=>x>=40) && g9e.ys[1]-g9e.ys[0]===12 && g9e.ys[2]-g9e.ys[1]===12,
    'G09-8 FISH_SPOTS 两两间距 '+g9e.pairs.join('/')+'px（≥40），y 各错 12px 不重叠');

  const g9f = await J('({off:CARRY_OFF,draw:drawNpc.toString().includes("CARRY_OFF"),hud:drawHUD.toString().includes("抱着米娅")})');
  t.ok(g9f.off.x===20 && g9f.off.y===-14 && !g9f.draw && g9f.hud,
    'G09-9/10 + G10⑥ 抱娃偏移常量 CARRY_OFF(20,-14) 仍在，但绘制只认 n.x/n.y 不再叠偏移；顶栏合并显示「抱着米娅」');

  await g9setup();
  const g9g = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mike'); n.guard=2; S.lit[0]=false; n.relight=-1;
    for(let i=0;i<12;i++) updateRound(0.1);
    return {lit:S.lit[0],floater:S.floaters.map(f=>f.s).join('|'),relight:n.relight};
  })()`);
  t.ok(g9g.lit===true && g9g.floater.includes('开着灯呢'),
    'G09-11 黑暗里戒备 2 的人起身开灯：S.lit 为真并飘「开着灯呢」');

  // 追加第九条：教学局只认遥控器
  await g9setup();
  const g9h = await J(`(()=>{
    resetMeta(); M.rounds=0; newRound(); setScreen('round'); S.banner=null;
    const o=S.objs.find(q=>q.id==='ball');
    roundDown({x:o.x,y:o.y});                      // 点皮球（非遥控器）
    const a={scare:S.scare,hits:S.hits,tut:S.tutHits,tip:S.floaters.map(f=>f.s).join('|')};
    const rem=S.objs.find(q=>q.id==='remote'); o.cool=0; rem.cool=0;
    roundDown({x:rem.x,y:rem.y}); roundUp();       // 点遥控器
    return {a,b:{scare:S.scare,hits:S.hits,tut:S.tutHits}};
  })()`);
  t.ok(g9h.a.scare===0 && g9h.a.hits===0 && g9h.a.tut===0 && g9h.a.tip.includes('先按提示点遥控器')
       && g9h.b.tut===1 && g9h.b.scare>0,
    'G09⑫ 教学局只认遥控器：点皮球不计数不惊吓并飘提示；点遥控器才 tutHits=1');

  // 追加第十条：guard1/guard2 各 tipOnce 一次
  await g9setup();
  const g9i = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mike');
    scare(n,'tk'); const first={id:S.hint&&S.hint.id,txt:S.hint&&S.hint.text,seen:M.tips.guard1};
    S.hint=null;S.hintQ=[]; n.guard=0; n.used.tk=0;
    scare(n,'tk'); const again=!!(S.hint&&S.hint.id==='guard1');
    return {first,again,len:first.txt?first.txt.length:0};
  })()`);
  t.ok(g9i.first.id==='guard1' && g9i.first.seen===1 && !g9i.again && g9i.len<=20
       && g9i.first.txt.includes('提防'),
    'G09⑬ guard1 短提示「'+g9i.first.txt+'」≤20字、tipOnce 整局一次');

  await g9setup();
  const g9j = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mike'); n.guard=1; scare(n,'tk');
    const first={id:S.hint&&S.hint.id,txt:S.hint&&S.hint.text,seen:M.tips.guard2};
    S.hint=null;S.hintQ=[]; n.guard=1; n.used.tk=0;
    scare(n,'tk'); const again=!!(S.hint&&S.hint.id==='guard2');
    return {first,again,len:first.txt?first.txt.length:0};
  })()`);
  t.ok(g9j.first.id==='guard2' && g9j.first.seen===1 && !g9j.again && g9j.len<=20
       && g9j.first.txt.includes('门'),
    'G09⑭ guard2 短提示「'+g9j.first.txt+'」≤20字、tipOnce 整局一次');

  // 追加第十一条（G16⑤ 改口径）：盯缸脸恢复原眼无泪色，红底黑瞳移到头顶悬浮、1.6 秒缓浮不眨眼
  const g9k = await J(`(()=>{
    const src=personSprite.toString(), marks=drawNpcMarks.toString();
    return {noTear:!src.includes('8fd0f0'), noFaceRed:!src.includes('COL.danger'), noBlink:!src.includes('%0.6'),
      headRed:marks.includes('COL.danger') && marks.includes("'#1a1418'"),
      float:marks.includes('1.6') && marks.includes('top-5+Math.round'), noOldHead:!marks.includes('top-9,3,3')};
  })()`);
  t.ok(g9k.noTear && g9k.noFaceRed && g9k.noBlink && g9k.headRed && g9k.float && g9k.noOldHead,
    'G09⑮ + G16⑤ 盯缸脸不画泪色、脸部红眼已移除；头顶悬浮红底黑瞳、1.6 秒周期缓浮不闪烁');

  // —— 24. G10 挡招 / 叫人来 / 拍板五条 ——
  const g10setup = () => t.ev(`resetMeta(); M.rounds=1; M.cover=0;
    M.organs.brain=1;M.organs.eyes=1;M.organs.throat=1;
    newRound(); setScreen('round'); S.banner=null; S.hint=null; S.hintQ=[];
    S.npcs.forEach(n=>{n.dwell=1e9;const p=n.def.spots[n.spot];n.x=p.x;n.y=p.y;}); S.lit=[true,true,true]; 1`);

  await g10setup();
  const g10a = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mike'); n.guard=2; n.blocked=false;
    const s0=S.scare, g0=n.guard, h0=S.hits;
    const g1=scare(n,'tk');
    const a={gain:g1,same:S.scare===s0,guard:n.guard===g0,hits:S.hits===h0,
      blocked:n.blocked,bubble:n.bubbleText,dur:n.bubble,broken:n.broken};
    const g2=scare(n,'tk');                       // 第二次：正常结算
    return {a,second:{gain:g2,scareUp:S.scare>s0,broken:n.broken},g0};
  })()`);
  t.ok(g10a.a.gain===0 && g10a.a.same && g10a.a.guard && g10a.a.hits
       && g10a.a.blocked && g10a.a.bubble==='他早有准备' && g10a.a.dur===1.4 && !g10a.a.broken,
    'G10-1/2/3 挡招：戒备≥2 第一次挡下，不产值不加戒备不加 hits 不崩溃，头顶「他早有准备」1.4s');
  t.ok(g10a.second.gain>0 && g10a.second.scareUp,
    'G10-4 每人每局只挡一次：第二次起正常产值（本次 +'+g10a.second.gain+'）');

  await g10setup();
  const g10b = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mike'); n.guard=0; n.blocked=false;
    const g=scare(n,'tk');
    return {gain:g,blocked:n.blocked,bubble:n.bubbleText};
  })()`);
  t.ok(g10b.gain>0 && !g10b.blocked && g10b.bubble!=='他早有准备',
    'G10-5 戒备 0/1 不挡：正常产值且无挡招气泡');

  // 教学局不挡
  await t.ev(`resetMeta(); M.rounds=0; enterTitle(); startRound(); S.banner=null; 1`);
  const g10c = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mike'); n.guard=2; n.blocked=false;
    const g=scare(n,'tk');
    return {gain:g,blocked:n.blocked,bubble:n.bubbleText,tutorial:S.tutorial};
  })()`);
  t.ok(g10c.tutorial && g10c.gain>0 && !g10c.blocked && g10c.bubble!=='他早有准备',
    'G10-6 教学局不挡招：戒备 2 仍正常产值、无挡招气泡');

  await g10setup();
  const g10d = await J(`(()=>{
    // 目击 1：在客厅动手，另一个房间（厨房）的人被喊进来
    const anna=S.npcs.find(q=>q.id==='anna'), before=anna.room;
    witness(0,300,500);
    return {w:S.witness,called:S.calledOnce,from:before,to:anna.room,
      bubble:anna.bubbleText,guard:anna.guard,walking:anna.walking};
  })()`);
  t.ok(g10d.w===1 && g10d.called && g10d.from===1 && g10d.to===0
       && g10d.bubble==='怎么了？' && g10d.guard===0 && g10d.walking,
    'G10-7/8/10 目击 1 喊人来：安娜从厨房进客厅、只改 room（戒备不变）、头顶「怎么了？」、走现有走路');

  // 第二次目击不再喊人
  const g10e = await J(`(()=>{
    const n=S.npcs.find(q=>q.id==='mia'), before=n.room;
    S.npcs.forEach(q=>{q.bubble=0;q.bubbleText='';});          // 清掉上一轮的喊人气泡与文案
    S.witnessCd[0]=0;                              // 清同房间 8 秒冷却，让第 2 次目击真的发生
    witness(0,300,500);
    return {w:S.witness,room:n.room===before,called:S.calledOnce,
      anyCalled:S.npcs.some(q=>q.bubbleText==='怎么了？')};
  })()`);
  t.ok(g10e.w===2 && g10e.room && g10e.called && !g10e.anyCalled,
    'G10-9 叫人来每局一次：第 2 次目击只计数、不喊人（w='+g10e.w+' roomSame='+g10e.room+' called='+g10e.called+' any='+g10e.anyCalled+'）');

  // 无人可喊：只剩盯缸者
  await g10setup();
  const g10f = await J(`(()=>{
    S.npcs.forEach(n=>{if(n.id!=='mike'){n.broken=true;n.room=0;}});
    witness(0,300,500);
    return {w:S.witness,called:S.calledOnce,tip:S.floaters.map(f=>f.s).join('|')};
  })()`);
  t.ok(g10f.w===1 && g10f.called && g10f.tip.includes('他朝外面喊了一声'),
    'G10-11 无人可喊（只剩盯缸者）不崩：只飘「他朝外面喊了一声」');

  // 教学奖励 ≥5
  await t.ev(`resetMeta(); M.rounds=0; enterTitle(); startRound(); S.banner=null; 1`);
  const g10g = await J(`(()=>{
    S.scare=4.2; const r=bank();
    return {floor:C.TUTORIAL_FLOOR,scare:r.scare,canBuy:r.scare>=C.PRICE.brain.lv2};
  })()`);
  t.ok(g10g.floor===5 && g10g.scare>=5 && g10g.canBuy,
    'G10⑫ 教学结算补到 ≥'+g10g.floor+'，实测 '+g10g.scare+'，正好买得起大脑 Lv2（5 点）');

  // 拍板 3/4/5 常量
  const g10h = await J(`({off:CARRY_OFF,doorSrc:drawDoors.toString(),
    spriteSrc:personSprite.toString(),marksSrc:drawNpcMarks.toString()})`);
  t.ok(g10h.off.x===20 && g10h.off.y===-14,
    'G10⑬ 拍板 3：CARRY_OFF 从 (12,-10) 改为 ('+g10h.off.x+','+g10h.off.y+')');
  t.ok(g10h.doorSrc.includes('rgba(74,52,84,.96)') && g10h.doorSrc.includes(',.85)'),
    'G10⑭ 拍板 4：门板底色提亮到 rgba(74,52,84,.96)、高光 0.85，形状动画未动');
  t.ok(!g10h.spriteSrc.includes('COL.danger')
       && g10h.marksSrc.includes('COL.danger') && g10h.marksSrc.includes('top-5+Math.round')
       && !g10h.marksSrc.includes('top-9,3,3'),
    'G10⑮（G16⑤ 改口径）拍板 5：红底黑瞳移到头顶悬浮、脸部恢复原本的眼睛');

  await t.ev("stopBgm(); 1");
  // —— 23. 键盘焦点（2026-11-19 线上实测：iframe 内键盘失效）——
  t.ok(await t.ev('document.getElementById("game").getAttribute("tabindex")') === '0',
    'canvas 带 tabindex=0：iframe 里点一下就能拿到键盘焦点');
  await t.ev('document.activeElement && document.activeElement.blur(); 1');
  await t.ev('document.getElementById("game").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,cancelable:true})); 1');
  t.ok(await t.ev('document.activeElement && document.activeElement.id') === 'game',
    'pointerdown 之后焦点落在 canvas 上（不是被 preventDefault 挡掉）');

  // —— 25. G11 目击只算旁观者 / 删经验 / 破缸扣点 ——
  // ① 受害者不算目击者：一人房间吓他，无旁观者 → 不算被发现
  const g11w = await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round');
    S.npcs.forEach(n=>{n.blocked=true;}); S.calledOnce=true;
    const before=S.witness;
    tkHit(S.objs.find(q=>q.id==='umbrella'),'poke');   // 走廊只有米娅，米娅是受害者
    const said=S.floaters.some(f=>f.s.includes('被看见了'));
    return {before,after:S.witness,said};
  })()`);
  t.ok(g11w.before===0 && g11w.after===0 && !g11w.said,
    'G11-1 一人房间吓他（无旁观者）不算被发现：witness 不增、不飘「被看见了」');

  // ③ 破缸扣点（G12 移到章末「长大」第一下）：三下只扣一次，ep=0 兜底
  const g11a = await J(`(()=>{
    resetMeta(); M.rounds=1; M.ep=3; M.scare=999; M.organs={brain:3,eyes:3,throat:3}; newRound();
    S.over=true; S.result={scare:0,hits:0,witness:0,confirms:[],ep:0,gift:0};
    goGrow();
    growClick();   // 第 1 下
    return {ep:M.ep, crack:G.end.crack, screen:G.screen};
  })()`);
  t.ok(g11a.crack===1 && g11a.ep===2 && g11a.screen==='ending',
    'G11-2 点第 1 下长大（章末）：M.ep 3→2（扣 1 点）、裂纹 1、仍在章末');

  const g11b = await J(`(()=>{
    resetMeta(); M.rounds=1; M.ep=3; M.scare=999; M.organs={brain:3,eyes:3,throat:3}; newRound();
    S.over=true; S.result={scare:0,hits:0,witness:0,confirms:[],ep:0,gift:0};
    goGrow();
    growClick(); const e1=M.ep;   // 第 1 下扣 1
    G.end.lock=0; growClick(); const e2=M.ep;   // 第 2 下不扣（模拟 0.25s 锁已过）
    G.end.lock=0; growClick();                  // 第 3 下碎缸
    return {e1,e2,broke:G.end.broke,cleared:M.cleared};
  })()`);
  t.ok(g11b.e1===2 && g11b.e2===2 && g11b.broke && g11b.cleared===1,
    'G11-3 三下只扣一次：第 1 下后 ep=2、第 2 下后仍 2（不重复扣），第三下碎缸、cleared=1');

  const g11c = await J(`(()=>{
    resetMeta(); M.rounds=1; M.ep=0; M.scare=999; M.organs={brain:3,eyes:3,throat:3}; newRound();
    S.over=true; S.result={scare:0,hits:0,witness:0,confirms:[],ep:0,gift:0};
    goGrow();
    growClick(); const e1=M.ep;   // ep=0：if(M.ep>=1) 不成立，不扣
    G.end.lock=0; growClick(); const e2=M.ep;   // 仍 0
    G.end.lock=0; growClick();                  // 第三下碎缸
    return {e1,e2,broke:G.end.broke,screen:G.screen};
  })()`);
  t.ok(g11c.e1===0 && g11c.e2===0 && g11c.broke && g11c.screen==='ending',
    'G11-4 ep=0 存档点长大：不扣不报错（ep 始终 0），照常碎缸进章末');

  // —— 26. G12 章末长大三下 / 二周目跳教学 / 音量 ——
  // ① 学满那局结束 → 结算面板（不是 ending），面板出现「学满了」
  const g12a = await J(`(()=>{
    resetMeta(); M.rounds=1; M.ep=5; M.scare=999; M.organs={brain:3,eyes:3,throat:2}; newRound(); openTree();
    buyLevel('throat');   // 买第三个 Lv3 → 学满
    try{drawTree(ctx)}catch(e){}
    const btns=G.btns.filter(b=>b.y>=600).map(b=>b.x+','+b.y);
    return {screen:G.screen,over:S.over,btns};
  })()`);
  t.ok(g12a.screen==='tree' && g12a.over===false && g12a.btns.includes('470,612') && g12a.btns.includes('300,622'),
    'G12-1（G18）学满不跳结算：买下第三个 Lv3 后仍停在技能树，底部变成「冲出鱼缸」+ 缩小「再次清醒」');

  // ② 章末只点 2 下仍在章末；点第 3 下才碎缸（进 ending 的碎缸态）
  const g12b = await J(`(()=>{
    resetMeta(); M.rounds=1; M.ep=3; M.organs={brain:3,eyes:3,throat:3}; newRound();
    S.over=true; S.result={scare:0,hits:0,witness:0,confirms:[],ep:0,gift:0};
    goGrow();
    growClick(); const s1=G.end.crack, b1=G.end.broke;
    G.end.lock=0; growClick(); const s2=G.end.crack, b2=G.end.broke;
    return {s1,s2,b1,b2};
  })()`);
  t.ok(g12b.s1===1 && g12b.s2===2 && g12b.b1===false && g12b.b2===false,
    'G12-2 点 2 下仍是章末（裂纹 1→2 未碎）；第 3 下才碎缸（见 G11-3）');

  // ③ 第 1 下后 M.ep 恰好少 1，第 2、3 下不再减少（与 G11-3 同源，这里独立核对）
  const g12c = await J(`(()=>{
    resetMeta(); M.rounds=1; M.ep=2; M.organs={brain:3,eyes:3,throat:3}; newRound();
    S.over=true; S.result={scare:0,hits:0,witness:0,confirms:[],ep:0,gift:0};
    goGrow();
    growClick(); const a=M.ep;
    growClick(); const b=M.ep;
    growClick(); const c=M.ep;
    return {a,b,c};
  })()`);
  t.ok(g12c.a===1 && g12c.b===1 && g12c.c===1,
    'G12-3 第 1 下长大扣 1 点（2→1），第 2、3 下不再扣');

  // ④ 二周目开局：cleared=1、ep=1、scare=5、screen==='round'（非教学）
  const g12d = await J(`(()=>{
    resetMeta(); M.cleared=1; M.mute=false;
    newGamePlus();
    return {cleared:M.cleared, ep:M.ep, scare:M.scare, screen:G.screen, tutorial:S.tutorial, rounds:M.rounds};
  })()`);
  t.ok(g12d.cleared===1 && g12d.ep===1 && g12d.scare===5 && g12d.screen==='round' && g12d.tutorial===false && g12d.rounds===1,
    'G12-4 二周目开局：cleared=1、ep=1、scare=5、直接正式局（跳过教学）');

  // —— 27. G13 极简设置（音乐/音效/音量三档）——
  // ① 新存档默认 bgm=1, sfx=1, vol=1
  const g13a = await J(`(()=>{ resetMeta(); return {bgm:M.bgm,sfx:M.sfx,vol:M.vol}; })()`);
  t.ok(g13a.bgm===1 && g13a.sfx===1 && g13a.vol===1,
    'G13-1 新存档默认：bgm=1 开、sfx=1 开、vol=1 中档');

  // ② 关音乐后 bgm.volume === 0（用音量归零、不 pause），且 M.bgm===0 能存档
  const g13b = await J(`(()=>{
    resetMeta(); M.mute=false; startBgm();        // 确保 bgm 实例存在
    setOpt('bgm',0);                             // 关音乐（含 save + applyAudio）
    return {vol:bgm&&bgm.volume, bgm:M.bgm, saved:loadMeta().bgm, paused:bgm&&bgm.paused};
  })()`);
  t.ok(g13b.vol===0 && g13b.bgm===0 && g13b.saved===0 && g13b.paused===false,
    'G13-2 关音乐：bgm.volume=0、M.bgm=0 已存档、用音量归零不 pause（可随时恢复）');

  // ③ 音量「高」时主音量大于「中」时（比例关系，不写死绝对值）。用假 gain 节点只测公式，不依赖真实 AudioContext
  const g13c = await J(`(()=>{
    const saved=AU.master; AU.master={gain:{value:0}};
    resetMeta(); M.mute=false; M.sfx=1;
    M.vol=1; setMaster(); const mid=AU.master.gain.value;
    M.vol=2; setMaster(); const high=AU.master.gain.value;
    AU.master=saved; return {mid,high};
  })()`);
  t.ok(g13c.high>g13c.mid && g13c.mid>0,
    'G13-3 音量高档主音量 > 中档（实测 中='+g13c.mid+'、高='+g13c.high+'，只比大小不写死值）');

  // ④ M 键静音不改设置存档字段：按下后 M.bgm/M.sfx/M.vol 不变
  const g13d = await J(`(()=>{
    resetMeta(); M.bgm=0; M.sfx=0; M.vol=2; save();
    const before={bgm:M.bgm,sfx:M.sfx,vol:M.vol};
    toggleMute(); const after={bgm:M.bgm,sfx:M.sfx,vol:M.vol};
    toggleMute();  // 还原静音
    return {before,after};
  })()`);
  t.ok(g13d.before.bgm===g13d.after.bgm && g13d.before.sfx===g13d.after.sfx && g13d.before.vol===g13d.after.vol,
    'G13-4 M 键静音不改设置：按下后 bgm/sfx/vol 三字段不变');
  await t.ev('resetMeta(); enterTitle(); 1');   // 收尾回到干净存档与标题页

  // —— 28. G14 说明弹层 / 清档二次确认 ——
  // ① 说明弹层能开：首次进游戏自动弹、三行键位+目标句齐全、可关闭
  const g14a = await J(`(()=>{
    resetMeta(); enterTitle();                 // 首次进游戏 → 自动弹说明
    const auto=G.helpOpen;
    const words=[],oldText=text;text=(c,s,...rest)=>{words.push(String(s));return oldText(c,s,...rest)};
    try{drawHelp(ctx)}finally{text=oldText}
    closeHelp();
    return {auto, afterClose:G.helpOpen,
      hasGoal:words.some(s=>s.includes('怕到底')&&s.includes('Lv3')),
      keys:words.filter(s=>s.includes('点 / 拖')||s.includes('1 2 3')||s.includes('M：')).length,
      hasClose:words.some(s=>s.includes('知道了'))};
  })()`);
  t.ok(g14a.auto===true && g14a.afterClose===false && g14a.hasGoal && g14a.keys===3 && g14a.hasClose,
    'G14-1 说明弹层：首次进游戏自动弹、三行键位+目标句+「知道了」齐全、可关闭');

  // ② 清档需两次点击：第 1 次只亮确认、不清档；第 2 次才清档回标题页
  const g14b = await J(`(()=>{
    resetMeta(); M.rounds=3; M.scare=50; M.cleared=1; save();
    G.settingsOpen=true; G.clearArm=0;
    const before={rounds:M.rounds,scare:M.scare,cleared:M.cleared};
    clearSaveClick();                        // 第 1 次
    const arm1={clearArm:G.clearArm, rounds:M.rounds};
    clearSaveClick();                        // 第 2 次
    const arm2={clearArm:G.clearArm, rounds:M.rounds, screen:G.screen, settingsOpen:G.settingsOpen};
    return {before,arm1,arm2};
  })()`);
  t.ok(g14b.before.rounds===3 && g14b.arm1.clearArm>0 && g14b.arm1.rounds===3
       && g14b.arm2.rounds===0 && g14b.arm2.screen==='title' && g14b.arm2.settingsOpen===false,
    'G14-2 清档二次确认：第 1 次只亮「再点一次确认」不清档，第 2 次才清档回标题页');
  await t.ev('resetMeta(); G.settingsOpen=false; G.helpOpen=false; G.clearArm=0; enterTitle(); G.helpOpen=false; 1');

  // —— 29. 经济段（2026-11-20）三处改动：确认奖励 / Lv3 价 / 解锁梯子 ——
  // ① 第一节：怕到底立刻入账 C.CONFIRM_POINTS（doConfirm 不走 canConfirm 前置，直接兑现奖励）
  const eco1 = await J(`(()=>{
    resetMeta(); M.rounds=1; M.organs.brain=2; M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    S.scare=0;
    const mia=S.npcs.find(n=>n.id==='mia');
    doConfirm(mia);
    return {scare:S.scare, points:C.CONFIRM_POINTS, conf:S.newConfirms.join()};
  })()`);
  t.ok(eco1.scare===eco1.points && eco1.conf==='mia',
    '经济①·确认奖励：S.scare=0 后 doConfirm(米娅) → +' + eco1.points + ' 点，恰等于 C.CONFIRM_POINTS');

  // ② Lv3 价格（G16 从 30 涨到 45），技能树按钮文案真从常量读（hook text() 抓 drawTree 的绘制字符串）
  const eco2 = await J(`(()=>{
    resetMeta(); M.rounds=1; M.organs.brain=2; M.scare=999; openTree();
    const words=[],oldText=text;
    text=(c,s,...rest)=>{words.push(String(s));return oldText(c,s,...rest)};
    try{ drawTree(ctx); }finally{ text=oldText; }
    return {lv3:C.PRICE.brain.lv3, hasLv3:words.some(s=>s.includes('升到 Lv3')),
      hasPrice:words.some(s=>s.includes(String(C.PRICE.brain.lv3)+' 惊吓值'))};
  })()`);
  t.ok(eco2.lv3===35 && eco2.hasLv3 && eco2.hasPrice,
    '经济②·Lv3 价格：大脑 Lv3=35（G28 按器官定价），技能树「升到 Lv3」的成本文案确含「35 惊吓值」');

  // ③ 第三节：解锁梯子。页面没有 canBuy()，用真实 buyOrgan() + G.tree.msg + 灰按钮绘制文案验证
  const eco3 = await J(`(()=>{
    const grab=()=>{const w=[],old=text;text=(c,s,...r)=>{w.push(String(s));return old(c,s,...r)};
      try{ drawTree(ctx); }finally{ text=old; } return w;};
    resetMeta(); M.rounds=1; M.ep=10; M.scare=999; openTree();
    M.organs.brain=1; M.organs.eyes=0; M.organs.throat=0;
    buyOrgan('eyes');
    const w1=grab(), eyesBlocked={lv:M.organs.eyes, msg:G.tree.msg, guide:treeGuide(),
      gray:w1.some(s=>s.includes('先升 大脑 Lv2'))};
    M.organs.brain=2; buyOrgan('eyes'); const eyesBought=M.organs.eyes;
    buyOrgan('throat');
    const w2=grab(), throatBlocked={lv:M.organs.throat, msg:G.tree.msg, guide:treeGuide(),
      gray:w2.some(s=>s.includes('先升 千目 Lv2'))};
    M.organs.eyes=2; buyOrgan('throat'); const throatBought=M.organs.throat;
    return {eyesBlocked,eyesBought,throatBlocked,throatBought};
  })()`);
  t.ok(eco3.eyesBlocked.lv===0 && eco3.eyesBlocked.msg.includes('大脑') && eco3.eyesBlocked.msg.includes('Lv2')
      && eco3.eyesBlocked.guide.includes('先把【大脑】升到 Lv2') && eco3.eyesBlocked.gray && eco3.eyesBought===1
      && eco3.throatBlocked.lv===0 && eco3.throatBlocked.msg.includes('千目') && eco3.throatBlocked.msg.includes('Lv2')
      && eco3.throatBlocked.guide.includes('先把【千目】升到 Lv2') && eco3.throatBlocked.gray && eco3.throatBought===1,
    '经济③·解锁梯子：大脑 Lv1 买不到千目（灰按钮「先升 大脑 Lv2」→ 升 Lv2 后可买）；千目 Lv1 买不到喉囊（「先升 千目 Lv2」→ 升 Lv2 后可买）');
  await t.ev('resetMeta(); enterTitle(); G.helpOpen=false; 1');   // 收尾：干净存档、标题页

  // —— 30. G15 表现段（双杀合并飘字 / 抱娃墙）——
  // ①② 双杀：同一房间两人被同一发 voice 命中 → 收益飘字合并成一条；同局第二次不再合并
  const g15voice = await J(`(()=>{
    resetMeta(); M.rounds=1; M.organs.brain=1; M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    const find=id=>S.npcs.find(n=>n.id===id);
    const a=find('mike'), b=find('anna'), c=find('mia');
    placeNpc(a,0); placeNpc(b,2); placeNpc(c,0);   // 迈克/安娜同在客厅(room0)，米娅在走廊(room2)
    for(const n of S.npcs){
      n.guard=0; n.calm=0; n.broken=(n===c); n.hidden=false; n.dwell=1e9;
      n.walking=false; n.walk=null; n.mark=null; n.c0=null; n.used={tk:0,illu:0,voice:0};
    }
    S.lit[0]=false;                                  // 黑暗房：对口 voice 每人是 2×1.2=2.4
    S.floaters=[]; S.shake=0; S.cut=null; S.over=false; S.calledOnce=true; S.duoKill=false;
    castVoice(C.ROOMS[0].x+100,500);
    const gainTexts=()=>S.floaters.filter(f=>/^\\+/.test(f.s)).map(f=>f.s);
    const first={gains:gainTexts(), all:S.floaters.map(f=>f.s), duo:S.duoKill, shake:S.shake,
      same:b.bubbleText, voiceLine:S.floaters.some(f=>f.s.includes('爸——爸——')),
      guards:S.floaters.filter(f=>f.s==='戒备 +1').length};
    // 同局第二次：只清冷却与飘字，保留 duoKill=true 和两人的 used/guard
    S.cd.voice=0; S.floaters=[]; S.shake=0; b.bubbleText='(重置)';
    castVoice(C.ROOMS[0].x+100,500);
    const second={gains:gainTexts(), all:S.floaters.map(f=>f.s), duo:S.duoKill, shake:S.shake,
      same:b.bubbleText};
    return {first,second,per:C.SCARE_COUNTER*C.DARK};
  })()`);
  const g15f=g15voice.first, g15s=g15voice.second, per=g15voice.per;
  t.ok(g15f.gains.length===1 && hasNumbers(g15f.gains[0], per, per) && g15f.duo===true
       && g15f.shake>=0.45 && g15f.same==='这屋子今晚邪门……' && g15f.voiceLine && g15f.guards===2,
    'G15-1 双杀合并飘字：同房两人各 ' + per + '，收益飘字只有 1 条且同时含两个数 '
      + JSON.stringify(g15f.gains) + '；duoKill=' + g15f.duo + '、shake=' + g15f.shake
      + '、第二人台词「' + g15f.same + '」（台词飘字/戒备飘字各 1/2 条未被误并）');
  t.ok(g15s.gains.length===2 && g15s.gains.every(x=>!x.includes('＋')
       && (x.match(/\d+(?:\.\d+)?/g)||[]).length===1)
       && g15s.duo===true && g15s.shake<0.45 && g15s.same!=='这屋子今晚邪门……',
    'G15-2 同局第二次双杀不触发：duoKill=' + g15s.duo + ' → 恢复两条单飘字 '
      + JSON.stringify(g15s.gains) + '，无第二条合并飘字，shake=' + g15s.shake
      + '、第二人台词回到单句「' + g15s.same + '」');

  // ③④ 抱娃墙：坐实安娜 → 下一局开头抱 12 秒 → 12 秒后放下、米娅恢复可独处
  const g15hold = await J(`(()=>{
    resetMeta(); M.rounds=1; M.organs.brain=1; M.organs.eyes=1; M.organs.throat=1;
    newRound(); setScreen('round');
    const anna0=S.npcs.find(n=>n.id==='anna');
    const before={carry:anna0.carrying, holdT:S.holdT, pending:S.holdPending};
    doConfirm(anna0);
    const after={pending:S.holdPending, conf:S.newConfirms.slice()};
    startRound();                                    // newRound 跨局保留 holdPending，这里消费
    const anna=S.npcs.find(n=>n.id==='anna'), mia=S.npcs.find(n=>n.id==='mia');
    const open={carry:anna.carrying, holdT:S.holdT, pending:S.holdPending, carrySaid:S.carrySaid,
      bubble:anna.bubbleText, cut:S.cut, conf:S.newConfirms.slice()};
    // 夹具：三人分房、钉住不走、米娅的门槛与两招都齐；抱娃中她应无法独处
    placeNpc(anna,1); placeNpc(mia,0); placeNpc(S.npcs.find(n=>n.id==='mike'),0);
    for(const n of S.npcs){ n.dwell=1e9; n.guard=0; n.calm=0; n.broken=false; n.hidden=false;
      n.walking=false; n.walk=null; n.mark=null; n.c0=null; n.used={tk:0,illu:0,voice:0}; }
    S.cut=null; S.over=false; S.endTimer=-1; S.floaters=[];
    updateRound(0.05);
    const during={carry:anna.carrying, holdT:S.holdT, sameRoom:mia.room===anna.room,
      alone:npcsInRoom(mia.room).length===1, can:canConfirm(mia), room:mia.room, annaRoom:anna.room};
    let releaseJump=-1;
    for(let i=0;i<239;i++){                          // 累计 240×0.05 = 12 秒（含上面一帧）
      const was=anna.carrying, px=mia.x, py=mia.y;
      updateRound(0.05);
      if(was && !anna.carrying) releaseJump=Math.round(Math.hypot(mia.x-px, mia.y-py));
    }
    const after12={carry:anna.carrying, holdT:S.holdT, room:mia.room,
      alone:npcsInRoom(mia.room).length===1, can:canConfirm(mia), releaseJump,
      bubble:anna.bubbleText, conf:S.newConfirms.slice()};
    return {before,after,open,during,after12};
  })()`);
  const g15o=g15hold.open, g15d=g15hold.during, g15a=g15hold.after12;
  t.ok(g15o.carry===true && g15o.holdT===12 && g15o.pending===false && g15o.carrySaid===true
       && g15o.cut===null && g15hold.before.carry===false && g15hold.after.pending===true
       && g15o.bubble==='别乱跑，跟紧我。',
    'G15-3 抱娃墙开局：上一局 doConfirm(安娜) 置 holdPending → 下一局开头 carrying='
      + g15o.carry + '、holdT=' + g15o.holdT + '、台词「' + g15o.bubble + '」（carrySaid='
      + g15o.carrySaid + '，消费后 holdPending=' + g15o.pending + '）');
  t.ok(g15d.carry===true && g15d.sameRoom && !g15d.alone && g15d.can===false
       && g15a.carry===false && g15a.holdT===0 && g15a.releaseJump>=0 && g15a.releaseJump<=3,
    'G15-4 12 秒后放下：抱娃中 room 跟随 Anna(' + g15d.annaRoom + ')、独处失效、canConfirm(mia)='
      + g15d.can + '；放下瞬间位移 ' + g15a.releaseJump + 'px（≤3，G26：留在原地不再瞬移回点位）');

  // —— 31. G16 六件事：价格 / 剪影进化 / 两个按钮 / 走跑步态 / 头顶红眼 ——
  // ① 价格：Lv3 30→45，三样学满总价 175（两个解锁 + 三级各 5/45）
  const g16p = await J(`(()=>({cost:C.PRICE,
    total:C.PRICE.brain.lv2+C.PRICE.brain.lv3+C.PRICE.eyes.unlock+C.PRICE.eyes.lv2+C.PRICE.eyes.lv3+C.PRICE.throat.unlock+C.PRICE.throat.lv2+C.PRICE.throat.lv3}))()`);
  t.ok(g16p.total===205,
    'G16①·价格：C.LV_COST=' + JSON.stringify(g16p.cost) + '，学满总价 ' + g16p.total
      + '（= 两个解锁 + 三种器官各 Lv2 ' + g16p.cost[2] + ' / Lv3 ' + g16p.cost[3] + '）');

  // ②③④ 剪影进化：每长出一个器官多一只眼（底眼 2 只 + softEyeSpots 附加），学满 5 只且演出 1.6 秒
  const g16s = await J(`(()=>{
    const anna0=S.npcs.find(n=>n.id==='anna'), mia0=S.npcs.find(n=>n.id==='mia');
    mia0.room=anna0.room; mia0.x=anna0.x+80; mia0.y=anna0.y; mia0.walking=false; mia0.walk=null;   // G43：抱娃要求先同房
    const eyes=(f,maxed)=>softEyeSpots(f,maxed).length+2;
    resetMeta(); M.rounds=1; M.ep=10; M.scare=999; openTree();
    M.organs={brain:2,eyes:0,throat:0};
    buyOrgan('eyes');                                        // 长千目
    const e1={form:softForm(),eyes:eyes(softForm(),allOrgansMaxed()),dur:G.tree.evo.dur,flash:G.tree.flash};
    M.organs.eyes=2; buyOrgan('throat');                     // 长喉囊（喉囊要千目 Lv2）
    const e2={form:softForm(),eyes:eyes(softForm(),allOrgansMaxed()),dur:G.tree.evo.dur};
    M.ep=99; M.scare=9999; M.organs={brain:3,eyes:3,throat:2};
    buyLevel('throat');                                      // 第三种器官到 Lv3＝学满
    const e3={form:softForm(),eyes:eyes(softForm(),allOrgansMaxed()),dur:G.tree.evo.dur,maxed:allOrgansMaxed()};
    const src=softDraw.toString();
    return {e1,e2,e3,spots:src.includes('softEyeSpots(f,allOrgansMaxed())') && src.includes('i<spots.length')};
  })()`);
  t.ok(g16s.e1.form===1 && g16s.e1.eyes===3 && g16s.e1.dur===1.2 && g16s.e1.flash===1 && g16s.spots,
    'G16②·剪影进化：长出千目 → softForm()=' + g16s.e1.form + '、剪影眼睛 ' + g16s.e1.eyes
      + ' 只、进化演出 ' + g16s.e1.dur + ' 秒 + 白光 flash=' + g16s.e1.flash);
  t.ok(g16s.e2.form===2 && g16s.e2.eyes===4 && g16s.e2.dur===1.2,
    'G16③·剪影再进化：长出喉囊 → softForm()=' + g16s.e2.form + '、剪影眼睛 ' + g16s.e2.eyes
      + ' 只、进化演出 ' + g16s.e2.dur + ' 秒');
  t.ok(g16s.e3.maxed && g16s.e3.eyes===5 && g16s.e3.dur===1.6,
    'G16④·学满：剪影眼睛 ' + g16s.e3.eyes + ' 只、学满演出 G.tree.evo.dur=' + g16s.e3.dur + ' 秒');

  // ⑤⑥ 技能树底部两个按钮：学满 → 主按钮「冲出鱼缸」+ 缩小「再次清醒」在 (300,622,140,44)
  const g16b = await J(`(()=>{
    const grab=()=>{const w=[],old=text;text=(c,s,...r)=>{w.push(String(s));return old(c,s,...r)};
      G.btns.length=0; G.primary=null;
      try{ drawTree(ctx); }finally{ text=old; }
      return w;};
    resetMeta(); M.rounds=1; M.ep=99; M.scare=99999;
    M.organs={brain:2,eyes:1,throat:1}; openTree();
    const awake=awakeSeconds();
    const notMaxed=grab(), notBtns=G.btns.filter(b=>b.y>=600).map(b=>[b.x,b.y,b.w,b.h]);
    M.organs={brain:3,eyes:3,throat:3}; openTree();
    const awake2=awakeSeconds();
    const maxed=grab(), maxBtns=G.btns.filter(b=>b.y>=600).map(b=>[b.x,b.y,b.w,b.h]);
    return {notMaxed,notBtns,maxed,maxBtns,awake,awake2};
  })()`);
  t.ok(g16b.maxed.includes('冲出鱼缸') && g16b.maxed.some(s=>s.indexOf('再次清醒')===0)
       && JSON.stringify(g16b.maxBtns).indexOf('[470,612,340,64]')>=0
       && JSON.stringify(g16b.maxBtns).indexOf('[300,622,140,44]')>=0,
    'G16⑤·学满技能树：主按钮「冲出鱼缸」(470,612,340,64) + 缩小「再次清醒」留在 (300,622,140,44)，实测底部按钮 '
      + JSON.stringify(g16b.maxBtns));
  t.ok(!g16b.notMaxed.includes('冲出鱼缸')
       && g16b.notMaxed.includes('再次清醒（' + g16b.awake + ' 秒）')
       && JSON.stringify(g16b.notBtns).indexOf('[470,612,340,64]')>=0,
    'G16⑥·未学满技能树：主按钮仍是「再次清醒（' + g16b.awake + ' 秒）」、不给「冲出鱼缸」，底部按钮 '
      + JSON.stringify(g16b.notBtns));

  // ⑦（G18）结算页不再承担「出海」：源码里已无「去长大」分支，出海只走技能树主按钮
  const g16c = await J(`(()=>{ const src=drawSettle.toString(); return {srcOld:/'去长大'/.test(src),hasEvolve:src.includes('去进化')}; })()`);
  t.ok(!g16c.srcOld && g16c.hasEvolve,
    'G16⑦（G18）结算面板源码里已无「去长大」分支，仍保留「去进化」');
  // ⑧ 走 3.0 秒 / 跑 1.0 秒 + 4 帧步态 + 起步落脚 0.12 秒缓动
  const g16w = await J(`(()=>{
    resetMeta(); M.rounds=1; M.organs={brain:1,eyes:1,throat:1};
    newRound(); setScreen('round');
    const n=S.npcs.find(q=>q.id==='mia');
    for(const q of S.npcs) q.dwell=1e9;
    startWalk(n,1);
    const same={dur:n.walk.dur,run:n.walk.run,x0:n.x};
    updateRound(1.5);
    const mid={x:n.x,gait:n.gait,walking:n.walking};
    updateRound(1.5);
    const done={x1:n.x,walking:n.walking,gait:n.gait};
    const to=(n.room+1)%3;
    const si=n.def.spots.findIndex(s=>s.room!==n.room);   // 普通跨房（不是被叫过去）：走 0.9 + 0.9
    startWalk(n,si);
    // 取一个刚好隔一间的 spot：隔两间现在是逐间走（G37b 单独测），这里只验单段跨房节奏
    let oneStep=n.def.spots.findIndex(s=>s&&Math.abs(s.room-n.room)===1);
    if(oneStep<0) oneStep=n.spot;
    startWalk(n,oneStep);
    const cross={dur:n.walk.dur,then:n.walk.then.dur,phase:n.walk.phase,run:!!n.walk.run};
    const n2=S.npcs.find(q=>q.id==='anna'), to2=(n2.room+1)%3;
    startWalk(n2,-1,{x:C.ROOMS[to2].x+60,y:200,room:to2});
    const app={dur:n2.walk.dur,then:n2.walk.then.dur,phase:n2.walk.phase,run:n2.walk.run};
    const L=NPC_DEF.find(d=>d.id==='mia').look;
    const legs=(gf)=>{ const out=[],oldR=R;
      R=(c,x,y,w,h,col)=>{ if(col===L.pants||col===L.shoe) out.push([x,y,w,h,col]); return oldR(c,x,y,w,h,col); };
      try{ personSprite(ctx,100,100,L,'calm',{gait:gf}); }finally{ R=oldR; }
      return JSON.stringify(out); };
    const g0=legs(0),g1=legs(1),g2=legs(2),g3=legs(3),gn=legs(undefined);
    const ease={k0:walkK(0,3),k3:walkK(3,3),mid:walkK(1.5,3),start:walkK(0.06,3),end:walkK(2.94,3)};
    return {same,mid,done,cross,app,g0,g1,g2,g3,gn,ease,
      cmin:C.TRANSFER_MIN,cmax:C.TRANSFER_MAX,approach:C.CALL_APPROACH};
  })()`);
  t.ok(g16w.same.dur===3.0 && g16w.same.run===false
       && g16w.mid.x>Math.min(g16w.same.x0,g16w.done.x1) && g16w.mid.x<Math.max(g16w.same.x0,g16w.done.x1)
       && !g16w.done.walking && g16w.done.gait===0
       && g16w.cross.dur===1.6 && g16w.cross.then===1.6
       && g16w.app.phase==='approach' && g16w.app.run===true && g16w.app.dur===1.0 && g16w.app.then===0.5
       && g16w.approach===1.0 && g16w.cmin===7 && g16w.cmax===9
       && g16w.gn===g16w.g0 && g16w.g2===g16w.g0 && g16w.g1!==g16w.g0 && g16w.g3!==g16w.g0 && g16w.g1!==g16w.g3
       && g16w.ease.k0===0 && g16w.ease.k3===1 && Math.abs(g16w.ease.mid-0.5)<1e-6
       && g16w.ease.start<0.06/3 && g16w.ease.end>1-0.06/3,
    'G16⑧·走跑两态：同房 ' + g16w.same.dur + ' 秒（run=' + g16w.same.run + '）、跨房 ' + g16w.cross.dur
      + ' + ' + g16w.cross.then + '、被叫过去 approach ' + g16w.app.dur + ' 秒（run=' + g16w.app.run
      + '、淡出淡入 ' + g16w.app.then + '）、TRANSFER ' + g16w.cmin + '–' + g16w.cmax
      + '；4 帧步态互不相同且缺省＝并腿；起步 0.06 秒只走 ' + (g16w.ease.start*100).toFixed(2) + '%（匀走应 2.00%）');

  // ⑨ 盯缸红眼：脸部两只眼睛照常画 + 头顶悬浮红眼贴着头顶悬浮（4–10px）
  const g16r = await J(`(()=>{
    resetMeta(); M.rounds=1; newRound(); setScreen('round');
    const n=S.npcs.find(q=>q.id==='mia');
    n.broken=true; n.guard=C.GUARD_MAX; n.fade=1;
    const oldR=R, sp=[];
    try{
      R=(c,x,y,w,h,col)=>{ sp.push([x,y,w,h,col]); return oldR(c,x,y,w,h,col); };
      drawNpc(ctx,n,0);
      const top=n.top;
      const mk=[]; R=(c,x,y,w,h,col)=>{ mk.push([x,y,w,h,col]); return oldR(c,x,y,w,h,col); };
      drawNpcMarks(ctx,n,0);
      const red=mk.filter(a=>a[4]===COL.danger);
      return {top, faceEyes:sp.filter(a=>a[2]===2&&a[3]===2&&a[4]==='#1a1418').length,
        red:red.length, gap:red.length?top-(red[0][1]+red[0][3]/2):-999,
        spacing:red.length>1?Math.abs(red[0][0]-red[1][0]):0};
    }finally{ R=oldR; }
  })()`);
  t.ok(g16r.faceEyes===2 && g16r.red===2 && g16r.gap>=4 && g16r.gap<=10 && g16r.spacing===10,
    'G16⑨·盯缸红眼：脸部照常画 ' + g16r.faceEyes + ' 只原眼（没被红眼替换），头顶悬浮红眼 ' + g16r.red
      + ' 只、比头顶高 ' + g16r.gap + 'px（4–10，贴头）、间距 ' + g16r.spacing + 'px');
  await t.ev('resetMeta(); enterTitle(); G.helpOpen=false; 1');   // 收尾：干净存档、标题页

  // —— 32. G17 AI 家人：零请求 / 关闭态 / 3 秒降级 / D 面板 / 白名单 ——
  // ① file:// 下零 fetch（探测协议参数直接传 file:，页面本身跑在 http 本地服务上）
  const g17a = await J(`(()=>{
    const real=fetch; let n=0; window.fetch=(...a)=>{n++; return real(...a);};
    resetMeta(); M.ai=1; AI.enabled=false; AI.warned=false;
    try{ aiProbe('file:',''); }finally{ window.fetch=real; }
    return {n, enabled:AI.enabled, probed:AI.probed};
  })()`);
  t.ok(g17a.n===0 && g17a.enabled===false && g17a.probed===true,
    'G17①·file:// 零请求：aiProbe(file:) 的 fetch 次数 ' + g17a.n + '，AI.enabled=' + g17a.enabled);

  // ② 关闭时不发请求（即便协议可联网、域名可达也不探测）
  const g17b = await J(`(()=>{
    const real=fetch; let n=0; window.fetch=(...a)=>{n++; return real(...a);};
    resetMeta(); M.ai=0; AI.enabled=true; AI.warned=false;
    try{ aiProbe('https:','example.com'); }finally{ window.fetch=real; }
    return {n, enabled:AI.enabled, warned:AI.warned};
  })()`);
  t.ok(g17b.n===0 && g17b.enabled===false && g17b.warned===false,
    'G17②·关闭零请求：M.ai=0 时 fetch 次数 ' + g17b.n + '，AI.enabled=false 且不弹降级提示');

  // ③ 开启但 URL 不可达：fetch 永不 settle → 3 秒 AbortController 收口，不崩、不重试、不写日志
  const g17c = JSON.parse(await t.ev(`(async()=>{
    const real=fetch;
    window.fetch=(url,opt)=>new Promise((res,rej)=>{        // 模拟真实 fetch：只在 AbortController 发信号时拒绝
      if(opt&&opt.signal) opt.signal.addEventListener('abort',()=>rej(new Error('abort')));
    });
    resetMeta(); M.ai=1; AI.enabled=true; AI.pending=false; AI.last=-1e9;
    newRound(); setScreen('round');
    const t0=performance.now(); aiPost(S.npcs[0]);
    await new Promise(r=>setTimeout(r,8300));
    const ms=Math.round(performance.now()-t0);
    window.fetch=real;
    return JSON.stringify({ms, pending:AI.pending, log:S.aiLog.length});
  })()`));
  t.ok(g17c.ms>=7800 && g17c.ms<9200 && g17c.pending===false && g17c.log===0,
    'G17③·8 秒降级：不可达时 ' + g17c.ms + 'ms 释放 pending（无重试、无日志、页面未崩）');

  // ④ D 面板渲染最近 5 条（6 条里最早那条被挤掉）
  const g17d = await J(`(()=>{
    resetMeta(); M.ai=1; AI.enabled=true; newRound(); setScreen('round');
    S.aiLog=[1,2,3,4,5,6].map(i=>({who:'mike',action:'watch',line:'台词'+i,reason:'理由'+i,ms:i*10,t:i}));
    G.aiPanel=true;
    const words=[],oldText=text; text=(c,s,...rest)=>{words.push(String(s));return oldText(c,s,...rest)};
    try{ drawAiPanel(ctx); }finally{ text=oldText; G.aiPanel=false; }
    M.ai=0; const off=aiPanelOff(); M.ai=1;
    return {title:words.includes('他们的决定'), rows:words.filter(s=>s.includes('ms')&&s.includes('盯着鱼缸')).length,
      oldest:words.some(s=>s.includes('台词1')), newest:words.some(s=>s.includes('台词6')),
      reason:words.some(s=>s.includes('理由6')), off};
  })()`);
  t.ok(g17d.title && g17d.rows===5 && !g17d.oldest && g17d.newest && g17d.reason && g17d.off==='AI 家人已关闭',
    'G17④·D 面板：标题「他们的决定」、渲染最近 ' + g17d.rows + ' 条（最早一条已挤出）、关时显示「' + g17d.off + '」');

  // ⑤ 动作只在六个白名单内：非法动作被拒，六个合法动作全部落到已有函数并进日志（环形 20 条）
  const g17e = await J(`(()=>{
    resetMeta(); newRound(); setScreen('round');
    const n=S.npcs.find(q=>q.id==='mike');
    const before=S.aiLog.length, bad=aiExecute(n,'do_confirm','越权','越权',1), afterBad=S.aiLog.length;
    const ob0=S.objs.find(o=>o.room===n.room&&o.kind!=='lamp'); if(ob0) ob0.touched=G.t;   // G35：收东西只收动过的
    // G38b 起：正在走路的人不接新决策（回包可能比出发晚），这里每条动作前先让他站定
    const done=AI_ACTIONS.map(a=>{ if(ob0&&a==='take_item') ob0.stashUntil=0;
      n.walking=false; n.walk=null; n.walkNext=null;
      return aiExecute(n,a,'我来看看','理由',12)&&S.aiLog[S.aiLog.length-1].action===a; });
    for(let i=0;i<25;i++){ n.walking=false; n.walk=null; n.walkNext=null; aiExecute(n,'watch','','',1); }
    return {list:AI_ACTIONS.slice(), all:done.every(Boolean), bad, before, afterBad,
      cap:S.aiLog.length, capActions:S.aiLog.every(e=>AI_ACTIONS.includes(e.action))};
  })()`);
  const g17wanted=['cover_tank','guard_child','watch','open_light','call_family','check_room','take_item','lock_room'];
  t.ok(g17e.list.length===8 && g17wanted.every(a=>g17e.list.includes(a)) && g17e.all
       && g17e.bad===false && g17e.afterBad===g17e.before && g17e.cap===20 && g17e.capActions,
    'G17⑤·白名单：八个动作 ' + g17e.list.join('/') + ' 全部执行；越权动作被拒、日志环形封顶 ' + g17e.cap + ' 条');
  // ⑥' G33：AI 家人记忆（跨局累计）+ 新动作 take_item / lock_room
  const g33 = await J(`(()=>{
    resetMeta(); newRound(); setScreen('round');
    const m=S.npcs.find(q=>q.id==='mike');
    m.used={tk:0,illu:0,voice:0}; m.guard=0;
    scare(m,'tk'); scare(m,'tk'); scare(m,'voice');
    const mem=JSON.parse(JSON.stringify(M.mem.mike));
    const snap=aiSnapshot(m), hasMem=!!(snap.memory && snap.memory.tk===2 && snap.memory.voice===1);
    const n2=S.npcs.find(q=>q.id==='anna');
    const noTouch=aiExecute(n2,'take_item','收起来了','理由',9) && S.aiLog[S.aiLog.length-1].action==='check_room';
    // 退回四处查看会让 n2 走起来，这里先把它按回客厅并标记一件道具"被动过"
    n2.walking=false; n2.walkT=0; n2.room=0; n2.x=C.ROOMS[0].x+140;
    const ob2=S.objs.find(o=>o.room===0&&o.kind!=='lamp'); if(ob2){ ob2.touched=G.t; ob2.stashUntil=0; }
    const okTake=aiExecute(n2,'take_item','收起来了','理由',9);
    const stashed=S.objs.filter(o=>o.room===n2.room && o.kind!=='lamp' && o.stashUntil>0).length;
    const okLock=aiExecute(n2,'lock_room','锁门','理由',9);
    const locked=S.lockUntil[n2.room]>G.t;
    // G33b：锁着的房间，幻觉直接被拦（cd 不消耗），并飘「门锁着」
    S.cd.illu=0; S.floaters.length=0; castIllu(n2.x, headY(n2)+20);
    const denied=(S.cd.illu===0) && S.floaters.some(f=>String(f.s||'').indexOf('门锁着')>=0);
    // G34：收起/锁门必须"到点自动恢复"（原本挂在倒计时 S.time 上，会持续到本局结束）
    const active=()=>S.objs.filter(o=>o.stashUntil>0&&G.t<o.stashUntil).length;
    const before=active(); G.t+=9; const after=active();
    const lockBefore=(S.lockUntil[n2.room]>0&&G.t-9<S.lockUntil[n2.room])?1:0, lockAfter=S.lockUntil[n2.room]>0&&G.t<S.lockUntil[n2.room]?1:0;
    G.t-=9;
    return {mem, hasMem, noTouch, okTake, stashed, okLock, locked, denied, expire:{before,after,lockBefore,lockAfter}, cn:!!AI_ACTION_CN.take_item};
  })()`);
  t.ok(g33.mem.tk===2 && g33.mem.voice===1 && g33.hasMem && g33.noTouch && g33.okTake && g33.stashed>=1 && g33.okLock && g33.locked && g33.denied && g33.cn && g33.expire.before>=1 && g33.expire.after===0 && g33.expire.lockBefore===1 && g33.expire.lockAfter===0,
    'G33·家人记忆与新动作：记下念力 '+g33.mem.tk+' / 声音 '+g33.mem.voice+'，快照带 memory；收东西 '+g33.stashed
    +' 件（没动过时退回四处查看 '+(g33.noTouch?'是':'否')+'）、锁门 '+(g33.locked?'生效':'未生效')+'、锁着的房间幻觉被拦 '+(g33.denied?'是':'否')
    +'、收起 8 秒后恢复 '+(g33.expire.after===0?'是':'否')+'、锁门 6 秒后恢复 '+(g33.expire.lockAfter===0?'是':'否')+'；面板有中文动作名');

  // ⑥ 教学局（第 1 局）不发决策请求：首分钟是脚本化的，AI 不能插手
  const g17f = await J(`(()=>{
    const real=fetch; let n=0; window.fetch=(...a)=>{n++; return new Promise(()=>{});};
    resetMeta(); M.rounds=0; M.ai=1; AI.enabled=true; AI.pending=false; AI.warned=false;
    newRound(); setScreen('round'); AI.last=-1e9; G.t=100;
    try{ aiTick(); }finally{ window.fetch=real; }
    return {n, tutorial:!!S.tutorial, rounds:M.rounds};
  })()`);
  t.ok(g17f.n===0 && g17f.tutorial===true,
    'G17⑥·教学局零请求：第 1 局 aiTick 的 fetch 次数 ' + g17f.n + '（tutorial=' + g17f.tutorial + '）');

  await t.ev('resetMeta(); enterTitle(); G.helpOpen=false; G.aiPanel=false; 1');
  // ═══════════ 24. G19：缺招只在已解锁时闪 / 首次目击给解释 / 进化页 AI 标签 ═══════════
  const g19a = await J(`(()=>{
    resetMeta(); M.rounds=0; M.organs={brain:1};        // 教学局：只有大脑
    newRound(); setScreen('round');
    const n=S.npcs.find(q=>q.id==='mia');
    n.guard=0; n.mark={ab:'tk',t:3};                     // 刚用念力起手，该补「幻觉」
    const before=nextAbilityFx(n);                       // 幻觉未解锁 → 不该闪
    M.organs.eyes=1;                                     // 解锁千目
    const after=nextAbilityFx(n);                        // 现在应闪 illu
    return {before, after};
  })()`);
  t.ok(g19a.before===null && g19a.after==='illu',
    'G19①·缺招闪只在已解锁后：未解锁=' + g19a.before + '，解锁千目后=' + g19a.after);
  const g19b = await J(`(()=>{
    resetMeta(); M.rounds=2; newRound(); setScreen('round');
    S.witness=0; S.witnessCd={}; S.t+=100; S.tipN=2;   // 预算已满，关键提示仍要能顶进来
    witness(0,300,400,null);
    return {w:S.witness, tip:!!(M.tips&&M.tips.witnessFirst), shown:!!(S.hint&&/被看见/.test(S.hint.text)), txt:S.hint?String(S.hint.text):''};
  })()`);
  t.ok(g19b.w===1 && g19b.tip===true && g19b.shown===true,
    'G19②·第一次目击即解释（预算满也要顶出来）：witness=' + g19b.w + '，tip=' + g19b.tip + '，屏幕上=' + g19b.shown + '，文案=' + g19b.txt);

  // —— 25. G23：幻觉也会被旁人看见；声音打全房不算目击 ——
  const g23 = await J(`(()=>{
    const setup=()=>{ resetMeta(); M.rounds=3; newRound(); setScreen('round');
      S.npcs.forEach(n=>{ n.room=(n.id==='mike'||n.id==='mia')?0:1; n.hidden=false; });
      const m=S.npcs.find(n=>n.id==='mike'), i=S.npcs.find(n=>n.id==='mia');
      m.x=300; m.y=560; i.x=200; i.y=600;
      S.t+=100; S.witness=0; S.witnessCd={};
    };
    const out={};
    setup(); { const m=S.npcs.find(n=>n.id==='mike'); castIllu(m.x,m.y-20); out.illuTwo=S.witness; }
    setup(); { const i=S.npcs.find(n=>n.id==='mia'); i.room=2; i.x=1010; i.y=430; const m=S.npcs.find(n=>n.id==='mike'); castIllu(m.x,m.y-20); out.illuSolo=S.witness; }
    setup(); castVoice(100,545); out.voiceTwo=S.witness;
    setup(); { const m=S.npcs.find(n=>n.id==='mike'); const o=S.objs.find(o=>roomOf(o.x)===0); tkHit(o,'poke'); out.tkTwo=S.witness; }
    return out;
  })()`);
  t.ok(g23.illuTwo===1 && g23.illuSolo===0 && g23.voiceTwo===0 && g23.tkTwo===1,
    'G23·幻觉被旁人看见=' + g23.illuTwo + '（应为 1）、幻觉独处=' + g23.illuSolo + '（应为 0）、声音双杀=' + g23.voiceTwo + '（应为 0）、念力被看见=' + g23.tkTwo + '（应为 1）');

  // —— 25. 审计加固：二周目清残留标记、存档缺字段兜底 —— //
  const audit = await J(`(()=>{
    resetMeta(); M.rounds=4; S.holdPending=true; S.holdT=12;
    newGamePlus();
    const ngp={holdPending:!!S.holdPending, holdT:S.holdT||0};
    localStorage.setItem(C.SAVE_KEY, JSON.stringify({v:2, scare:42}));
    const m=loadMeta();
    const merged={scare:m.scare, organsOk:!!(m.organs&&typeof m.organs.brain==='number'&&typeof m.organs.eyes==='number'),
      confirmedOk:!!(m.confirmed&&typeof m.confirmed.mike==='number'), tipsOk:!!m.tips, v:m.v};
    localStorage.removeItem(C.SAVE_KEY);
    return {ngp, merged};
  })()`);
  t.ok(audit.ngp.holdPending===false && audit.ngp.holdT===0,
    '审计①二周目 newGamePlus 清掉上一章残留的抱娃标记（holdPending=false）');
  t.ok(audit.merged.scare===42 && audit.merged.organsOk && audit.merged.confirmedOk && audit.merged.tipsOk && audit.merged.v===2,
    '审计③loadMeta 缺字段兜底：只存 {v:2,scare:42} 也能读出 organs/confirmed/tips 默认值，不整份丢弃');


  // —— 26. 审计⑥：起不了手时要说清原因；起疑过期也要给一句 —— //
  const whyExp = await J(`(()=>{
    resetMeta(); M.rounds=3; newRound(); setScreen('round');
    const m=S.npcs.find(n=>n.id==='mike');
    S.npcs.forEach(n=>{n.walking=false;n.walk=null;n.fade=1;n.guard=0;n.dwell=1e9;});
    m.room=0;m.x=300;m.y=560; S.npcs.filter(n=>n!==m).forEach(n=>{n.room=2;n.x=1000;n.y=520;});
    m.used.tk=1; m.used.voice=1;            // 先“试过一次配合”，才该解释
    scare(m,'tk');
    const why=(S.floaters||[]).map(f=>f.s).filter(Boolean).join('|');
    S.floaters=[];
    m.mark={ab:'tk',t:0.02}; m.c0=0; for(let i=0;i<3;i++) updateRound(0.02);
    const exp=(S.floaters||[]).map(f=>f.s).filter(Boolean).join('|');
    resetMeta(); newRound();
    return {why, exp};
  })()`);
  t.ok(/还不信/.test(whyExp.why),
    '审计⑥门槛未达时命中说人话（不把等级塞进飘字）：' + whyExp.why);
  t.ok(/时间过了/.test(whyExp.exp),
    '审计⑥起疑过期会提示重来：' + whyExp.exp);
  // 时机：只点一下（另一招没用过）→ 一句解释都不该冒出来
  const whyQuiet = await J(`(()=>{
    resetMeta(); M.rounds=3; newRound(); setScreen('round');
    const m=S.npcs.find(n=>n.id==='mike');
    S.npcs.forEach(n=>{n.walking=false;n.walk=null;n.fade=1;n.guard=0;n.dwell=1e9;n.used={tk:0,illu:0,voice:0};});
    m.room=0;m.x=300;m.y=560; S.npcs.filter(n=>n!==m).forEach(n=>{n.room=2;n.x=1000;n.y=520;});
    S.floaters=[];
    scare(m,'tk');                              // 第一次随手点：只上了一招
    const txt=(S.floaters||[]).map(f=>f.s).filter(Boolean).join('|');
    resetMeta(); newRound();
    return {txt};
  })()`);
  t.ok(!/还不信|旁边有人|还没长出来|没用了/.test(whyQuiet.txt),
    '审计⑥时机：只随手点一下时不出解释（两招都用过才解释）：' + whyQuiet.txt);


  // G42：开灯说话算话——台词说全开就全开，只说一间就只亮一间
  const lampAll = await J(`(()=>{
    resetMeta(); M.rounds=3; newRound(); setScreen('round');
    S.lit=[false,false,false];
    const a=S.npcs.find(n=>n.id==='anna'); a.walking=false; a.walk=null; a.room=1;
    aiExecute(a,'open_light','灯全打开。','想看清',10);
    return {lit:S.lit.slice()};
  })()`);
  t.ok(lampAll.lit.every(Boolean), 'G42 台词说「全打开」时三间都亮：' + JSON.stringify(lampAll.lit));

  const lampOne = await J(`(()=>{
    resetMeta(); M.rounds=3; newRound(); setScreen('round');
    S.lit=[false,false,false];
    const a=S.npcs.find(n=>n.id==='anna'); a.walking=false; a.walk=null; a.room=1;
    aiExecute(a,'open_light','把厨房的灯开着。','想看清',10);
    return {lit:S.lit.slice(), room:a.room};
  })()`);
  t.ok(lampOne.lit[1] && !lampOne.lit[0] && !lampOne.lit[2],
    'G42b 只说自己这间就只亮这一间：' + JSON.stringify(lampOne.lit));

  // G43：抱娃必须先同房；不同房时安娜走过去，米娅不会被瞬移
  const holdFar = await J(`(()=>{
    resetMeta(); M.rounds=3; newRound(); setScreen('round');
    const a=S.npcs.find(n=>n.id==='anna'), m=S.npcs.find(n=>n.id==='mia');
    a.walking=false; a.walk=null; a.carrying=false; m.broken=false; a.broken=false;
    a.room=0; a.x=300; m.room=2; m.x=1000; m.y=520; S.holdT=0; S.holdSaid=false; S.carrySaid=false;
    aiExecute(a,'guard_child','抱住她。','先护住',10);
    return {miaRoom:m.room, annaWalking:a.walking, holdT:S.holdT};
  })()`);
  t.ok(holdFar.miaRoom===2 && holdFar.annaWalking && holdFar.holdT>0,
    'G43 不同房时安娜先走过去、米娅不瞬移：' + JSON.stringify(holdFar));

  // G44：check_room 一定换房
  const crossOnly = await J(`(()=>{
    resetMeta(); M.rounds=3; newRound(); setScreen('round');
    const m=S.npcs.find(n=>n.id==='mike'); m.spot=0; m.room=m.def.spots[0].room;
    const out=[];
    for(let k=0;k<20;k++){ const idx=pickSpotCross(m); out.push(m.def.spots[idx].room); }
    return {rooms:Array.from(new Set(out)), cur:m.room};
  })()`);
  t.ok(crossOnly.rooms.length && crossOnly.rooms.every(r=>r!==crossOnly.cur),
    'G44 check_room 每次都换到别的房间：' + JSON.stringify(crossOnly));


}
