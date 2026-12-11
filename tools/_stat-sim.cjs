// 全数值穷举：哪些变量在任意选项路径下可能为负
const fs = require('fs');
const days = ['05','06','07','08','09','10','11','12'];
const INIT = { unit:100, ammo:60, fort:55, morale:58, evac:10, retreat:30, intl:35, pressure:10, score:0, ctrl:32, boats:0 };

function parseDay(d) {
  const lines = fs.readFileSync(`game/scene/turn/day${d}.txt`, 'utf8').split('\n').map(l => l.trim());
  const groups = [];
  let cur = null;
  for (const l of lines) {
    const m = l.match(/^choose:(.*);$/);
    if (m) { cur = { branches: m[1].split('|').map(() => ({})) }; groups.push(cur); cur.idx = null; continue; }
    if (cur) {
      const lm = l.match(/^label:c\d+_o(\d+);$/);
      if (lm) { cur.idx = Number(lm[1]); continue; }
      if (/^label:.*_end;$/.test(l)) { cur = null; continue; }
      if (cur.idx != null) {
        const vm = l.match(/^setVar:(\w+)=(\w+)([+-])(\d+);$/);
        if (vm && vm[1] === vm[2]) {
          const b = cur.branches[cur.idx];
          b[vm[1]] = (b[vm[1]] || 0) + (vm[3] === '-' ? -1 : 1) * Number(vm[4]);
        }
      }
    }
  }
  // 漂移块：pressure+9 前后三行
  const drift = {};
  const pi = lines.findIndex(l => l === 'setVar:pressure=pressure+9;');
  for (let k = pi - 3; k <= pi; k++) {
    const vm = (lines[k] || '').match(/^setVar:(\w+)=(\w+)([+-])(\d+);$/);
    if (vm && vm[1] === vm[2]) drift[vm[1]] = (drift[vm[1]] || 0) + (vm[3] === '-' ? -1 : 1) * Number(vm[4]);
  }
  return { groups: groups.map(g => g.branches), drift };
}

const parsed = days.map(parseDay);

// 对每个变量做 DP（值域有界，用集合）
for (const v of Object.keys(INIT)) {
  let states = new Set([INIT[v]]);
  let minSeen = INIT[v], maxSeen = INIT[v];
  for (let i = 0; i < parsed.length; i++) {
    const { groups, drift } = parsed[i];
    const dv = drift[v] || 0;
    const next = new Set();
    const rec = (gi, acc) => {
      if (gi >= groups.length) {
        let val = acc - dv; // 注意 drift 已含符号
        val = acc + dv;
        next.add(val);
        if (val < minSeen) minSeen = val;
        if (val > maxSeen) maxSeen = val;
        return;
      }
      const brs = groups[gi];
      brs.forEach(b => rec(gi + 1, acc + (b[v] || 0)));
    };
    for (const s of states) rec(0, s);
    states = next;
  }
  const arr = [...states].sort((a, b) => a - b);
  const flag = arr[0] < 0 ? '  ⚠ 可能为负' : '';
  console.log(`${v.padEnd(9)} 终局区间 ${String(arr[0]).padStart(4)}..${String(arr[arr.length-1]).padStart(4)}   全程最低 ${minSeen}${flag}`);
}
