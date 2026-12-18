// 手機上傳圖片：200 KB 固定指 200,000 bytes。
export const DEFAULT_MAX_BYTES = 200000;
export const MAX_INPUT_BYTES = 25 * 1024 * 1024;
export const MAX_PIXELS = 24_000_000;
export const MAX_SIDE = 1600;
export const MIN_SIDE = 320;
export const SIDE_FACTOR = 0.8;
export const QUALITIES = Object.freeze([0.82, 0.72, 0.62, 0.52, 0.42]);
export const IMAGE_MIMES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);

const MESSAGES = {
  unsupported_heic: '請先將 HEIC 圖片轉成 JPEG、PNG 或 WebP。',
  unsupported_gif: '目前不支援 GIF，請改用 JPEG、PNG 或 WebP。',
  unsupported_svg: '目前不支援 SVG，請改用 JPEG、PNG 或 WebP。',
  unsupported_avif: '目前不支援 AVIF，請改用 JPEG、PNG 或 WebP。',
  unsupported_type: '請選擇 JPEG、PNG 或 WebP 圖片。',
  invalid_size: '圖片檔案大小不正確。',
  input_too_big: '原始圖片超過檔案大小上限。',
  invalid_dimensions: '圖片寬高不正確。',
  too_many_pixels: '圖片像素數超過上限。',
  invalid_limit: '圖片大小上限不正確。',
  encode_failed: '圖片編碼失敗，請換一張圖片再試。',
  too_big: '圖片縮到最低尺寸仍超過上限，請裁切或換一張圖片。',
  secure_random_unavailable: '無法產生安全的圖片編號。',
};

export class ImageUploadError extends Error {
  constructor(code) {
    super(MESSAGES[code] || code);
    this.name = 'ImageUploadError';
    this.code = code;
  }
}

function positiveInteger(value, code) {
  if (!Number.isSafeInteger(value) || value < 1) throw new ImageUploadError(code);
  return value;
}

export function validateImageType(mime) {
  if (IMAGE_MIMES.includes(mime)) return mime;
  const code = {
    'image/heic': 'unsupported_heic', 'image/heif': 'unsupported_heic',
    'image/heic-sequence': 'unsupported_heic', 'image/heif-sequence': 'unsupported_heic',
    'image/gif': 'unsupported_gif', 'image/svg+xml': 'unsupported_svg',
    'image/avif': 'unsupported_avif',
  }[mime];
  throw new ImageUploadError(typeof code === 'string' ? code : 'unsupported_type');
}

export function validateDimensions(width, height, maxPixels = MAX_PIXELS) {
  positiveInteger(maxPixels, 'invalid_limit');
  positiveInteger(width, 'invalid_dimensions');
  positiveInteger(height, 'invalid_dimensions');
  // 用除法比較，避免不可信的尺寸乘積超過安全整數範圍。
  if (width > maxPixels / height) throw new ImageUploadError('too_many_pixels');
  return { width, height };
}

// 解碼前可只傳 type、size；解碼取得寬高後再傳 width、height 重驗。
// MIME 是手機端初篩，電腦端仍必須驗 magic bytes 與實際 decoder 格式。
export function validateOriginalImage(image, { maxInputBytes = MAX_INPUT_BYTES, maxPixels = MAX_PIXELS } = {}) {
  positiveInteger(maxInputBytes, 'invalid_limit');
  positiveInteger(maxPixels, 'invalid_limit');
  const mime = validateImageType(image?.type);
  positiveInteger(image?.size, 'invalid_size');
  if (image.size > maxInputBytes) throw new ImageUploadError('input_too_big');
  if (image.width !== undefined || image.height !== undefined) {
    validateDimensions(image.width, image.height, maxPixels);
  }
  return { mime, bytes: image.size };
}

function validEncoded(blob, mime) {
  return blob && blob.type === mime && Number.isSafeInteger(blob.size) && blob.size > 0;
}

// 決策只依尺寸、上限與注入的試編碼結果，不讀 DOM／儲存／網路。
// tryEncode({width,height,mime,quality}) → Blob 或 Promise<Blob>；必須從原圖重畫。
export async function compressImage(width, height, maxBytes = DEFAULT_MAX_BYTES, tryEncode) {
  validateDimensions(width, height);
  positiveInteger(maxBytes, 'invalid_limit');
  if (typeof tryEncode !== 'function') throw new ImageUploadError('encode_failed');
  const originalSide = Math.max(width, height);
  let side = Math.min(MAX_SIDE, originalSide);
  let mime = 'image/webp';
  while (true) {
    const scale = side / originalSide;
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    for (const quality of QUALITIES) {
      let blob;
      try { blob = await tryEncode({ width: w, height: h, mime, quality }); } catch { blob = null; }
      if (!validEncoded(blob, mime) && mime === 'image/webp') {
        mime = 'image/jpeg';
        try { blob = await tryEncode({ width: w, height: h, mime, quality }); } catch { blob = null; }
      }
      if (!validEncoded(blob, mime)) throw new ImageUploadError('encode_failed');
      if (blob.size <= maxBytes) return { blob, mime, width: w, height: h, bytes: blob.size, quality };
    }
    if (side <= MIN_SIDE) throw new ImageUploadError('too_big');
    side = Math.max(MIN_SIDE, Math.floor(side * SIDE_FACTOR));
  }
}

// source 是已正確套用 EXIF 方向的原始解碼圖片；由未來的 UI 解碼流程提供。
// 匯入模組不碰 DOM。每次編碼都建新 canvas，不縮放上一輪的壓縮成品。
export function createCanvasEncoder(source, { createCanvas = () => document.createElement('canvas') } = {}) {
  return ({ width, height, mime, quality }) => new Promise((resolve, reject) => {
    try {
      const canvas = createCanvas();
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new ImageUploadError('encode_failed');
      if (mime === 'image/jpeg') {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(source, 0, 0, width, height);
      canvas.toBlob(resolve, mime, quality);
    } catch (error) { reject(error); }
  });
}

// 沿用圖片契約 i- 加 8 個小寫英數；不接受或使用原始檔名。
export function newUploadId(random = globalThis.crypto) {
  if (typeof random?.getRandomValues !== 'function') throw new ImageUploadError('secure_random_unavailable');
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  while (id.length < 8) {
    const bytes = random.getRandomValues(new Uint8Array(8));
    for (const byte of bytes) {
      if (byte < 252 && id.length < 8) id += alphabet[byte % 36];
    }
  }
  return 'i-' + id;
}

// 必須同時看見雲端與電腦宣告；不能借用主機租約 caps。
export function uploadCapability(snapshot, view) {
  const u = snapshot?.uploads, c = view?.upload_caps;
  if (snapshot?.features?.uploads_v1 !== true || u?.v !== 1 || u.enabled !== true || c?.v !== 1) return null;
  if (!Number.isSafeInteger(u.max_bytes) || u.max_bytes < 1 || !Number.isSafeInteger(c.max_bytes) || c.max_bytes < 1) return null;
  return { maxBytes: Math.min(DEFAULT_MAX_BYTES, u.max_bytes, c.max_bytes) };
}

// 回條只含固定狀態；寫回 outbox 並增加 rev，雲端 24 小時後不再附回條也不會倒退。
export function applyUploadReceipts(items, receipts) {
  if (!receipts || typeof receipts !== 'object' || Array.isArray(receipts)) return false;
  let changed = false;
  for (const item of items) {
    if (item.kind !== 'chat_image' || item.state !== 'sent') continue;
    const id = item.payload?.uploads?.[0]?.id;
    if (!/^i-[a-z0-9]{8}$/.test(id || '') || !Object.prototype.hasOwnProperty.call(receipts, id)) continue;
    const receipt = receipts[id];
    if (!['stored', 'expired', 'failed'].includes(receipt) || item.result?.uploadReceipt === receipt) continue;
    item.result = { ...item.result, uploadReceipt: receipt };
    item.rev = (Number.isInteger(item.rev) && item.rev >= 0 ? item.rev : 0) + 1;
    changed = true;
  }
  return changed;
}

export function uploadStatus(item, now = Date.now()) {
  const expiresAt = item?.result?.expiresAt || item?.payload?.uploadExpiresAt;
  const receipt = item?.result?.uploadReceipt;
  if (receipt === 'stored') return '電腦已收下圖片';
  if (receipt === 'expired') return '圖片已過期，請重新選圖';
  if (receipt === 'failed') return '電腦收圖片失敗，請重新選圖';
  if (item?.code === 'upload_expired' || (expiresAt && now >= expiresAt)) return '圖片已過期，請重新選圖';
  if (item?.state === 'failed') return '圖片留言送出失敗';
  if (item?.result?.uploadStatus === 'complete') return '圖片已上傳到雲端（等電腦收件）';
  if (item?.payload?.uploadStatus === 'complete') return '圖片已上傳到雲端，留言待送出';
  return item?.state === 'sending' ? '圖片上傳中…' : '圖片排隊中，已加密存在手機';
}

// data URL 只供目前頁面預覽，不寫入任何持久儲存或快取。
export function imageDataURL(bytes, mime) {
  validateImageType(mime);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return 'data:' + mime + ';base64,' + btoa(bin);
}

export async function selectImage(file, maxBytes, { decode = (f) => createImageBitmap(f, { imageOrientation: 'from-image' }), encoder = createCanvasEncoder } = {}) {
  validateOriginalImage(file);
  let bitmap;
  try { bitmap = await decode(file); } catch { throw new ImageUploadError('encode_failed'); }
  try {
    validateDimensions(bitmap.width, bitmap.height);
    return await compressImage(bitmap.width, bitmap.height, maxBytes, encoder(bitmap));
  } finally { bitmap.close?.(); }
}
