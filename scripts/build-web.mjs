// Copies the single-file web app and its offline libraries into www/ for Capacitor.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
rmSync('www', { recursive: true, force: true });
mkdirSync('www/lib/pdfjs', { recursive: true });
cpSync('src/index.html', 'www/index.html');
for (const f of ['pdf.min.js', 'pdf.worker.min.js']) {
  cpSync(`node_modules/pdfjs-dist/build/${f}`, `www/lib/pdfjs/${f}`);
}
console.log('www/ ready');
