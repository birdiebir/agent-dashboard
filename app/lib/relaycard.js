// 12-22 m-rln2uhp2：權限確認卡的完整內容（電腦端 .claude\scripts\relay_card.py 產生）。純函式，不碰 DOM。
// 電腦把整張卡的內容放在一條字串 asks[].rd（JSON），手機只畫這條字串解開的東西，按下時簽的也是這條字串的雜湊（lib/relaysign.js dh），
// 所以卡上任何一個字在路上被改過，電腦就會驗不過、當成拒絕。
export const RELAY_V = 2;
export const RD_MAX = 60000; // 字；電腦端 RELAY_RD_TOTAL 是 60000 bytes
export const FULL_SHORT = 240; // 全文這麼短、行數又少：直接整段顯示，不用展開
export const FULL_SHORT_LINES = 6;

const isStr = (x) => typeof x === 'string';
const strs = (v) => (Array.isArray(v) ? v.filter(isStr) : null);

// 字串 → 卡片內容；少任何一個必要欄位就回 null（畫面當成「內容不完整」，不給按允許）
export function readRd(rd) {
  if (!isStr(rd) || !rd || rd.length > RD_MAX) return null;
  let o;
  try { o = JSON.parse(rd); } catch { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o) || o.v !== RELAY_V) return null;
  const paths = strs(o.paths);
  const warn = strs(o.warn);
  if (!isStr(o.win) || !isStr(o.act) || !o.act || !isStr(o.undo) || !isStr(o.full) || !paths || !warn || typeof o.hi !== 'boolean') return null;
  if (!Number.isInteger(o.chars) || o.chars !== [...o.full].length) return null; // 全文被截過：字數對不上
  const s = (k) => (isStr(o[k]) ? o[k] : '');
  return { win: o.win, agent: s('agent'), tool: s('tool'), act: o.act, say: s('say'), cwd: s('cwd'), paths, more: Number.isInteger(o.more) && o.more > 0 ? o.more : 0,
    undo: o.undo, warn, rule: s('rule'), full: o.full, chars: o.chars, masked: Number.isInteger(o.masked) ? o.masked : 0, hi: o.hi };
}

export const isRelayAsk = (a) => !!(a && a.sign);
export const isLongFull = (c) => c.chars > FULL_SHORT || c.full.split('\n').length > FULL_SHORT_LINES;

// 這張卡現在能不能按允許：{ok, need, text}。need：''｜'rd'（沒有完整內容）｜'open'（要先展開全文）｜'confirm'（高風險，還要按第二次）
export function allowGate(a, { opened = false, confirmed = false } = {}) {
  const c = readRd(a && a.rd);
  if (!isRelayAsk(a) || !c) return { ok: false, need: 'rd', text: '內容不完整，所以不能按允許' + (a && a.rdMissing ? '：' + a.rdMissing : '') };
  if (isLongFull(c) && !opened) return { ok: false, need: 'open', text: '內容有 ' + c.chars.toLocaleString('en-US') + ' 字，先看完再按允許' };
  if (c.hi && !confirmed) return { ok: false, need: 'confirm', text: '' };
  return { ok: true, need: '', text: '' };
}

// 展開、第二次確認的記號：綁住「這張卡的這份內容」，內容一變就要重看、重按
export const relayKey = (a) => (a ? a.id + '\n' + a.q + '\n' + ((a.sign && a.sign.n) || '') + '\n' + (a.rd || '') : '');

// 卡上要列的幾行 [{label, text, tone}]
export function relayRows(c) {
  const rows = [
    { label: '哪個視窗', text: c.win + (c.agent ? '（子代理 ' + c.agent + '）' : '') },
    { label: '要做什麼', text: c.act + (c.tool ? '（工具：' + c.tool + '）' : '') },
  ];
  if (c.say) rows.push({ label: 'Claude 的說法', text: c.say });
  rows.push({ label: '會動到', text: c.paths.length ? c.paths.join('\n') + (c.more ? '\n還有 ' + c.more + ' 個，看全文' : '') : '看不出明確的路徑，以全文為準' });
  if (c.cwd) rows.push({ label: '在哪個資料夾', text: c.cwd });
  rows.push({ label: '能不能復原', text: c.undo, tone: c.hi ? 'warn' : '' });
  if (c.rule) rows.push({ label: '碰到的規則', text: c.rule });
  for (const w of c.warn) rows.push({ label: '注意', text: w, tone: 'warn' });
  return rows;
}
