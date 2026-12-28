// 用法：node render.js 输出目录 [品种,品种] [级别,级别] [preview]
// 每个级别生成一条动画 <品种>-<级别>.webp；不指定级别时，再生成 12 个级别的静止图 <品种>.webp。已有的动画会跳过，要重画请先删掉
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [out, ids, lv, pre] = process.argv.slice(2), bg = pre ? '#fafbfd' : undefined, ext = pre ? '.png' : '.webp';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
  p.on('pageerror', e => { console.log(String(e)); process.exit(1) });
  await p.goto('file://' + path.join(__dirname, 'render.html')); p.setDefaultTimeout(0);
  const write = (n, d) => fs.writeFileSync(path.join(out, n + ext), Buffer.from(d.split(',')[1], 'base64'));
  for (const id of ids && ids != 'all' ? ids.split(',') : await p.evaluate(() => Object.keys(BREEDS))) {
    if (!lv || lv == 'still') write(id, await p.evaluate(a => stills(...a), [id, bg]));
    if (lv != 'still') for (const l of lv ? lv.split(',').map(Number) : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      if (!pre && fs.existsSync(path.join(out, `${id}-${l}${ext}`))) continue;
      const t = Date.now(); write(`${id}-${l}`, await p.evaluate(a => strip(...a), [id, l, bg])); console.log(id, l, Date.now() - t, 'ms');
    }
  }
  await b.close();
})();
