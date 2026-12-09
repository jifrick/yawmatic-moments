const DB_NAME = 'yawmatic-moments';
const STORE = 'assets';
let dbPromise;

function database() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('Local image storage is unavailable.'));
  if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

async function transact(mode, action) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = action(tx.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    tx.onerror = () => reject(tx.error);
  });
}

export const getAsset = key => transact('readonly', store => store.get(key));
export const setAsset = (key, value) => transact('readwrite', store => store.put(value, key));
export const deleteAsset = key => transact('readwrite', store => store.delete(key));

export function readImage(file, maxSide = 2000, preserveAlpha = false) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return Promise.reject(new Error('Choose a PNG, JPG, or WebP image.'));
  if (file.size > 12 * 1024 * 1024) return Promise.reject(new Error('Choose an image under 12 MB.'));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('The image could not be read.'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('The image could not be opened.'));
      image.onload = () => {
        const ratio = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL(preserveAlpha ? 'image/png' : 'image/jpeg', .88));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function loadImage(dataUrl) {
  if (!dataUrl) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('An image in this draft could not be opened.'));
    image.src = dataUrl;
  });
}
