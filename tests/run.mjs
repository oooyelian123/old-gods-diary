// 自测跑步机：起一个看不见的 Edge，把小游戏真的点一遍，检查规则对不对。
// 只动它自己起的那个浏览器（独立临时 profile，跑完自己关、自己清），不碰平时用的浏览器。
//
// 用法（在「古神小游戏开发日志」文件夹里）：
//   node 自测脚本/all.mjs                          三套全跑，最后给一句结论
//   node 自测脚本/run.mjs <游戏.html> <剧本.mjs> [截图目录]   只跑一套
//   加环境变量 RR_FILE=1 → 按「双击打开」的方式（file://）加载
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [,, htmlPath, scenarioPath, outArg] = process.argv;
if (!htmlPath || !scenarioPath) { console.log('用法：node run.mjs <游戏.html> <剧本.mjs> [截图目录]'); process.exit(2); }
const outDir = outArg || path.join(os.tmpdir(), 'rr-shots');
fs.mkdirSync(outDir, { recursive: true });

const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean)
  .map(d => path.join(d, 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find(p => fs.existsSync(p));
if (!edge) { console.log('找不到 Edge（msedge.exe），自测没法跑'); process.exit(2); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.on('error', rej); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

const srv = http.createServer((req, res) => {
  if (req.url === '/' || req.url.startsWith('/?')) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(fs.readFileSync(htmlPath)); }
  else { res.writeHead(404); res.end(); }
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const webPort = srv.address().port, dbgPort = await freePort();
const useFile = !!process.env.RR_FILE;
const prof = path.join(os.tmpdir(), 'rr-edge-prof-' + process.pid);
const child = spawn(edge, ['--headless=new', `--remote-debugging-port=${dbgPort}`, `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--disable-gpu', '--mute-audio', '--hide-scrollbars', '--window-size=1280,720', '--autoplay-policy=no-user-gesture-required',
  useFile ? pathToFileURL(path.resolve(htmlPath)).href : `http://127.0.0.1:${webPort}/`], { stdio: 'ignore' });
let exited = false; child.on('exit', () => { exited = true; });

let code = 0, ws = null;
try {
  let target = null;
  for (let i = 0; i < 80 && !target; i++) {
    await sleep(250);
    try {
      const l = await (await fetch(`http://127.0.0.1:${dbgPort}/json/list`)).json();
      target = l.find(t => t.type === 'page' && (useFile ? t.url.startsWith('file') : t.url.includes(String(webPort))));
    } catch (e) {}
  }
  if (!target) throw new Error('连不上无头浏览器');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', () => rej(new Error('ws error'))); });
  let seq = 0; const pend = new Map(); const errors = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push('EXC ' + ((d.exception && d.exception.description) || d.text) + ' @' + d.lineNumber + ',' + d.columnNumber); }
    else if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) errors.push('CONSOLE.' + m.params.type + ' ' + m.params.args.map(a => a.value || a.description).join(' '));
  });
  const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pend.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const api = {
    errors, sleep, send, outDir,
    async ev(expr) {      // 在页面里算一个表达式
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error('eval 失败 ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text) + ' << ' + expr.slice(0, 140));
      return r.result.value;
    },
    async move(x, y) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 }); },
    async down(x, y) { await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 }); },
    async up(x, y) { await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 }); },
    async click(x, y) { await api.move(x, y); await api.down(x, y); await api.up(x, y); },
    async drag(x1, y1, x2, y2, steps = 8) {
      await api.move(x1, y1); await api.down(x1, y1);
      for (let i = 1; i <= steps; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1 + (x2 - x1) * i / steps, y: y1 + (y2 - y1) * i / steps, button: 'left', buttons: 1 }); await sleep(16); }
      await api.up(x2, y2);
    },
    async key(k) {
      const one = k.length === 1, codeName = one && k >= '0' && k <= '9' ? 'Digit' + k : one ? 'Key' + k.toUpperCase() : k;
      const vk = one ? k.toUpperCase().charCodeAt(0) : (k === 'Enter' ? 13 : 0);
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: codeName, text: one ? k : undefined, windowsVirtualKeyCode: vk });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: codeName, windowsVirtualKeyCode: vk });
    },
    async shot(name) {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      const f = path.join(outDir, name + '.png'); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); return f;
    },
    async reload() { await send('Page.reload', {}); await sleep(700); },
    log: (...a) => console.log(...a),
    ok(cond, msg) { if (cond) console.log('  ✓ ' + msg); else { console.log('  ✗ ' + msg); code = 1; } }
  };
  await sleep(700);
  const scenario = (await import(pathToFileURL(path.resolve(scenarioPath)).href)).default;
  await scenario(api);
  if (errors.length) { code = 1; console.log('页面报错 ' + errors.length + ' 条：'); for (const e of errors.slice(0, 12)) console.log('  ' + e.slice(0, 400)); }
  else console.log('页面报错 0 条');
  try { await send('Browser.close'); } catch (e) {}
} catch (e) { code = 1; console.log('脚本异常：' + (e && e.stack || e)); }
finally {
  try { ws && ws.close(); } catch (e) {}
  for (let i = 0; i < 20 && !exited; i++) await sleep(150);
  if (!exited) { try { child.kill(); } catch (e) {} await sleep(400); }
  srv.close();
  for (let i = 0; i < 5; i++) { try { fs.rmSync(prof, { recursive: true, force: true }); break; } catch (e) { await sleep(300); } }
  console.log('浏览器已退出：' + exited + '；临时 profile 已清：' + !fs.existsSync(prof) + '；截图在 ' + outDir);
}
process.exit(code);
