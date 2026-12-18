const PHOTO_DB_NAME = 'wardrowbe-photos-v1';
const PHOTO_STORE_NAME = 'photos';

const memoryFallback = new Map<string, string>();

function openPhotoDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(PHOTO_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(PHOTO_STORE_NAME)) {
          db.createObjectStore(PHOTO_STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveGarmentPhoto(photoId: string, dataUrl: string): Promise<void> {
  memoryFallback.set(photoId, dataUrl);
  const db = await openPhotoDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(PHOTO_STORE_NAME, 'readwrite');
      tx.objectStore(PHOTO_STORE_NAME).put(dataUrl, photoId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadGarmentPhoto(photoId: string): Promise<string | null> {
  const cached = memoryFallback.get(photoId);
  if (cached) return cached;
  const db = await openPhotoDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PHOTO_STORE_NAME, 'readonly');
      const req = tx.objectStore(PHOTO_STORE_NAME).get(photoId);
      req.onsuccess = () => {
        const result = typeof req.result === 'string' ? req.result : null;
        if (result) memoryFallback.set(photoId, result);
        resolve(result);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteGarmentPhoto(photoId: string): Promise<void> {
  memoryFallback.delete(photoId);
  const db = await openPhotoDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(PHOTO_STORE_NAME, 'readwrite');
      tx.objectStore(PHOTO_STORE_NAME).delete(photoId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadAllGarmentPhotos(photoIds: readonly string[]): Promise<Record<string, string>> {
  const entries = await Promise.all(
    photoIds.map(async (id) => [id, await loadGarmentPhoto(id)] as const),
  );
  const out: Record<string, string> = {};
  for (const [id, dataUrl] of entries) {
    if (dataUrl) out[id] = dataUrl;
  }
  return out;
}

/**
 * Reads a local image File via FileReader and resizes it down to <= 640px locally
 * so IndexedDB storage remains compact with zero external network calls.
 */
export function readAndCompressLocalPhoto(file: File, maxDimension = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('Empty image data.'));
        return;
      }
      if (typeof Image === 'undefined' || typeof document === 'undefined') {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.84);
          resolve(compressed || rawUrl);
        } catch {
          resolve(rawUrl);
        }
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}
