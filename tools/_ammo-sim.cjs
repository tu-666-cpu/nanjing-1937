// DP：穷举所有选项组合下的弹药轨迹（含钳制），检查是否可能为负
const fs = require('fs');
const days = ['05','06','07','08','09','10','11','12'];

function parseDay(d) {
  const lines = fs.readFileSync(`game/scene/turn/day${d}.txt`, 'utf8').split('\n').map(l => l.trim());
  const groups = [];
  let cur = null;
  for (const l of lines) {
    const m = l.match(/^choose:(.*);$/);
    if (m) {
      const opts = m[1].split('|').map(s => s.split(':').pop());
      cur = { opts, branches: opts.map(() => 0), idx: null };
      groups.push(cur);
      continue;
    }
    if (cur) {
      const lm = l.match(/^label:(c\d+_o(\d+));$/);
      if (lm) { cur.idx = Number(lm[2]); continue; }
      if (/^label:.*_end;$/.test(l)) { cur = null; continue; }
      if (cur.idx != null) {
        const vm = l.match(/^setVar:ammo=ammo([+-])(\d+);$/);
        if (vm) cur.branches[cur.idx] += (vm[1] === '-' ? -1 : 1) * Number(vm[2]);
      }
    }
  }
  // 漂移块：pressure+9 前一行
  let drift = 0;
  const pi = lines.findIndex(l => l === 'setVar:pressure=pressure+9;');
  if (pi > 0) {
    const vm = lines[pi - 2].match(/^setVar:ammo=ammo-(\d+);$/);
    if (vm) drift = Number(vm[1]);
  }
  return { groups: groups.map(g => g.branches), drift };
}

const parsed = days.map(parseDay);
days.forEach((d, i) => console.log(`day${d}: 漂移 -${parsed[i].drift}, 选项组`, parsed[i].groups.map(g => `[${g.join('/')}]`).join(' ')));

let states = new Map([[60, '']]);
let minRaw = 60, minRawPath = '';

for (let i = 0; i < parsed.length; i++) {
  const { groups, drift } = parsed[i];
  const next = new Map();
  const rec = (gi, acc, names, base, basePath) => {
    if (gi >= groups.length) {
      const raw = base + acc - drift;
      const clamped = Math.max(0, raw);
      if (raw < minRaw) { minRaw = raw; minRawPath = `${basePath} day${days[i]}{${names.join(',')}} raw=${raw}`; }
      if (!next.has(clamped)) next.set(clamped, `${basePath} ${names.join(',')}`);
      return;
    }
    groups[gi].forEach((v, oi) => rec(gi + 1, acc + v, names.concat('o' + oi), base, basePath));
  };
  for (const [ammo, path] of states) rec(0, 0, [], ammo, path);
  states = next;
  const vals = [...states.keys()].sort((a, b) => a - b);
  console.log(`day${days[i]} 结算后可达弹药: ${vals[0]}..${vals[vals.length - 1]} (${vals.length} 种)`);
}

const fv = [...states.keys()].sort((a, b) => a - b);
console.log('\n最终可达弹药最低:', fv[0], '最高:', fv[fv.length - 1]);
console.log('全程未钳制最低原始值:', minRaw);
console.log('路径:', minRawPath);
