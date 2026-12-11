// 看 intro 参数解析（-background 等）：node tools/_find-intro3.mjs
import { readFileSync } from 'node:fs';
const s = readFileSync('D:/金陵1937：最后八天/assets/index-D1gOT527.js', 'utf8');
console.log(s.slice(1083900, 1084750));
