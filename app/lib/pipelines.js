// 2026-12-12 o-84dr28（決定卡 a-mqnnt8 選「併進健康分數卡」；m-ya1pqk6f 要看原始量、萃取量、比例）
// 來源：health.json 的 pipelines（電腦端 routine_ops.write_pipeline_health，每天 routine 收尾寫）：
//   { checked_at: 'YYYY-MM-DDTHH:MM+08:00', ok: bool, items: [{ name, state: 'ok'|'unanalyzed'|'overdue'|'unmeasured', days,
//     covered, through, due, marked（YYYY-MM-DD 或 ''）, total, done, bytes, done_bytes（算不出是 null）, reason（算不出的白話原因） }] }
// 規則（提案 docs\專案紀錄\手機看板_資料萃取管線_提案_20261212.md 樣稿 A）：
//  · 全綠：一行綠燈「資料萃取　N 條都正常」，預設收合，點開看每條。
//  · 有狀況：那一行變紅、預設展開。
//  · 讀不到、電腦讀不到總表、超過 3 天沒更新 → 灰色「量不到」，不顯示假綠燈。
// 只顯示名稱、燈號、日期、數字；電腦端本來就不送路徑、出處、代號。
import { TWDate as Date } from './tz.js';

export const PIPE_STALE_DAYS = 3;
const STATES = ['ok', 'unanalyzed', 'overdue', 'unmeasured'];
const pad = (n) => String(n).padStart(2, '0');
const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const md = (s) => (isDay(s) ? s.slice(5) : '—');
const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const dayKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

export function fmtBytes(b) {
  if (num(b) == null) return '';
  if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + ' KB';
  if (b < 1024 * 1024 * 1024) return Math.round(b / (1024 * 1024)) + ' MB';
  return (b / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
}

function readItem(x) {
  if (!x || typeof x !== 'object' || typeof x.name !== 'string' || !x.name.trim()) return null;
  const total = num(x.total);
  const done = total == null ? null : Math.min(num(x.done) ?? 0, total);
  return {
    name: x.name.trim().slice(0, 24), state: STATES.includes(x.state) ? x.state : 'unmeasured', days: num(x.days),
    covered: isDay(x.covered) ? x.covered : '', through: isDay(x.through) ? x.through : '', due: isDay(x.due) ? x.due : '',
    marked: isDay(x.marked) ? x.marked : '', total, done, bytes: num(x.bytes), doneBytes: num(x.done_bytes),
    reason: typeof x.reason === 'string' ? x.reason.slice(0, 60) : '',
  };
}

// 每條的顯示內容：燈號 tone、狀態句、量（有總量才有 pct）、日期句
export function pipelineItemView(it) {
  const tone = { ok: 'ok', unanalyzed: 'bad', overdue: 'warn', unmeasured: 'gray' }[it.state];
  const status = it.state === 'unanalyzed' ? '新資料到了還沒分析' + (it.days != null ? '・已等 ' + it.days + ' 天' : '')
    : it.state === 'overdue' ? '該到沒到' + (it.due ? '・排 ' + md(it.due) : '') + (it.days != null ? '，已過 ' + it.days + ' 天' : '')
      : it.state === 'unmeasured' ? '量不到' : '正常';
  let amount, pct = null;
  if (it.total != null && it.total > 0) {
    pct = Math.round((it.done / it.total) * 100);
    const sz = (b) => (b != null ? '（' + fmtBytes(b) + '）' : '');
    amount = '原始 ' + it.total + ' 批' + sz(it.bytes) + '・已萃取 ' + it.done + ' 批' + sz(it.doneBytes) + '・' + pct + '%';
  } else {
    amount = '無法計算：' + (it.reason || '電腦沒有給原因');
  }
  const dates = '原始資料最新 ' + md(it.covered) + '・萃取到 ' + md(it.through) + (it.marked ? '（' + md(it.marked) + ' 更新）' : '');
  return { tone, status, amount, pct, dates };
}

// health.json 文字 → 健康卡那一行要畫的東西
export function pipelineView(healthText, now = new Date()) {
  const gray = (sub) => ({ tone: 'gray', title: '新資料檢查　量不到', sub, items: [], problems: 0, stale: true });
  let j;
  try { j = JSON.parse(healthText); } catch (e) { return gray('電腦還沒發佈檢查結果'); }
  const p = j && typeof j === 'object' ? j.pipelines : null;
  if (!p || typeof p !== 'object') return gray('電腦還沒發佈檢查結果');
  const at = Date.parse(p.checked_at || '');
  if (!Number.isFinite(at)) return gray('電腦還沒發佈檢查結果');
  const d = new Date(at);
  const today = dayKey(now);
  const ageDays = Math.round((Date.parse(today + 'T00:00:00+08:00') - Date.parse(dayKey(d) + 'T00:00:00+08:00')) / 86400000);
  const when = (dayKey(d) === today ? '今天 ' : md(dayKey(d)) + ' ') + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' 檢查';
  if (p.ok !== true) return gray('電腦讀不到資料萃取總表・' + when);
  const items = (Array.isArray(p.items) ? p.items : []).map(readItem).filter(Boolean);
  if (!items.length) return gray('總表沒有任何一條・' + when);
  if (ageDays > PIPE_STALE_DAYS) return { ...gray('上次 ' + when + '，超過 ' + PIPE_STALE_DAYS + ' 天沒更新'), items };
  const problems = items.filter((x) => x.state !== 'ok').length;
  return problems
    ? { tone: 'bad', title: '新資料檢查　' + problems + ' 條要處理', sub: when, items, problems, stale: false }
    : { tone: 'ok', title: '新資料檢查　' + items.length + ' 條都正常', sub: '已經匯出的都看過了・' + when, items, problems: 0, stale: false };
}

// 12-24 o-2wnrwz（使用者 a-210yr6「改」、m-hovk2trj）：「還能分析的庫存」。上面那一行只看「新檔案到了沒」，全綠時會誤以為沒東西可做；
// 這一段看「還剩多少沒分析、要多少額度、卡在哪、現在能不能跑」。來源 health.json 的 pipelines.stock（電腦端 routine_ops.stock_items，照庫存表順序）
const STOCK_ON = '在跑', STOCK_READY = '可跑';
const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
export function stockView(healthText, now = new Date()) {
  let p;
  try { p = JSON.parse(healthText).pipelines; } catch (e) { return null; }
  if (!p || typeof p !== 'object' || p.stock === undefined) return null; // 舊電腦端沒送：不畫，不要多一行「量不到」
  const items = (Array.isArray(p.stock) ? p.stock : []).map((x) => (x && typeof x === 'object' && str(x.name, 24)
    ? { name: str(x.name, 24), state: str(x.state, 8), left: str(x.left, 40), cost: str(x.cost, 40), blocker: str(x.blocker, 50), counted: isDay(x.counted) ? x.counted : '' } : null)).filter(Boolean);
  if (!items.length) return { tone: 'gray', title: '還能分析的庫存　量不到', sub: '電腦讀不到庫存表', items: [], ready: 0 };
  const on = items.filter((x) => x.state === STOCK_ON), ready = items.filter((x) => x.state === STOCK_READY).length;
  const you = items.filter((x) => x.state.startsWith('等你')).length;
  const at = Date.parse(p.checked_at || ''), d = new Date(at);
  const when = Number.isFinite(at) ? (dayKey(d) === dayKey(now) ? '今天 ' : md(dayKey(d)) + ' ') + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' 更新' : '';
  return { tone: on.length || ready ? 'ok' : you ? 'warn' : 'gray', items, ready,
    title: '還能分析的庫存　' + (on.length ? '正在跑 ' + on.length + ' 項' : ready ? '現在能跑 ' + ready + ' 項' : '現在沒有能直接跑的'),
    sub: [on.length ? on.map((x) => x.name).join('、') : '', you ? '等你 ' + you + ' 項' : '', when].filter(Boolean).join('・') };
}

export function stockItemView(it) {
  const tone = it.state === STOCK_ON || it.state === STOCK_READY ? 'ok' : it.state.startsWith('等你') ? 'warn' : 'gray';
  return { tone, status: (it.state || '狀態沒寫') + (it.blocker ? '：' + it.blocker : ''), left: it.left ? '剩 ' + it.left : '剩多少沒寫',
    cost: it.cost ? '全部跑完要 ' + it.cost : '要多少額度還沒量過', counted: it.counted ? md(it.counted) + ' 盤點' : '' };
}

// 有狀況預設展開；使用者點過就照他點的（userOpen：true／false／null＝沒點過）
export function pipelineOpen(view, userOpen) {
  if (userOpen === true || userOpen === false) return userOpen;
  return view.tone === 'bad';
}
