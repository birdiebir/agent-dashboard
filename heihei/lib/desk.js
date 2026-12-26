// 12-03 o-j2xs36：使用者「我到電腦時，手機 PWA 就要淨空（除非我遠端繼續開著）」。
// 電腦自動判斷人在電腦前；只暫藏手機畫面，不是開關，也不結案。ops 保留舊操作收件確認。
import { TWDate as Date } from './tz.js';
const X_RE = /^[xm]-[a-z0-9]{8}$/;
const ms = (v) => typeof v === 'string' && Number.isFinite(Date.parse(v)) ? Date.parse(v) : null;
const count = (v) => Number.isInteger(v) && v >= 0 ? v : 0;

export function readDesk(j) {
  if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
  return {
    on: j.on === true, auto: j.auto === true, untilMs: ms(j.until), sinceMs: ms(j.since), more: count(j.more),
    ops: Array.isArray(j.ops) ? j.ops.filter((x) => typeof x === 'string' && X_RE.test(x)).slice(-20) : [],
  };
}

export function deskClearOn(desk, remoteOn, now = Date.now()) {
  return !!desk && desk.auto === true && desk.on === true && Number.isFinite(desk.untilMs) && desk.untilMs > now && !remoteOn;
}

export function deskClear(board, more = 0) {
  let moved = count(more);
  const columns = board.columns.map((col) => {
    const n = col.cards.filter((c) => !String(c.key).startsWith('run:')).length + // 12-24：同一張交辦在「在跑」多放的那張不重複算
       col.old.length + (col.stale || []).length + (col.unstaffed || []).length;
    moved += n;
    return { ...col, cards: [], old: [], stale: [], unstaffed: [], desk: n };
  });
  return { ...board, columns, chatAsks: [], initialColumn: 'doing', desk: { moved } };
}

export function deskClearLine(moved, untilMs) {
  const d = new Date(untilMs);
  const clock = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  return '💻 你在電腦前，手機先淨空' + (moved > 0 ? '（' + moved + ' 件在電腦上看，不是結案）' : '') + '。' + clock + ' 前沒動靜、或開遠端，就自動恢復。';
}
