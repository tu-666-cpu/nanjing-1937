// 结局页显示钳制：route.txt 统一投影非负显示值，结局文件改用 d_ 前缀
const fs = require('fs');
const KEYS = ['score', 'evac', 'retreat', 'pressure', 'morale', 'ctrl', 'total', 'intl', 'unit', 'ammo', 'fort', 'boats'];

// 1) route.txt：total 计算后插入投影块
const rp = 'game/scene/ending/route.txt';
let route = fs.readFileSync(rp, 'utf8');
if (!route.includes('; 显示钳制')) {
  const block = ['', '; 显示钳制：结局页只读 d_ 值，判定仍用真值']
    .concat(KEYS.flatMap((k) => [
      `setVar:d_${k}=${k};`,
      `jumpLabel:ed_${k} -when=d_${k}>=0;`,
      `setVar:d_${k}=0;`,
      `label:ed_${k};`,
    ]))
    .join('\n') + '\n';
  route = route.replace('setVar:total=score+evac+retreat-pressure;\n', 'setVar:total=score+evac+retreat-pressure;\n' + block);
  fs.writeFileSync(rp, route, 'utf8');
  console.log('route.txt 已插入投影块');
}

// 2) 结局正文：{x} -> {d_x}
const files = fs.readdirSync('game/scene/ending').filter((f) => f.endsWith('.txt') && f !== 'route.txt');
for (const f of files) {
  const fp = 'game/scene/ending/' + f;
  let s = fs.readFileSync(fp, 'utf8');
  const before = s;
  for (const k of KEYS) {
    s = s.split('{' + k + '}').join('{d_' + k + '}');
  }
  if (s !== before) {
    fs.writeFileSync(fp, s, 'utf8');
    console.log('改写', f);
  }
}
