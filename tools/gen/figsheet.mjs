// 把立绘排到深色底上预览
import sharp from 'sharp';
const dir = process.argv[2];
const names = ['liu', 'tang', 'ye', 'xiao', 'chen', 'zhou'];
const W = 1024, H = 1536;
const tw = 340, th = 510;
const sheet = sharp({ create: { width: tw * 3, height: th * 2, channels: 3, background: '#1a1d22' } });
const comps = [];
for (let i = 0; i < names.length; i++) {
  const buf = await sharp(`${dir}/${names[i]}.png`).resize(tw, th, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  comps.push({ input: buf, left: (i % 3) * tw, top: Math.floor(i / 3) * th });
}
await sheet.composite(comps).jpeg({ quality: 86 }).toFile(`${dir}/sheet.jpg`);
console.log('ok');
