// Bundles src/ into one HTML file that opens straight from disk.
import { build } from 'esbuild'; import { readFileSync, writeFileSync, mkdirSync } from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, charset: 'utf8', format: 'iife', target: 'es2022', write: false, legalComments: 'none', loader: { '.bin': 'binary' } });
const F = 'node_modules/@fontsource-variable/noto-sans-georgian/files/noto-sans-georgian-', font = (n, u) => `@font-face{font-family:"Noto Sans Georgian";font-weight:100 900;font-stretch:62.5% 100%;font-display:swap;src:url(data:font/woff2;base64,${readFileSync(`${F}${n}-standard-normal.woff2`).toString('base64')}) format("woff2");unicode-range:${u}}`;
// in the styles 20u means 20 pixels of a 1920x1080 screen; everything grows and shrinks with the window (see html in index.html)
const units = (s) => s.replace(/<style>[^]*?<\/style>/, (c) => c.replace(/(?<![\w#.-])(-?\d*\.?\d+)u(?![\w-])/g, (_, n) => +(n / 16).toFixed(4) + 'rem'));
const h = units(readFileSync('src/index.html', 'utf8')).replace('/*FONTS*/', () => font('georgian', 'U+0589,U+10A0-10FF,U+1C90-1CBA,U+1CBD-1CBF,U+205A,U+2D00-2D2F') + font('latin', 'U+0000-00FF,U+2013-2014,U+2018-201E,U+2192,U+2212')).replace('/*JS*/', () => r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
mkdirSync('dist', { recursive: true }); writeFileSync('dist/index.html', h); console.log((h.length / 1e6).toFixed(2), 'MB');
