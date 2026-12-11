// 态势面板显示层钳制：真实变量不动（结局路由仍用真值），只让面板读到 >=0
const fs = require('fs');
const p = 'game/scene/sys/panel.txt';
const KEYS = ['unit', 'ammo', 'fort', 'morale', 'evac', 'intl', 'retreat', 'pressure', 'ctrl'];

let lines = ['setTextbox:hide;', 'changeBg:map.jpg;'];
lines.push('; 面板显示钳制：真值保留给结局判定，这里只做非负投影');
for (const k of KEYS) {
  lines.push(`setVar:d_${k}=${k};`);
  lines.push(`jumpLabel:pd_${k} -when=d_${k}>=0;`);
  lines.push(`setVar:d_${k}=0;`);
  lines.push(`label:pd_${k};`);
}
lines.push(
  'intro:【{dayLabel} · 态势】|兵员 {d_unit}　弹药 {d_ammo}　工事 {d_fort}|士气 {d_morale}　疏散 {d_evac}　国际 {d_intl}|撤退 {d_retreat}　压力 {d_pressure}　指挥 {d_ctrl} -fontSize=small -delayTime=520 -backgroundColor=rgba(6,8,13,0.58) -fontColor=rgba(242,234,212,1) -hold;'
);
lines.push('setTextbox:on;', 'return;');

fs.writeFileSync(p, lines.join('\n') + '\n', 'utf8');
console.log('written', lines.length, 'lines ->', p);
