// 電腦端狀態投影檔 mobile/state.json（電腦寫、手機只讀；欄位見電腦端 mobile_sync.py）。
//   version、generated_at、pc{last_seen,source}、remote{on,until}、
//   questions[{id,title,status:'已收到'|'已處理',answered:'MM-DD',answer,applying_days?,resolved?:'YYYY-MM-DD',result?}]、
//   tasks[{mid,title,state:'open'|'pending'|'done',result,progress,date}]、
//   journal[{date:'YYYY-MM-DD',status}]、truncated、
//   routines[{name,who,when,next,match,background}]（2026-10-30：定期提醒）、
//   quota_b{h5,h5_reset,d7,d7_reset,read_at}（2026-11-04：副帳號席位額度（可帶 label 顯示名稱），d7 可能沒有）、
//   quota{h5,h5_reset,d7,d7_reset,read_at}（v4.2：電腦讀到的額度，可能沒有）、questions[].still_yours（v4.2：已收到但還有你要做的）、
//   quota_plan{…}（2026-12-09：進行中的額度計畫，見 readQuotaPlan；沒有計畫就沒有這個鍵）
// 404、壞 JSON、格式不對一律回 null（當成沒有這個檔，不報錯）。
import { TWDate as Date } from './tz.js';

export const STATE_FILE = 'mobile/state.json'; // 只讀；不在 lib/github.js 的寫入白名單裡

const ms = (s) => { const t = Date.parse(String(s || '')); return Number.isFinite(t) ? t : null; };
const arr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object' && !Array.isArray(x)) : []);
const str = (v) => (typeof v === 'string' ? v : '');

// v4.2：額度 {h5,d7,h5ResetMs,d7ResetMs,readMs}；缺欄位、不是數字、讀取時間解析不到都當成沒有
function readQuota(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const n = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  const q = { h5: n(v.h5), d7: n(v.d7), h5ResetMs: ms(v.h5_reset), d7ResetMs: ms(v.d7_reset), readMs: ms(v.read_at) };
  return q.readMs != null && (q.h5 != null || q.d7 != null) ? q : null;
}

// 2026-11-04：副帳號席位額度 quota_b{label?,h5,h5_reset,d7?,d7_reset?,read_at}；沒有 h5 或讀取時間就當沒有（回 null）。d7 缺就沒有 weekly
function readQuotaB(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const n = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  const q = { label: str(v.label).slice(0, 12), h5: n(v.h5), h5ResetMs: ms(v.h5_reset), d7: n(v.d7), d7ResetMs: ms(v.d7_reset), readMs: ms(v.read_at) };
  return q.readMs != null && q.h5 != null && q.h5ResetMs != null ? q : null;
}

// 2026-12-09（o-xidahb 提案 4）：額度計畫 quota_plan{id,label,window_end,floor,target,h5,h5_at,checks_done,checks_total,
//   missed:['HH:MM'],next_check,waiter_alive,problems:[],updated_at}；電腦端 quota_plan.quota_plan_summary 產生，沒有計畫就沒有這個鍵。
// 沒有 label 或 updated_at 解析不到就當沒有（回 null，App 不顯示）。時間一律帶 +08:00。
function readQuotaPlan(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const n = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  const sa = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x).map((x) => x.slice(0, 20)) : []);
  const q = {
    label: str(v.label).slice(0, 40), windowEndMs: ms(v.window_end), floor: n(v.floor), target: n(v.target),
    h5: n(v.h5), h5AtMs: ms(v.h5_at), done: n(v.checks_done), total: n(v.checks_total),
    missed: sa(v.missed), nextMs: ms(v.next_check), waiterAlive: v.waiter_alive === true, problems: sa(v.problems), updatedMs: ms(v.updated_at),
  };
  return q.label && q.updatedMs != null ? q : null;
}

// 2026-10-30：routines[{name,who:'you'|'auto',when,next:'YYYY-MM-DD'|'',match:[開頭],background}]；欄位不對的列丟掉
function readRoutines(a) {
  return arr(a).filter((r) => str(r.name) && (r.who === 'you' || r.who === 'auto')).map((r) => ({
    name: r.name, who: r.who, when: str(r.when),
    next: /^\d{4}-\d{2}-\d{2}$/.test(str(r.next)) ? r.next : '',
    match: Array.isArray(r.match) ? r.match.filter((x) => typeof x === 'string' && x) : [],
    background: r.background === true,
  }));
}

export function readState(text) {
  let j;
  try { j = JSON.parse(String(text || '')); } catch (e) { return null; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
  const remote = j.remote && typeof j.remote === 'object' ? j.remote : {};
  const pc = j.pc && typeof j.pc === 'object' ? j.pc : {};
  return {
    version: Number.isInteger(j.version) ? j.version : 0,
    generatedMs: ms(j.generated_at),
    pcMs: ms(pc.last_seen),
    pcSource: str(pc.source),
    remote: { on: remote.on === true, untilMs: ms(remote.until) },
    sos: j.sos && typeof j.sos.mail_to === 'string' ? { mailTo: validMail(j.sos.mail_to) } : null,
    questions: arr(j.questions).filter((q) => /^(?:Q|KB)\d+$/.test(str(q.id))).map((q) => ({ id: q.id, title: str(q.title), status: str(q.status), answered: str(q.answered), answer: str(q.answer), stillYours: q.still_yours === true, applyingDays: Number.isInteger(q.applying_days) && q.applying_days >= 0 ? q.applying_days : null, resolved: /^\d{4}-\d{2}-\d{2}$/.test(str(q.resolved)) ? q.resolved : '', result: str(q.result).slice(0, 120) })), // 11-20：最近 7 天結題的題帶 resolved（YYYY-MM-DD）和 result（Agent 做了什麼，一句白話）；舊檔沒有＝'' // P74 M3：applying_days＝已回答待套用卡了幾天（舊檔沒有＝null）
    applyingStuckDays: Number.isInteger(j.applying_stuck_days) && j.applying_stuck_days > 0 ? j.applying_stuck_days : null, // P74：電腦端設定的「套用卡住」天數；沒有＝null（用 7）
    quota: readQuota(j.quota),
    quotaB: readQuotaB(j.quota_b),
    quotaPlan: readQuotaPlan(j.quota_plan), // 2026-12-09：額度計畫進度（沒有計畫＝null，首頁不顯示）
    quotaLabel: str(j.quota_label).slice(0, 12), // 2026-11-04：公司那份額度的顯示名稱（電腦帶來；空字串＝用中性詞）
    tasks: arr(j.tasks).map((t) => ({ mid: /^m-[A-Za-z0-9]+$/.test(str(t.mid)) ? t.mid : '', title: str(t.title), state: ['open', 'pending', 'done'].includes(t.state) ? t.state : 'open', result: str(t.result), progress: str(t.progress), date: str(t.date) })),
    journal: arr(j.journal).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(str(x.date))).map((x) => ({ date: x.date, status: str(x.status) })),
    truncated: Number.isInteger(j.truncated) ? j.truncated : 0,
    routines: Array.isArray(j.routines) ? readRoutines(j.routines) : null, // 2026-10-30：定期提醒（電腦用看板規則算好的下次日期）；舊檔沒有這欄回 null
  };
}

const validMail = (value) => typeof value === 'string' && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(value) ? value : '';
// 私人狀態檔才有收件人；保留手機本機副本供離線開草稿使用。
export function sosMailTo(state, storage) {
  const key = 'agent.sos.mail_to';
  if (state?.sos) {
    const mail = validMail(state.sos.mailTo);
    try { storage?.setItem(key, mail); } catch { /* 仍可用本次狀態 */ }
    return mail;
  }
  try { return validMail(storage?.getItem(key)); } catch { return ''; }
}

// state.json 的「電腦最後推送」與「遠端開著」要有意義才用：generated_at 比現在晚超過 5 分鐘（時鐘不準）不採信
export function usableState(st, now = Date.now()) {
  if (!st) return null;
  if (st.generatedMs != null && st.generatedMs - now > 5 * 60000) return null;
  return st;
}
