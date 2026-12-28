// 用法：node render.js 输出目录 [品种,品种] [级别,级别] [preview]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [out, ids, lv, pre] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
  p.on('pageerror', e => { console.log(String(e)); process.exit(1) });
  await p.goto('file://' + path.join(__dirname, 'render.html')); p.setDefaultTimeout(0);
  for (const id of ids && ids != 'all' ? ids.split(',') : await p.evaluate(() => Object.keys(BREEDS))) {
    const t = Date.now(), d = await p.evaluate(([id, l, bg]) => sheet(id, l, undefined, bg), [id, lv ? lv.split(',').map(Number) : undefined, pre ? '#fafbfd' : undefined]);
    fs.writeFileSync(path.join(out, id + (pre ? '.png' : '.webp')), Buffer.from(d.split(',')[1], 'base64')); console.log(id, Date.now() - t, 'ms');
  }
  await b.close();
})();
