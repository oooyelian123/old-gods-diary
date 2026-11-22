// 一条命令把三套自测都跑一遍（在「02-游戏版本」文件夹里）：
//   node 自测脚本/all.mjs                     默认测上一层的 邪神复苏日记-第一章.html
//   node 自测脚本/all.mjs 别的版本.html        换一个文件测
// 三套：01-smoke 开场到技能树 / 02-rules 规则全程到破缸 / 03-extra 被识破、提示、缩放等边角
// 从 M1-1.1 起，三套剧本的期望值都从「被测页面」里的 C 常量算，不写死数字：
// 改 C 里的数值不用改测试；传别的版本 html 也不会出现两份常量不同步。
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = path.resolve(process.argv[2] || path.join(here, '..', '邪神复苏日记-第一章.html'));
let bad = 0, total = 0;
for (const s of ['01-smoke.mjs', '02-rules.mjs', '03-extra.mjs']) {
  const r = spawnSync(process.execPath, [path.join(here, 'run.mjs'), html, path.join(here, s)], { encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  const pass = (out.match(/✓/g) || []).length, fail = (out.match(/✗/g) || []).length;
  total += pass;
  console.log(`${s}  通过 ${pass}  失败 ${fail}` + (r.status ? '   ← 有问题' : ''));
  if (r.status) { bad++; console.log(out.split('\n').filter(l => /✗|页面报错|脚本异常|eval 失败/.test(l)).slice(0, 12).join('\n')); }
}
console.log(bad ? `有 ${bad} 套没过，见上` : `全部通过（${total} 条检查，页面零报错）`);
process.exit(bad ? 1 : 0);
