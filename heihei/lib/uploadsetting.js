// 設定頁「傳圖片給電腦（測試中）」開關與三項狀態。純函式，方便測試。
export const UPLOAD_KEY = 'agent.uploads.enabled';

export function readUploadEnabled(ls) {
  try { return ls.getItem(UPLOAD_KEY) === '1'; } catch { return false; }
}

export function writeUploadEnabled(ls, on) {
  try { if (on) ls.setItem(UPLOAD_KEY, '1'); else ls.removeItem(UPLOAD_KEY); return true; } catch { return false; }
}

// snapshot＝雲端 state() 的結果（含 features、uploads、已解開的 files.chat_view）
export function uploadToggleStatus(ls, snapshot) {
  const local = readUploadEnabled(ls);
  const u = snapshot?.uploads;
  const cloud = snapshot?.features?.uploads_v1 === true && u?.enabled === true && u.v === 1;
  const caps = snapshot?.files?.chat_view?.upload_caps;
  const computer = caps?.v === 1 && Number.isSafeInteger(caps.max_bytes) && caps.max_bytes >= 1;
  return { local, cloud: !!cloud, computer: !!computer, all: local && !!cloud && !!computer };
}

export function uploadStatusLines(st) {
  const mark = (b) => (b ? '✅' : '⬜');
  return [
    mark(st.local) + ' 這支手機的開關',
    mark(st.cloud) + ' 雲端支援傳圖',
    mark(st.computer) + ' 電腦能收圖',
    st.all ? '三項都成立，聊天列會出現「選圖」。' : '三項都打勾，聊天列才會出現「選圖」。',
  ];
}
