// 專案頁的資料整理（純函式）。總覽表解析沿用 projects.js；這裡加：已結案表、段落摘要、排序、篩選、相關 Q 題。
// 原則：Project.md 沒寫的欄位一律顯示 MISSING，不自己編；格式異常時回傳空陣列／空摘要，不丟錯。
import { parseProjectOverview, projectSection } from './projects.js';
import { findSection } from './parse.js';

export const MISSING = '—（Project.md 沒寫）';
const toLines = (t) => String(t).replace(/\r/g, '').split('\n');

function splitRow(line) {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|') && !t.endsWith('\\|')) t = t.slice(0, -1);
  return t.split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, '|').trim());
}

// 「## 已結案」表：| 結案日 | 專案 | 結果 | 紀錄位置 |
export function parseClosed(text) {
  const lines = toLines(text);
  const s = findSection(lines, '已結案');
  if (!s) return [];
  const res = [];
  for (let i = s.start + 1; i < s.end; i++) {
    if (!lines[i].trim().startsWith('|')) continue;
    const c = splitRow(lines[i]);
    if (c.length < 3 || !/^\d{4}-\d{2}-\d{2}$/.test(c[0])) continue; // 表頭與分隔線略過
    const m = /^(?:[^：\sP][^：\s]{0,7}：)?(P\d+)/.exec(c[1]);
    res.push({
      pid: m ? m[1] : '', name: c[1], group: /^[^：\sP][^：\s]{0,7}：P\d+/.test(c[1]) ? 'work' : 'personal', status: '✅',
      pct: null, progress: '', next: '', waiting: '', closedAt: c[0], result: c[2] || '', closed: true,
    });
  }
  return res;
}

// 總覽表（進行中、暫停、構想）＋已結案。任何一段壞掉就是空陣列，不會整頁壞掉
export function allProjects(text) {
  let active = [];
  let closed = [];
  try { active = parseProjectOverview(text); } catch (e) { active = []; }
  try { closed = parseClosed(text); } catch (e) { closed = []; }
  return [...active.map((p) => ({ ...p, closed: false })), ...closed];
}

// 專案展開狀態的 key：結案表有 15 列沒有 P 編號，所以結案列加上結案日與名稱，才不會共用同一個 key
export const pkey = (pr) => 'proj:' + (pr.pid || '') + (pr.closed ? ':' + (pr.closedAt || '') + ':' + pr.name : '');

// 「等你」欄顯示文字：寫「—」或「無」＝沒有要等的，顯示「無」；整格空白才回 ''（呼叫端顯示「Project.md 沒寫」）
export const waitText = (val) => {
  const v = String(val == null ? '' : val).trim();
  return v && /^([—\-–]+|無|沒有)$/.test(v) ? '無' : v;
};

export const isEmptyCell = (s) => !s || /^[—\-–]+$/.test(String(s).trim()) || /^(無|沒有)$/.test(String(s).trim());
export const isWaiting = (p) => !p.closed && (p.status === '🟡' || !isEmptyCell(p.waiting));
export const hasDeadlineText = (p) => /期限|Due|截止|最晚|\d{1,2}\/\d{1,2}|\d{4}-\d{2}-\d{2}/.test([p.next, p.waiting].join(' '));
export const isActive = (p) => !p.closed && (p.status === '🟢' || p.status === '🟡');

// 排序：等我且有期限 → 等我 → 有期限 → 其他進行中／構想 → 暫停、已結案
export function rankOf(p) {
  if (p.closed || p.status === '⏸') return 4;
  const dl = hasDeadlineText(p);
  const w = isWaiting(p);
  if (w && dl) return 0;
  if (w) return 1;
  if (dl) return 2;
  return 3;
}
export function sortProjects(list) {
  return list.map((p, i) => ({ p, i })).sort((a, b) => rankOf(a.p) - rankOf(b.p) || a.i - b.i).map((x) => x.p);
}

// 專案頁分區：進行中分工作／個人（各自排序），暫停、構想、已結案收在 rest（照原排序）
export function splitProjects(list) {
  const act = sortProjects((list || []).filter(isActive));
  return {
    work: act.filter((p) => p.group === 'work'),
    personal: act.filter((p) => p.group !== 'work' && p.group !== 'routine'),
    routine: act.filter((p) => p.group === 'routine'), // 常態工程：不算進「個人進行中」，數字跟 /board 對得上
    rest: sortProjects((list || []).filter((p) => !isActive(p))),
  };
}

// 11-28：底欄「專案」三個分頁，分法與排序照電腦 /board（agent-board hooks/table.ts）：
// 工作／一般＝還要完成（🟢🟡）、完成度高的在前、沒有百分比的在最後；常態工程＝照 Project.md 順序、暫停的也留在這組；暫停、構想、已結案收在 rest
export function projectTabs(list) {
  const L = list || [];
  const byPct = (a, b) => (b.pct == null ? -1 : b.pct) - (a.pct == null ? -1 : a.pct);
  const act = L.filter(isActive);
  const routine = L.filter((p) => p.group === 'routine' && !p.closed && p.status !== '✅');
  return {
    work: act.filter((p) => p.group === 'work').sort(byPct),
    general: act.filter((p) => p.group !== 'work' && p.group !== 'routine').sort(byPct),
    routine,
    rest: sortProjects(L.filter((p) => !isActive(p) && p.group !== 'routine')),
  };
}
export const PROJECT_TABS = [['work', '工作'], ['general', '一般'], ['routine', '常態']];
export const projectTabOf = (p) => (p.group === 'work' ? 'work' : p.group === 'routine' ? 'routine' : 'general');

export const ROUTINE_GROUPS = ['萃取', '品質檢核', '媒體'];
// 常態分頁依類別分組，組內保留總覽表順序；舊表與未知類別收在最後。
export function routineGroups(list) {
  const groups = [...ROUTINE_GROUPS, '其他'].map((title) => ({ title, items: [] }));
  for (const pr of list) {
    const i = ROUTINE_GROUPS.indexOf(pr.cat);
    groups[i < 0 ? ROUTINE_GROUPS.length : i].items.push(pr);
  }
  return groups.filter((g) => g.items.length);
}

export const STATUS_TEXT = { '🟢': 'Agent 可做', '🟡': '等你', '💡': '構想', '⏸': '暫停', '✅': '已結案' };

// 常態工程卡片的上次執行日期短寫；詳情仍使用 progress 原文。
export function progressShort(progress) {
  const text = String(progress == null ? '' : progress);
  const last = /上次[：:]/.exec(text);
  const date = last && /\b(?:\d{4}-)?(\d{2}-\d{2})\b/.exec(text.slice(last.index + last[0].length));
  return date ? '上次 ' + date[1] : text;
}

// ### PXX 段落摘要：標題行、**欄位**：內容
export function projectHeading(text, pid) {
  if (!/^P\d+$/.test(pid)) return '';
  const re = new RegExp('^###\\s+' + pid + '(?!\\d)(.*)$');
  for (const l of toLines(text)) { const m = re.exec(l); if (m) return m[1].trim(); }
  return '';
}

// 11-28 兩層化：段落最上面的「- **👀 給你看**：」＋三個子項目（現在／要你／期限）＝給使用者看的短版，
// 下面的說明、已完成、下一步、等你是 Agent 接手筆記。沒有這塊（或三行沒寫齊）回 null，畫面照舊。
export const BRIEF_LABELS = [['now', '現在'], ['todo', '要你'], ['due', '期限']];
export function parseBrief(sec) {
  if (!sec) return null;
  const lines = toLines(sec);
  const i = lines.findIndex((l) => /^[-*]\s+\*\*(?:👀\s*)?給你看\*\*\s*[：:]\s*$/u.test(l));
  if (i < 0) return null;
  const out = {};
  for (let j = i + 1; j < lines.length && /^\s+[-*]\s/.test(lines[j]); j++) {
    const m = /^\s+[-*]\s+(現在|要你|期限)\s*[：:]\s*(.*)$/.exec(lines[j]);
    if (!m) continue;
    const key = BRIEF_LABELS.find((b) => b[1] === m[1])[0];
    if (!(key in out)) out[key] = m[2].trim();
  }
  return BRIEF_LABELS.every(([k]) => out[k]) ? out : null;
}
export function projectBrief(text, pid) {
  if (!/^P\d+$/.test(pid || '')) return null;
  try { return parseBrief(projectSection(text, pid)); } catch (e) { return null; }
}
// 「要你」寫「不用／沒有／無」（後面可接括號或逗號補一句，例如「不用（要續跑說一聲）」）＝這個專案不用你做事
export const briefNeedsYou = (b) => !!b && !/^(不用做事|你不用做事|不用|沒有|無|—)(?:[。．]?$|[，,；;（(].*$)/.test(String(b.todo || '').trim());

// 「期限」寫「無」（可接「，12/10 後再跑」這類補充）＝沒有要你趕的期限
export const briefHasDue = (b) => !!b && !/^(無|沒有|—)(?:$|[，,；;（(])/.test(String(b.due || '').trim());

export function projectSummary(text, p) {
  const out = { goal: '', status: '', progress: '', done: '', next: '', waiting: '', updated: '', found: false, brief: null };
  if (p.closed) {
    return { ...out, goal: p.name, status: '✅ 已結案（' + p.closedAt + '）', done: p.result, found: true };
  }
  let sec = null;
  try { sec = projectSection(text, p.pid); } catch (e) { sec = null; }
  const fields = [];
  if (sec) {
    for (const l of toLines(sec)) {
      const m = /^[-*]\s+\*\*(.+?)\*\*\s*[：:]\s*(.*)$/.exec(l);
      if (m) fields.push({ label: m[1], text: m[2] });
    }
  }
  const pick = (re) => (fields.find((f) => re.test(f.label)) || {}).text || '';
  const heading = projectHeading(text, p.pid);
  const hm = /[　\s]((?:🟢|🟡|💡|⏸|✅)[^]*)$/.exec(heading);
  out.found = !!sec;
  out.brief = parseBrief(sec);
  out.goal = pick(/^(說明|目標)/);
  // 標題裡的百分比常是舊的（總覽表才是現行數字），狀態文字去掉百分比；完成度另外用總覽表的 progress
  const hs = hm ? hm[1].replace(/[｜|]\s*\d+(?:\.\d+)?\s*%/g, '').replace(/[｜|]\s*$/, '').trim() : '';
  out.status = hs && hs.replace(/[🟢🟡💡⏸✅｜|\s]/gu, '') ? hs : (STATUS_TEXT[p.status] || hs);
  out.progress = p.progress || '';
  out.done = pick(/^(最近完成|已完成)/);
  out.next = pick(/^下一步/) || p.next || '';
  out.waiting = pick(/^等你/) || (isEmptyCell(p.waiting) ? '' : p.waiting);
  const um = /最後更新\s*[：:]?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}-\d{1,2})/.exec(sec || '');
  out.updated = um ? um[1] : '';
  return out;
}

// 相關 Q 題：專案「等你」欄寫到的題號（含「Q201～Q207」範圍），加上 Questions.md 題目標題／內文提到這個 P 編號的題
export function relatedQids(p, cards) {
  const ids = new Set();
  const w = String(p.waiting || '');
  for (const m of w.matchAll(/Q(\d+)\s*[～~\-–]\s*Q?(\d+)/g)) {
    const a = Number(m[1]); const b = Number(m[2]);
    if (b >= a && b - a <= 30) for (let n = a; n <= b; n++) ids.add('Q' + n);
  }
  for (const m of w.matchAll(/\bQ\d+\b/g)) ids.add(m[0]);
  if (p.pid) {
    const re = new RegExp('\\b' + p.pid + '(?!\\d)');
    for (const c of cards || []) if (re.test([c.title, ...(c.body || [])].join('\n'))) ids.add(c.qid);
  }
  const known = new Map((cards || []).map((c) => [c.qid, c]));
  return [...ids].filter((id) => known.has(id)).map((id) => known.get(id));
}

// 題號 → 相關專案（relatedQids 的反向）。工作專案不列
export function projectsByQid(projects, cards) {
  const map = new Map();
  for (const pr of projects || []) {
    if (pr.closed || pr.group === 'work' || !pr.pid) continue;
    for (const c of relatedQids(pr, cards)) {
      if (!map.has(c.qid)) map.set(c.qid, []);
      map.get(c.qid).push(pr);
    }
  }
  return map;
}
