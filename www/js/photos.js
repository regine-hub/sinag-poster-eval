// Poster photos are kept only on this phone (IndexedDB), never exported.
const DB = 'sinag-pe-photos';
const STORE = 'photos';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(r?.result);
    t.onerror = () => reject(t.error);
  });
}

export const savePhoto = (code, blob) => tx('readwrite', s => s.put(blob, code));
export const getPhoto = code => tx('readonly', s => s.get(code));
export const deletePhoto = code => tx('readwrite', s => s.delete(code));
export const clearPhotos = () => tx('readwrite', s => s.clear());

/** Downscale a camera image to max 1280px JPEG to keep storage small. */
export async function shrink(file, max = 1280) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(res, 'image/jpeg', 0.72));
  } finally {
    URL.revokeObjectURL(url);
  }
}
