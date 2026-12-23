// Copies the single-file web app and the libraries it loads on demand into one folder, so the iOS app works offline.
//   node scripts/build-web.mjs [folder]      (default: www, for Capacitor)
import { cpSync, mkdirSync, rmSync } from 'node:fs';
const out = process.argv[2] || 'www';
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/lib/pdfjs`, { recursive: true });
cpSync('src/index.html', `${out}/index.html`);
for (const f of ['pdf.min.js', 'pdf.worker.min.js']) {
  cpSync(`node_modules/pdfjs-dist/build/${f}`, `${out}/lib/pdfjs/${f}`);
}
// Word / PowerPoint import and export: the same versions the web version loads from the CDN
for (const f of ['jszip/dist/jszip.min.js', 'docx-preview/dist/docx-preview.min.js', 'html2canvas/dist/html2canvas.min.js',
                 'pptx-preview/dist/pptx-preview.umd.js', 'pptxgenjs/dist/pptxgen.min.js']) {
  cpSync(`node_modules/${f}`, `${out}/lib/${f.split('/').pop()}`);
}
console.log(`${out}/ ready`);
