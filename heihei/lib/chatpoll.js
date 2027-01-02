// P62：輪詢間隔的決定（純函式，不碰 timer）。設計 docs/P62_第一段設計.md §3.1-5、審查 C5。
// GitHub 主要限制是每小時 5,000 次（同一個帳號，電腦跟手機合計），所以 2 秒輪詢要有條件，剩餘次數少就退到 30 秒。
import { TWDate as Date } from './tz.js';
import { findThread } from './chatstatus.js';
export const SEND_MS = 1000; // 聊天分頁、遠端開著、送出後 60 秒內（P70 N2）
export const FAST_MS = 2000; // 聊天分頁、遠端開著、有未回覆的留言，或剛收到回覆（接兩段式第二段）
export const CHAT_MS = 5000; // 聊天分頁其他時候
export const SLOW_MS = 30000; // rate limit 剩餘次數 < RATE_FLOOR
export const IDLE_MS = 60000; // 其他分頁（照舊 60 秒）
export const BURST_MS = 1500;
export const BURST_WINDOW_MS = 30000;
export const LOADING_HINT_MS = 8000; // 「有新回覆，載入中…」最多掛多久（背後的連查照舊 30 秒）
export const LOADED_SLACK_MS = 2 * 60 * 1000; // 電腦先發佈回覆、再送通知：通知前 2 分鐘內的回覆已經在畫面上，就是通知說的那則
export const RATE_FLOOR = 500;
export const SEND_WINDOW_MS = 60 * 1000; // 送出後 60 秒內一律快查
export const FOLLOW_WINDOW_MS = 3 * 60 * 1000; // 最近一次收到回覆後 3 分鐘內維持 2 秒（電腦端兩段式回覆的第二段）
export const PENDING_WINDOW_MS = 10 * 60 * 1000; // 沒回覆的留言只有 10 分鐘內才讓 2 秒輪詢繼續
export const MAX_BACKOFF_MS = 4000;

// 只有 timer 真正觸發才前進；重畫、切分頁或重新排 timer 不會加快退避。
export function createPollBackoff() {
  let step = 0, seen = '';
  return {
    observe(key) { if (key !== seen) { seen = key; step = 0; } },
    reset() { step = 0; },
    advance() { step = Math.min(step + 1, 2); },
    step: () => step,
  };
}

// 回傳毫秒；null＝不查（App 不在前景）
// tab：目前分頁；visible：是否在前景；lastSendAt：最近一次送出聊天訊息的時間（ms，沒有給 0／null）
// pending：最近一則「已送出、還沒回覆」的留言時間（ms，沒有給 0／null）；remoteOn：遠端是否開著；rateRemaining：最近一次回應的 x-ratelimit-remaining（不知道給 null）
// backoffStep：App 的 timer 次數（0～2）；只在遠端開著、等待回覆時放慢。未提供時保留固定間隔。
export function nextDelay({ tab, visible, burstUntil = 0, lastSendAt = 0, pending = 0, lastReplyAt = 0, remoteOn = false, rateRemaining = null, backoffStep = null, now = Date.now() } = {}) {
  if (!visible) return null;
  if (typeof rateRemaining === 'number' && rateRemaining < RATE_FLOOR) return SLOW_MS;
  const backoff = backoffStep == null ? null : Math.min(SEND_MS * 2 ** Math.max(0, Math.min(2, backoffStep)), MAX_BACKOFF_MS);
  if (burstUntil > now) return BURST_MS;
  if (tab !== 'chat') return IDLE_MS;
  const recentSend = !!lastSendAt && now - lastSendAt < SEND_WINDOW_MS;
  const recentPending = !!pending && now - pending < PENDING_WINDOW_MS;
  const recentReply = !!lastReplyAt && now - lastReplyAt < FOLLOW_WINDOW_MS;
  if (remoteOn === true) {
    if (recentSend) return backoff ?? SEND_MS;
    if (recentPending) return backoff ?? FAST_MS;
    if (recentReply) return FAST_MS;
  }
  return CHAT_MS;
}

// 要不要說「有新回覆，載入中…」（12-29 m-9bj86zoi）。通知沒帶留言編號＝雲端的「電腦處理完了」，沒有新回覆；
// 手機已經有那則回覆＝沒有東西要載。hintUntil：這次提示的期限（ms）；newestReplyAt：手機上最新一則回覆的時間（不知道給 0）
export function replyHintOn({ hasRef = false, hintUntil = 0, pushAt = 0, newestReplyAt = 0, now = Date.now() } = {}) {
  if (!hasRef || hintUntil <= now) return false;
  return !(pushAt && newestReplyAt && newestReplyAt >= pushAt - LOADED_SLACK_MS);
}

// 從 deriveMine 的列（或同形狀的物件）找最近一則「已送出、電腦還沒回覆」的聊天留言時間；沒有回 0
export function latestPendingChatAt(rows) {
  let best = 0;
  for (const r of rows || []) {
    if (!r || r.kind !== 'chat' || !r.item || r.item.state !== 'sent' || r.phase === 'handled') continue;
    best = Math.max(best, r.item.sentAt || r.item.createdAt || 0);
  }
  return best;
}

// 最近一次收到回覆的時間（ms）：10 分鐘內送出的聊天留言，取狀態檔 replied_at 最大值；沒有或解析不了回 0
export function latestReplyAt(rows, status, now = Date.now()) {
  let best = 0;
  const msgs = status && status.msgs ? status.msgs : null;
  if (!msgs) return 0;
  for (const r of rows || []) {
    if (!r || r.kind !== 'chat' || !r.item || r.item.state !== 'sent') continue;
    const sent = r.item.sentAt || r.item.createdAt || 0;
    if (!sent || now - sent >= PENDING_WINDOW_MS) continue;
    const m = msgs[r.item.id];
    const t = m && m.replied_at ? Date.parse(m.replied_at) : NaN;
    if (Number.isFinite(t)) best = Math.max(best, t);
  }
  return best;
}

// 保底：10 分鐘內送出的聊天留言，對應串裡的回覆總數（兩段式回覆新增第二段時數字會變大）
export function replyCount(rows, threads, now = Date.now()) {
  let n = 0;
  for (const r of rows || []) {
    if (!r || r.kind !== 'chat' || !r.item || r.item.state !== 'sent') continue;
    const sent = r.item.sentAt || r.item.createdAt || 0;
    if (!sent || now - sent >= PENDING_WINDOW_MS) continue;
    const th = findThread(r.item, threads);
    if (th && th.replies) n += th.replies.length;
  }
  return n;
}
