// 线性区间分析：结局路由能否真正分化
// 每个选择点的三个选项对 (score,evac,retreat,pressure,morale,ctrl,intl,unit,ammo,fort,boats) 的 delta
// 贪心求 total 与关键变量的可达 min/max
import { readFileSync } from 'node:fs';

const days = ['day05','day06','day07','day08','day09','day10','day11','day12'];
const KEYS = ['unit','ammo','fort','morale','evac','retreat','intl','pressure','score','ctrl','boats','tangshan'];
const BASE = { unit:100, ammo:60, fort:55, morale:58, evac:10, retreat:30, intl:35, pressure:10, score:0, ctrl:32, boats:0, tangshan:-1 };

function deltaOf(exprRaw) {
  // 返回 {key:delta} 或 null
  let expr = exprRaw.trim();
  expr = expr.replace(/\s+-when=.+$/, '').replace(/\s*;\s*$/, '');
  const n = Number(expr);
  if (!Number.isNaN(n)) return null; // 纯数字赋值，不影响差值方向（罕见）
  const pm = expr.match(/^([a-zA-Z]+)\s*([+-])\s*(\d+)$/);
  if (pm) {
    const d = Number(pm[3]) * (pm[2] === '-' ? -1 : 1);
    return { [pm[1]]: d };
  }
  return null;
}

// 解析 day 文件为：straight（主线必走的 setVar 集合，按是否条件区分）与 choices
function parse(file) {
  const lines = readFileSync(file, 'utf8').split('\n').map(s => s.trim());
  const straight = [];   // 无条件主线 delta
  const choices = [];    // [{options:[[delta,...], ...]}]
  let curChoice = null;  // 当前解析到第几个选项
  let mode = null;       // 'straight' | 'opt'
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line || line.startsWith(';')) continue;

    if (/^choose:/.test(line)) {
      curChoice = { options: [] };
      choices.push(curChoice);
      mode = 'straight'; // choose 行本身不产生 delta
      continue;
    }
    if (/^label:/.test(line)) {
      const lab = line.match(/^label:(\w+)/)[1];
      if (curChoice) {
        const optM = lab.match(/^c\d+_o(\d+)$/);
        if (optM) {
          // 进入某个选项体
          curChoice.options[Number(optM[1])] = [];
          mode = 'opt';
        } else if (/^c\d+_end$/.test(lab) || /^open_/.test(lab) || /^paper_/.test(lab) || /^route_/.test(lab)) {
          mode = 'straight';
        }
      }
      continue;
    }
    if (/^jumpLabel:/.test(line)) { mode = 'straight'; continue; }
    if (/^changeScene:/.test(line) || /^callScene:/.test(line)) { continue; }
    const sm = line.match(/^setVar:([a-zA-Z]+)=(.+);$/);
    if (sm) {
      const d = deltaOf(sm[2]);
      if (!d) continue;
      if (mode === 'opt' && curChoice) {
        const cur = curChoice.options.length - 1;
        if (cur >= 0) curChoice.options[cur].push(d);
        else straight.push(d);
      } else {
        straight.push(d);
      }
    }
  }
  return { straight, choices };
}

function applyDelta(state, d) { for (const k in d) state[k] += d[k]; }

// 逐日累积：求 total 与压力/士气的区间
const keys = { score:0, evac:0, retreat:0, pressure:0, morale:0, intl:0, ctrl:0 };
let totalMin = BASE.score + BASE.evac + BASE.retreat - BASE.pressure;
let totalMax = totalMin;
let presMin = BASE.pressure, presMax = BASE.pressure;
let morMin = BASE.morale, morMax = BASE.morale;
let intlMin = BASE.intl, intlMax = BASE.intl;

for (const d of days) {
  const { straight, choices } = parse(`game/scene/turn/${d}.txt`);
  const s = { ...BASE }; // 用 base 归零做增量计算
  for (const dd of straight) applyDelta(s, dd);
  const straightD = { score: s.score - BASE.score, evac: s.evac - BASE.evac, retreat: s.retreat - BASE.retreat, pressure: s.pressure - BASE.pressure, morale: s.morale - BASE.morale, intl: s.intl - BASE.intl };

  let lo = { ...straightD }, hi = { ...straightD };
  for (const c of choices) {
    // 每个选项对 total 的贡献
    const opts = c.options.map(list => {
      const t = { score:0, evac:0, retreat:0, pressure:0, morale:0, intl:0 };
      for (const dd of list) for (const k in dd) if (k in t) t[k] += dd[k];
      return t;
    });
    for (const k of ['score','evac','retreat','pressure','morale','intl']) {
      const vals = opts.map(o => o[k]);
      lo[k] += Math.min(...vals);
      hi[k] += Math.max(...vals);
    }
  }
  console.log(`${d}: straight(score=${straightD.score},evac=${straightD.evac},retreat=${straightD.retreat},pres=${straightD.pressure},mor=${straightD.morale},intl=${straightD.intl}) choices=${choices.length}`);
  totalMin += lo.score + lo.evac + lo.retreat - lo.pressure;
  totalMax += hi.score + hi.evac + hi.retreat - hi.pressure;
  presMin += lo.pressure; presMax += hi.pressure;
  morMin += lo.morale; morMax += hi.morale;
  intlMin += lo.intl; intlMax += hi.intl;
}

const totalOf = (st) => st.score + st.evac + st.retreat - st.pressure;
console.log(`\n=== 八天累积可达区间 ===`);
console.log(`total: ${totalMin} .. ${totalMax}`);
console.log(`pressure: ${presMin} .. ${presMax}  (阈值 early>=96)`);
console.log(`morale: ${morMin} .. ${morMax}  (阈值 early<=16)`);
console.log(`intl: ${intlMin} .. ${intlMax}  (阈值 best 需 >=55)`);
console.log(`\n=== 路由判定 ===`);
console.log(`best 需 total>=150 且 intl>=55：total 上限 ${totalMax}，intl 上限 ${intlMax}`);
console.log(`good 需 total>=105：`);
console.log(`base 兜底：`);
console.log(`early 需 pressure>=96 或 morale<=16：`);
