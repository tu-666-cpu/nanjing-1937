// 削减决策（选项）级弹药消耗，并在每日结算后加硬钳制，防止面板出现负数。
const fs = require('fs');
const path = require('path');

// file -> [{line(1-based), expect, to}]
const EDITS = {
  'day05.txt': [ {line:27, expect:'setVar:ammo=ammo-2;', to:'setVar:ammo=ammo-1;'} ],
  'day06.txt': [ {line:66, expect:'setVar:ammo=ammo-2;', to:'setVar:ammo=ammo-1;'},
                 {line:107,expect:'setVar:ammo=ammo-2;', to:'setVar:ammo=ammo-1;'} ],
  'day07.txt': [ {line:44, expect:'setVar:ammo=ammo-5;', to:'setVar:ammo=ammo-3;'},
                 {line:54, expect:'setVar:ammo=ammo-3;', to:'setVar:ammo=ammo-2;'} ],
  'day09.txt': [ {line:49, expect:'setVar:ammo=ammo-3;', to:'setVar:ammo=ammo-2;'},
                 {line:59, expect:'setVar:ammo=ammo-2;', to:'setVar:ammo=ammo-1;'},
                 {line:100,expect:'setVar:ammo=ammo-6;', to:'setVar:ammo=ammo-4;'} ],
  'day10.txt': [ {line:20, expect:'setVar:ammo=ammo-3;', to:'setVar:ammo=ammo-2;'},
                 {line:31, expect:'setVar:ammo=ammo-2;', to:'setVar:ammo=ammo-1;'},
                 {line:40, expect:'setVar:ammo=ammo-5;', to:'setVar:ammo=ammo-3;'} ],
};

const DRIFT = 'setVar:pressure=pressure+9;';
const GUARD = [
  '; 弹药下限：任何路径都不让面板读到负数',
  'jumpLabel:ammo_guard -when=ammo>=0;',
  'setVar:ammo=0;',
  'label:ammo_guard;',
];

let changed = 0;
for (const f of Object.keys(EDITS)) {
  const p = path.join('game/scene/turn', f);
  let lines = fs.readFileSync(p, 'utf8').split('\n');
  for (const e of EDITS[f]) {
    const i = e.line - 1;
    const cur = lines[i].trim();
    if (cur !== e.expect) {
      throw new Error(`${f}:${e.line} 预期 ${e.expect}，实际 ${cur}`);
    }
    lines[i] = e.to;
    changed++;
  }
  fs.writeFileSync(p, lines.join('\n'));
}

// 钳制：8 个 day 文件，在漂移块之后插入（若尚未插入）
for (const f of ['day05','day06','day07','day08','day09','day10','day11','day12']) {
  const p = `game/scene/turn/${f}.txt`;
  let lines = fs.readFileSync(p, 'utf8').split('\n');
  if (lines.some(l => l.includes('label:ammo_guard;'))) { console.log(f, 'guard 已存在，跳过'); continue; }
  const idx = lines.findIndex(l => l.trim() === DRIFT);
  if (idx < 0) throw new Error(`${f}: 未找到漂移块`);
  lines.splice(idx + 1, 0, ...GUARD);
  fs.writeFileSync(p, lines.join('\n'));
  console.log(f, 'guard 插入于第', idx + 2, '行');
}
console.log('选项弹耗替换', changed, '处');
