// Camera QR scanner: native BarcodeDetector where available, jsQR otherwise.
// Resolves with the scanned (or typed) text, or null if cancelled.
export function scanQR({ title = 'Scan QR code', hint = '', manualLabel = 'Or type the code' } = {}) {
  return new Promise(resolve => {
    const el = document.createElement('div');
    el.className = 'scan';
    el.innerHTML = `
      <video playsinline muted autoplay></video>
      <div class="frame"></div>
      <div class="top"><button class="btn gold" data-x>Close</button></div>
      <div class="foot">
        <p><b style="color:#fff">${title}</b>${hint ? ' · ' + hint : ''}</p>
        <form class="row" data-f>
          <input type="text" placeholder="${manualLabel}" autocapitalize="characters" autocomplete="off">
          <button class="btn gold" style="flex:0 0 auto">Go</button>
        </form>
      </div>`;
    document.body.appendChild(el);
    const video = el.querySelector('video');
    let stream = null, stopped = false, timer = null;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const detector = 'BarcodeDetector' in window ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;

    const done = value => {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach(t => t.stop());
      el.remove();
      if (value && navigator.vibrate) navigator.vibrate(60);
      resolve(value);
    };
    el.querySelector('[data-x]').onclick = () => done(null);
    el.querySelector('[data-f]').onsubmit = e => {
      e.preventDefault();
      const v = el.querySelector('input').value.trim();
      if (v) done(v);
    };

    async function tick() {
      if (stopped) return;
      try {
        if (video.readyState >= 2 && video.videoWidth) {
          if (detector) {
            const codes = await detector.detect(video);
            if (codes[0]?.rawValue) return done(codes[0].rawValue);
          } else if (window.jsQR) {
            const w = 640, h = Math.round(640 * video.videoHeight / video.videoWidth);
            canvas.width = w; canvas.height = h;
            ctx.drawImage(video, 0, 0, w, h);
            const img = ctx.getImageData(0, 0, w, h);
            const code = window.jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
            if (code?.data) return done(code.data);
          }
        }
      } catch { /* keep scanning */ }
      timer = setTimeout(tick, 180);
    }

    const noCam = () => {
      el.querySelector('p').innerHTML = '<b style="color:#fff">Camera unavailable here.</b> Use Import files, or open the app from the laptop or an https link.';
    };
    if (!navigator.mediaDevices?.getUserMedia) { noCam(); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then(s => { stream = s; if (stopped) return s.getTracks().forEach(t => t.stop()); video.srcObject = s; video.play().catch(() => {}); tick(); })
      .catch(noCam);
  });
}

/** Render text as an SVG QR code string (qrcode-generator, vendored). */
export function qrSVG(text, { cell = 4, margin = 2, ecc = 'M' } = {}) {
  const lib = window.qrcode;
  if (lib.stringToBytesFuncs?.['UTF-8']) lib.stringToBytes = lib.stringToBytesFuncs['UTF-8'];
  const qr = lib(0, ecc);
  qr.addData(text, 'Byte');
  qr.make();
  return qr.createSvgTag({ cellSize: cell, margin, scalable: true });
}
