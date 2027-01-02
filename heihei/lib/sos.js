// 求救的辨識、生命週期與畫面狀態。純函式，不讀 storage、不碰網路或 DOM。
// 第五輪（12-24）：每一則「救命」都是新的一次（session）。畫面只認最新那一則的編號，上一次的結果只留一句附註；
// 取消、安全帶著 sosTarget＝最新那一則的編號，電腦才知道講的是哪一次。
export const SOS_KEY = 'agent.sos';
export const SOS_TTL_MS = 24 * 60 * 60 * 1000;
export const SOS_DEV = 'pwa-sos'; // 電腦端 sos.py CONTROL_DEV：求救畫面送出的取消／安全
const ID = /^m-[A-Za-z0-9]{4,32}$/;
const END = ['cancelled', 'safe', 'failed', 'disabled', 'stale'];
const CLEAR_BAD = ['clear_failed', 'clear_unknown'];
const PREFIX = {
  armed: '🆘 收到。', sent: '🆘 已寄信叫 Bir。', failed: '🆘 沒送出去。',
  unknown: '🆘 不確定有沒有寄出。', cancelled: '🆘 已取消。', safe: '🆘 已解除。',
  stale: '🆘 這是舊的求救。', disabled: '🆘 還沒啟用。',
  clear_failed: '🆘 解除信沒寄出去。', clear_unknown: '🆘 不確定解除信有沒有寄出。',
};
const DRILL = '【演練】沒有真的寄信。';
const STATES = Object.keys(PREFIX).join('|');
const helpId = (s) => s.requests[0].id;
// 更早一次的求救信已寄出、還沒解除（24 小時內）
const priorOpen = (s, now = Date.now()) => s?.prior?.sent === true && !s.prior.cleared && now - s.prior.at < SOS_TTL_MS;
// 最後按的是取消／安全，而且電腦還沒針對那一則回覆
const awaiting = (s) => s.requests.length > 1 && s.answered !== s.requests.at(-1).id;
const pendingClear = (s) => s?.sent === true && awaiting(s) && s.reply?.state !== 'safe' && s.reply?.state !== 'cancelled';
const ended = (s, now) => END.includes(s.reply?.state) && !pendingClear(s) && !(s.reply.state !== 'safe' && priorOpen(s, now));
// 沒送出去的結果：他還沒按關閉，App 就被手機收掉的話，10 分鐘內重開要再看得到
const unread = (s, now) => ['failed', 'disabled', 'stale'].includes(s.reply?.state) && s.closed !== true && now - s.startedAt < 10 * 60000;
const expired = (s, now) => now - (s.sentAt || s.startedAt) >= SOS_TTL_MS;

const LIST = /^(sos|help|救我|救救我|快救命|快救我|救救命|快來救我|幫我叫救命)$/i;
// 跟電腦端 sos.py classify 同一套規則（共用 test/fixtures/sos_cross.json 的案例）
export function sosCommand(text) {
  const raw = String(text ?? '');
  if (/[「」『』"“”>]/u.test(raw) || /引用|轉貼|群組/.test(raw)) return null;
  if (/^\s*↩/.test(raw)) { // 引用著別的訊息打「救命」：先問一句，不能沒有反應
    const at = raw.indexOf('｜');
    const c = at < 0 ? null : sosCommand(raw.slice(at + 1));
    return c && ['sos', 'maybe'].includes(c.kind) ? { kind: 'maybe', content: c.content, count: 0 } : null;
  }
  const s = raw.replace(/[\s\u200b-\u200d\u2060\ufe0f\ufeff🆘！!。.～~，,、？?…⋯；;：:啊呀啦阿]/gu, '');
  if (/^(救命)+$/.test(s)) return { kind: 'sos', content: s, count: s.length / 2 };
  if (s === '取消') return { kind: 'cancel', content: s, count: 0 };
  if (s === '安全') return { kind: 'safe', content: s, count: 0 };
  const loose = raw.replace(/[^\p{L}\p{N}]|[啊呀啦阿喔哦了哪ㄚ欸誒耶]/gu, '');
  if (/^(救命)+$/.test(loose) || LIST.test(loose) || (!loose && raw.includes('🆘'))) return { kind: 'maybe', content: loose || '🆘', count: 0 };
  return null;
}

export function sosReply(reply) {
  // 雲端的文字絕不能作為電腦寄信的證據。正式 view／Live 回覆沒有 source。
  if (!reply || ['cloud', 'worker'].includes(reply.source) || ['雲端', '舊快答'].includes(reply.by)) return null;
  const text = String(reply.text ?? '').trim();
  const m = text.match(new RegExp('\\n〔SOS:(drill-)?(' + STATES + '):(m-[A-Za-z0-9]{4,32})〕$'));
  // 開頭也要是電腦的固定句：Agent 在說明裡引用一段標記，不能被當成真的寄了。
  if (!m || !text.startsWith((m[1] ? DRILL : '') + PREFIX[m[2]])) return null;
  return { state: m[2], drill: !!m[1], id: m[3] };
}

export const sosActive = (s, now = Date.now()) => !!s && !expired(s, now) && !ended(s, now);
// 取消／安全要帶的編號：目前這一次（最新那則「救命」）
export const sosTargetId = (s) => (s?.requests?.length ? helpId(s) : null);
// 已經排隊的項目只看它自己的標記：先前打的一般「安全」不能因為後來喊了救命，就變成在解除這次求救。
export function sosEmergency(item) {
  if (item?.kind !== 'chat') return null;
  const c = sosCommand(item.payload?.content);
  if (!c || c.kind === 'maybe') return null;
  if (c.kind !== 'sos' && item.payload?.hubReply) return null;
  return c.kind === 'sos' || item.payload?.sosControl === true ? c : null;
}
// 建立留言的那一刻（只在這時看有沒有進行中的求救）：是求救的三個詞就回 payload，不是回 null
export function sosCompose(payload, session, now = Date.now()) {
  const c = sosCommand(payload?.content);
  if (!c || c.kind === 'maybe' || (c.kind !== 'sos' && (payload.hubReply || !(payload.sosControl === true || sosActive(session, now))))) return null;
  return sosPayload(c, payload, session);
}
// 求救三個詞的留言內容只有這一種寫法。編號在建立時就定下來；送出時（不給 session）只照抄，不補、不換
export function sosPayload(command, payload = {}, session = null) {
  const target = command.kind === 'sos' ? null : payload.sosTarget || sosTargetId(session);
  return { content: command.content, needs: 'local_login', sosControl: command.kind !== 'sos', ...(target ? { sosTarget: target } : {}), ...(Number.isFinite(payload.sosTs) ? { sosTs: payload.sosTs } : {}), hub: true };
}
// 求救訊息的先後順序：手機時鐘往回調時也只增不減（電腦靠它分辨哪一則比較新）。last＝上一次用過的值
export const SOS_TS_KEY = 'agent.sos.ts';
export const nextSosTs = (last, now = Date.now()) => Math.max(Math.floor(now), (Number(last) > 0 ? Math.floor(Number(last)) : 0) + 1);
export const stripSosMarkers = (text) => String(text ?? '').replace(new RegExp('(?:^|\\n)〔SOS:(?:drill-)?(?:' + STATES + '):m-[A-Za-z0-9]{4,32}〕(?=\\r?$)', 'gm'), '').trimEnd();

export function startSos(previous, item) {
  const command = sosCommand(item?.payload?.content);
  if (!command || command.kind === 'maybe' || !ID.test(item.id) || !Number.isFinite(item.createdAt)) return previous;
  if (previous?.requests.some((r) => r.id === item.id) || previous?.prior?.ids.includes(item.id)) return previous;
  const req = { id: item.id, at: item.createdAt, kind: command.kind, count: command.count };
  if (command.kind !== 'sos') {
    return sosActive(previous, item.createdAt) ? { ...previous, requests: [...previous.requests, req] } : previous;
  }
  let prior = null;
  if (previous && !expired(previous, item.createdAt)) {
    const open = priorOpen(previous, item.createdAt);
    const unsure = previous.reply?.state === 'unknown';
    const sent = unsure || (previous.sent === true && previous.reply?.state !== 'safe');
    prior = { ids: [...(previous.prior?.ids || []), helpId(previous)].slice(-20), sent: sent || open,
      sentId: sent ? helpId(previous) : previous.prior?.sentId || null, clearId: previous.reply?.state === 'safe' && !previous.reply.drill ? helpId(previous) : previous.prior?.clearId || null,
      unsure: open ? previous.prior.unsure && (!sent || unsure) : unsure, cleared: false,
      at: sent ? previous.sentAt || previous.startedAt : open ? previous.prior.at : previous.startedAt };
  }
  return { n: Math.max((previous?.n || 0) + 1, item.createdAt), startedAt: item.createdAt, requests: [req], seen: [], reply: null, answered: null, deliveredAt: null, armedAt: null, sent: false, drill: false, prior };
}

// 持久化只留求救編號、時間與辨識後的狀態，不保存對話或電腦回覆原文。
export function serializeSos(session, now = Date.now()) {
  if (!session || expired(session, now) || (ended(session, now) && !unread(session, now))) return null;
  return JSON.stringify(session);
}

export function restoreSos(text, now = Date.now()) {
  try {
    const s = JSON.parse(text);
    if (!s || !Number.isFinite(s.startedAt) || !Array.isArray(s.requests) || !s.requests.length) return null;
    // 手機時鐘可能被調回：時間在「未來」一天內照樣恢復，不能因此弄丟進行中的求救
    if (s.startedAt - now > SOS_TTL_MS || expired(s, now)) return null;
    if (s.sentAt != null && !Number.isFinite(s.sentAt)) return null;
    if (s.requests.some((r, i) => !r || !ID.test(r.id) || !Number.isFinite(r.at) || !(i ? ['cancel', 'safe'] : ['sos']).includes(r.kind))) return null;
    if (s.reply && !Object.hasOwn(PREFIX, s.reply.state)) return null;
    if (![s.deliveredAt, s.armedAt].every((v) => v === null || Number.isFinite(v))) return null;
    const p = s.prior;
    const prior = p && Array.isArray(p.ids) && p.ids.every((x) => ID.test(x)) && Number.isFinite(p.at)
      ? { ids: p.ids, sentId: p.ids.includes(p.sentId) ? p.sentId : null, clearId: p.ids.includes(p.clearId) ? p.clearId : null, sent: p.sent === true, unsure: p.unsure === true, cleared: p.cleared === true, at: p.at } : null;
    const out = { n: Number.isFinite(s.n) ? s.n : 1, startedAt: s.startedAt, requests: s.requests, seen: Array.isArray(s.seen) ? s.seen.filter((x) => typeof x === 'string') : [],
      reply: s.reply ? { state: s.reply.state, drill: s.reply.drill === true } : null, answered: typeof s.answered === 'string' ? s.answered : null,
      deliveredAt: s.deliveredAt, armedAt: s.armedAt, sentAt: s.sentAt || null, sent: s.sent === true || s.reply?.state === 'sent', drill: s.drill === true, prior };
    return ended(out, now) && !unread(out, now) ? null : out;
  } catch { return null; }
}

// 這個回覆能不能蓋掉目前的狀態（快照可能是舊的、順序也可能亂）
function accept(prev, next) {
  if (!prev) return true;
  if (prev === 'safe') return next === 'safe';
  if (prev === 'cancelled') return next === 'safe' || CLEAR_BAD.includes(next);
  if (CLEAR_BAD.includes(prev)) return next === 'safe' || CLEAR_BAD.includes(next);
  return next !== 'armed' || prev === 'armed';
}

export function reconcileSos(session, { status = null, threads = [], now = Date.now() } = {}) {
  if (!session || expired(session, now)) return null;
  const s = { ...session, seen: [...session.seen], prior: session.prior ? { ...session.prior } : null };
  // 手機時鐘往回調：把記下的時間一起搬到現在，不然倒數會變成幾千秒、逾時警告永遠不出現
  for (const k of ['startedAt', 'deliveredAt', 'armedAt', 'sentAt']) if (s[k] != null && s[k] > now + 1000) s[k] = now;
  const help = { ...s.requests[0], at: Math.min(s.requests[0].at, now) };
  const st = status?.msgs?.[help.id];
  if (s.deliveredAt == null && ['delivered', 'processing', 'replied'].includes(st?.state)) {
    const at = Date.parse(st.delivered_at);
    s.deliveredAt = Number.isFinite(at) ? Math.max(help.at, Math.min(now, at)) : now;
  }
  const mine = new Set(s.requests.map((r) => r.id));
  for (const thread of threads) {
    if (thread.orphan) continue;
    for (const r of thread.replies || []) {
      const reply = sosReply({ ...r, text: [r.text, ...(r.children || [])].join('\n') });
      if (!reply) continue;
      if (reply.id !== help.id) { // 只認最新那一則；更早那次只影響附註
        if (s.prior?.ids.includes(reply.id) && !reply.drill) {
          // 解除只算到那一次為止：更早那次的「已解除」不能把後來又寄出的那次也當成解除了
          const p = s.prior, nth = (id) => p.ids.indexOf(id), i = nth(reply.id);
          if (['sent', 'unknown', ...CLEAR_BAD].includes(reply.state)) {
            if (!p.sent || i > nth(p.sentId)) {
              const at = Date.parse(r.at);
              p.sent = true; p.sentId = reply.id; p.unsure = reply.state === 'unknown'; p.at = Number.isFinite(at) ? Math.min(now, at) : p.at;
              p.cleared = p.clearId != null && nth(p.clearId) >= i;
            } else if (i === nth(p.sentId) && reply.state !== 'unknown') p.unsure = false;
          }
          if (reply.state === 'safe' && i > nth(p.clearId)) p.clearId = reply.id;
          if (p.clearId != null && nth(p.clearId) >= nth(p.sentId)) p.cleared = true;
        }
        continue;
      }
      const key = JSON.stringify([thread.id, r.id, r.time, reply.state, reply.drill]);
      if (s.seen.includes(key)) continue;
      s.seen.push(key);
      s.drill ||= reply.drill;
      if (thread.id !== help.id && mine.has(thread.id)) s.answered = thread.id;
      if (!accept(s.reply?.state, reply.state)) continue;
      if (s.reply?.state !== reply.state) s.closed = false;   // 關閉之後結果又變了，要再看得到
      s.reply = { state: reply.state, drill: reply.drill };
      if (reply.state === 'safe' && !reply.drill && s.prior) s.prior.cleared = true;   // 演練的解除不算
      if (['sent', 'safe', ...CLEAR_BAD].includes(reply.state)) s.sent = !reply.drill;
      if (s.sent && !s.sentAt) {
        const at = Date.parse(r.at);
        s.sentAt = Number.isFinite(at) ? Math.max(s.startedAt, Math.min(now, at)) : now;
      }
      if (s.deliveredAt == null) s.deliveredAt = now;
      if (reply.state === 'armed' && s.armedAt == null) {
        const at = Date.parse(r.at);
        s.armedAt = Number.isFinite(at) ? Math.max(help.at, Math.min(now, at)) : now;
      }
    }
  }
  return s;
}

export function sosView(session, { sendState = 'queued', elapsedSeconds, offline = false, pcOnline = null, now = Date.now() } = {}) {
  if (!session || expired(session, now)) return null;
  const elapsed = elapsedSeconds ?? (now - session.startedAt) / 1000;
  const state = session.reply?.state;
  const drill = session.drill === true;
  const open = !drill && priorOpen(session, now);
  const before = session.prior?.unsure ? '前一次的求救信可能寄了' : '前一次的求救信之前就寄了';
  const result = (phase, text, tone = 'danger', more = {}) => ({ phase, text: open && !['sent', 'safe', ...CLEAR_BAD].includes(phase) ? '這一次：' + text + '（' + before + '，還沒解除）' : text, tone, drill, ...more });
  if (CLEAR_BAD.includes(state)) return result(state, '求救信已寄出，解除信沒寄出去。請直接打電話跟家人說你沒事');
  if (pendingClear(session)) return result('sent', drill ? '演練：沒有真的寄信，也沒有通知任何人' : '已寄信叫 Bir，解除還沒確認', 'warning');
  if (state === 'sent') {
    return result('sent', drill ? '演練：沒有真的寄信，也沒有通知任何人' : '已寄信叫 Bir。Bir 有沒有收到還不知道，不要只等', 'warning');
  }
  if (state === 'cancelled') {
    if (open) return { phase: state, text: '這一次已取消。' + before + '，還沒解除；沒事了請按「安全」', tone: 'warning', drill };
    return result(state, session.localCancelled ? '已取消，沒有送出' : '已取消，沒有通知任何人', 'ended');
  }
  if (state === 'safe') return result(state, '已寄解除信', 'ended');
  if (state === 'failed' || state === 'disabled') return result(state, '沒送出去，沒有人收到通知。請打 110 或 119');
  if (state === 'unknown') return result(state, '不確定有沒有寄出。請打 110 或 119');
  if (state === 'stale') return result(state, '這是舊的求救。還需要幫忙，請再傳一次「救命」；請打 110 或 119');
  if (session.deliveredAt != null && state !== 'armed') {
    if (now - session.deliveredAt >= 15000) return result('unresponsive', '電腦沒有反應。請打 110 或 119');
    return result('delivered', '電腦收到了，等它回覆。請先準備打 110 或 119', 'warning');
  }
  if (state !== 'armed' && (offline || sendState === 'failed' || (session.deliveredAt == null && (elapsed >= 20 || pcOnline === false)))) {
    return result('unreachable', '沒送出去。電腦可能關著。請打 110 或 119');
  }
  if (state === 'armed' && session.armedAt != null) {
    if (now - session.armedAt >= 70000) return result('unknown', '不確定有沒有寄出。請打 110 或 119');
    const seconds = Math.min(10, Math.max(0, Math.ceil(10 - (now - session.armedAt) / 1000)));
    return result('armed', seconds > 0 ? '電腦收到了，' + seconds + ' 秒後叫 Bir' : '電腦收到了，等電腦確認。請打 110 或 119', 'warning', { seconds });
  }
  return result('pending', '還沒送到電腦，目前沒有人知道');
}

// 同一支手機開兩個分頁：手機裡存的比較新就用存的，舊分頁不能蓋回上一次
export const newerSos = (stored, mine) => !!stored && (!mine || stored.n > mine.n);
// 所有未確認結束的求救都先詢問；斷線與 20 秒逾時也不能假設電腦沒有啟動流程。
export const sosCloseNeedsChoice = (session, now = Date.now()) => !!session && !ended(session, now);
// 還在等電腦回話的時候要勤快一點問（App 平常 30 秒才問一次，倒數只有 10 秒）
export const sosNeedsPoll = (session, now = Date.now()) => sosActive(session, now)
  && now - session.requests.at(-1).at < 5 * 60000
  && (awaiting(session) || !['sent', ...END].includes(session.reply?.state));
