// 在引擎 bundle 里定位 intro 渲染逻辑：node tools/_find-intro.mjs
import { readFileSync } from 'node:fs';

const JS = 'D:/金陵1937：最后八天/assets/index-D1gOT527.js';
const s = readFileSync(JS, 'utf8');
console.log('len', s.length);

const hits = [];
let i = -1;
while ((i = s.indexOf('introContainer', i + 1)) !== -1) hits.push(i);
console.log('hits', hits.map((h) => h + ':' + s.slice(h - 60, h + 40).replace(/\n/g, ' ')));

// 找 setDisplay / display:block 针对 intro
for (const key of ['introContainer:KLe', 'KLe']) {
  let j = s.indexOf(key);
  console.log('---', key, j);
  if (j > 0) console.log(s.slice(j - 900, j + 900));
}
