// Packs ../www into appHtml.js so the app needs no browser or web server.
// Re-run after any change in www/.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const www = resolve('../www');
const read = f => readFileSync(resolve(www, f), 'utf8');

// Same scanner.js API, but scanQR opens the native iPhone camera.
const nativeScanner = {
  name: 'native-scanner',
  setup(b) {
    b.onResolve({ filter: /^\.\/scanner\.js$/ }, a =>
      a.namespace === 'file' ? { path: 'scanner', namespace: 'native' } : undefined);
    b.onLoad({ filter: /.*/, namespace: 'native' }, () => ({
      contents: `export { qrSVG } from ${JSON.stringify(resolve(www, 'js/scanner.js'))};
                 export const scanQR = () => window.__native('scan');`,
      resolveDir: www,
    }));
  },
};

const out = await build({ entryPoints: [resolve(www, 'js/app.js')], bundle: true, write: false, format: 'iife', plugins: [nativeScanner] });

// Bridge: files.js already supports a "Capacitor" shell, so we imitate that interface.
const bridge = `
const post = m => window.ReactNativeWebView.postMessage(JSON.stringify(m));
const waiting = {}; let n = 0;
window.__native = (type, data) => new Promise(r => { waiting[++n] = r; post({ id: n, type, data }); });
window.__reply = (id, v) => { waiting[id]?.(v); delete waiting[id]; };
const saved = __SAVED__;
if (saved) localStorage.setItem('sinag-pe-v1', saved); else localStorage.removeItem('sinag-pe-v1');
const set = Storage.prototype.setItem;
Storage.prototype.setItem = function (k, v) { set.call(this, k, v); post({ type: 'save', data: String(v) }); };
window.Capacitor = { isNativePlatform: () => true, Plugins: {
  Filesystem: { writeFile: async o => { window.__file = o; return { uri: o.path }; } },
  Share: { share: () => window.__native('share', window.__file) },
} };`;

const script = s => '<script>' + s.replace(/<\/script/gi, '<\\/script') + '</script>';
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
<style>${read('css/app.css')}</style></head><body>
<div id="app"></div><div id="toast" role="status"></div>
${script(bridge)}${script(read('vendor/qrcode.js'))}${script(out.outputFiles[0].text)}</body></html>`;

writeFileSync('appHtml.js', `export default ${JSON.stringify(html)};\n`);
console.log('appHtml.js written');
