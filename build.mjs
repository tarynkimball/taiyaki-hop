import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
const read = (file) => readFileSync(file, 'utf8');
const data = (file, type) =>
  'data:' + type + ';base64,' + readFileSync('assets/' + file).toString('base64');
const css = read('src/style.css').replace('../assets/Fredoka.ttf', data('Fredoka.ttf', 'font/ttf'));
const wix = process.argv.includes('--wix');
const html = read('index.html')
  .replace('src/local-scores.js', wix ? 'src/wix-scores.js' : 'src/local-scores.js')
  .replace('assets/konbini.mp3', () => data('konbini.mp3', 'audio/mpeg'))
  .replace(/<link rel="stylesheet".*?>/, () => '<style>' + css + '</style>')
  .replace(/<script src="(.*?)"><\/script>/g, (_, file) => '<script>\n' + read(file) + '</script>')
  .replace(/assets\/(\w+.webp)/g, (_, file) => data(file, 'image/webp'));
mkdirSync('dist', { recursive: true });
writeFileSync(wix ? 'dist/taiyaki-wix.html' : 'dist/taiyaki.html', html + '\n<!--\n' + read('assets/OFL.txt') + '-->\n');
copyFileSync('demo.html', 'dist/demo.html');
