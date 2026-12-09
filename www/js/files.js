// Save/share a text file. Works in the installed PWA (download or share sheet)
// and inside the Android APK (Capacitor Filesystem + Share plugins).
export async function saveText(name, text, mime = 'application/json') {
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.() && cap.Plugins?.Filesystem && cap.Plugins?.Share) {
    const { Filesystem, Share } = cap.Plugins;
    const res = await Filesystem.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
    try {
      await Share.share({ title: name, files: [res.uri], dialogTitle: 'Send file' });
    } catch (e) {
      if (/cancel/i.test(e?.message || '')) return 'cancelled';
      throw e;
    }
    return 'shared';
  }
  const file = new File([text], name, { type: mime });
  if (navigator.canShare?.({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
    try {
      await navigator.share({ files: [file], title: name });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

/** Let the user pick one or more files; resolves with their text contents. */
export function pickTextFiles() {
  return new Promise(resolve => {
    const input = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: '.json,application/json,text/plain' });
    input.onchange = async () => resolve(await Promise.all([...input.files].map(f => f.text().then(t => ({ name: f.name, text: t })))));
    input.click();
  });
}

export const safeName = s => String(s).trim().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'evaluator';
