// 圖片待送資料獨立存 IndexedDB；白名單只准密文信封、描述與進度，不接受明文圖片。
export const UPLOAD_DB = 'agent-image-uploads';
export const uploadRef = (r) => r.kid + ':' + r.mid + ':' + r.id;
export function encryptedRecord(r) {
  const keys = ['v', 'kid', 'mid', 'id', 'iv', 'ct', 'sig', 'ct_bytes', 'ct_sha256', 'chunks', 'chunk_bytes', 'descriptor', 'progress'];
  if (!r || Object.keys(r).some((k) => !keys.includes(k)) || r.v !== 1 || !/^[a-f0-9]{8}$/.test(r.kid)
    || !/^m-[a-z0-9]{8}$/.test(r.mid) || !/^i-[a-z0-9]{8}$/.test(r.id)
    || !/^[A-Za-z0-9_-]{16}$/.test(r.iv) || !/^[a-f0-9]{64}$/.test(r.sig)
    || !/^[A-Za-z0-9_-]{23,356944}$/.test(r.ct) || !/^[a-f0-9]{64}$/.test(r.ct_sha256)
    || !Number.isSafeInteger(r.ct_bytes) || r.ct_bytes < 16 || r.ct_bytes > 267708
    || !Number.isSafeInteger(r.chunk_bytes) || r.chunk_bytes < 1 || r.chunk_bytes > 32768
    || r.chunks !== Math.ceil(r.ct_bytes / r.chunk_bytes) || r.chunks > 9) throw new Error('圖片加密資料格式不正確');
  const d = r.descriptor;
  if (!d || Object.keys(d).some((k) => !['id', 'mime', 'w', 'h', 'bytes', 'sha256'].includes(k))
    || d.id !== r.id || !['image/jpeg', 'image/png', 'image/webp'].includes(d.mime)
    || !Number.isSafeInteger(d.w) || d.w < 1 || !Number.isSafeInteger(d.h) || d.h < 1 || d.w > 24000000 / d.h
    || !Number.isSafeInteger(d.bytes) || d.bytes < 1 || d.bytes > 200000 || !/^[a-f0-9]{64}$/.test(d.sha256)) throw new Error('圖片描述格式不正確');
  const p = r.progress;
  if (p && (Object.keys(p).some((k) => !['status', 'expires_at', 'received'].includes(k))
    || !['uploading', 'complete', 'expired'].includes(p.status) || !Number.isSafeInteger(p.expires_at)
    || !Array.isArray(p.received) || p.received.some((n) => !Number.isInteger(n) || n < 0 || n >= r.chunks))) throw new Error('圖片進度格式不正確');
  return structuredClone(r);
}

export function createUploadStore({ indexedDB = globalThis.indexedDB, now = Date.now } = {}) {
  let opening;
  const open = () => {
    if (!indexedDB) return Promise.reject(new Error('手機無法保存加密圖片，請確認儲存空間與瀏覽器設定'));
    if (!opening) opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(UPLOAD_DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('uploads');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { opening = null; reject(new Error('手機無法保存加密圖片')); };
      req.onblocked = () => { opening = null; reject(new Error('請關閉舊的 App 分頁後再試')); };
    });
    return opening;
  };
  const run = async (mode, op) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('uploads', mode);
      const req = op(tx.objectStore('uploads'));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(new Error('手機加密圖片存取失敗，請確認儲存空間'));
    });
  };
  return {
    async put(record) {
      const r = encryptedRecord(record);
      await run('readwrite', (s) => s.put(r, uploadRef(r)));
      return uploadRef(r);
    },
    async get(ref) {
      const r = await run('readonly', (s) => s.get(ref));
      if (!r) return null;
      if (r.progress?.expires_at <= now()) {
        await run('readwrite', (s) => s.delete(ref));
        const error = new Error('圖片已過期，請重新選圖'); error.code = 'upload_expired'; error.blocked = true; throw error;
      }
      return encryptedRecord(r);
    },
    remove: (ref) => run('readwrite', (s) => s.delete(ref)),
    // 啟動／送出前順手清過期密文；不碰推播使用的資料庫。
    async prune() {
      const db = await open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('uploads', 'readwrite');
        const req = tx.objectStore('uploads').openCursor();
        req.onsuccess = () => { const c = req.result; if (!c) return; if (c.value.progress?.expires_at <= now()) c.delete(); c.continue(); };
        tx.oncomplete = resolve; tx.onerror = tx.onabort = () => reject(new Error('手機加密圖片清理失敗'));
      });
    },
  };
}
