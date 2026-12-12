// classic SW 用 importScripts 載入；測試也載入同一份純函式，不含 DOM、網路或儲存。
// 與電腦 push_notify._mask_reply 同步：整段先遮，再切句／截字；金額與日期保留。
function maskPushText(text) {
  const email = /[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
  const separated = /(?<![A-Za-z0-9_-])\d+(?:[ -]\d+)+(?![A-Za-z0-9_-])/g;
  const publicNumber = /(?<![A-Za-z0-9_-])(?:(?:NT\$?|\$|元)\s*\d+(?:,\d{3})*(?:\.\d+)?|\d+(?:,\d{3})*(?:\.\d+)?\s*(?:元|NT|\$)|\d+(?:,\d{3})+(?:\.\d+)?|\d+\.\d+|\d{4}-\d{2}(?:-\d{2})?)(?![A-Za-z0-9_-])/g;
  const maskPart = (s) => s.replace(separated, (tok) => (tok.match(/\d/g) || []).length >= 10 ? '…' : tok)
    .replace(/[A-Za-z0-9_-]{7,}/g, (tok) => (!/\d/.test(tok) && tok.length <= 16) || /^\d{4}-\d{2}(?:-\d{2})?$/.test(tok) ? tok : '…');
  const s = typeof text === 'string' ? text.replace(email, '…') : '';
  let out = '', end = 0;
  for (const m of s.matchAll(publicNumber)) {
    out += maskPart(s.slice(end, m.index)) + m[0];
    end = m.index + m[0].length;
  }
  return out + maskPart(s.slice(end));
}
