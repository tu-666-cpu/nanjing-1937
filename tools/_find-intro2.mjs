// 找 QLe 挂载条件与 intro 执行体：node tools/_find-intro2.mjs
import { readFileSync } from 'node:fs';

const JS = 'D:/金陵1937：最后八天/assets/index-D1gOT527.js';
const s = readFileSync(JS, 'utf8');

let i = -1;
const occ = [];
while ((i = s.indexOf('QLe', i + 1)) !== -1) occ.push(i);
console.log('QLe occ', occ);
for (const p of occ) {
  if (p > 1419000 && p < 1419600) continue; // 定义处
  console.log('=== @' + p + ' ===');
  console.log(s.slice(p - 400, p + 260));
}

console.log('\n\n##### intro 执行体 @1084900 #####');
console.log(s.slice(1084650, 1086600));
