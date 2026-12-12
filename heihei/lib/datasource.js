import { parseView } from './hub.js';
import { readWorkStatus } from './workstatus.js';
import { createCloudSource, withFallback, RelayError } from './cloudsource.js';
import { readState } from './pcstate.js';
// 可替換的資料來源（P71，規格 E）。每個來源是 { kind, read(name) → Promise<{text, missing}> }。
// name 是邏輯名稱（例如 work_status），路徑對應寫在 source_config.js，呼叫端不寫死。
// 讀不到（網路、權限）就丟錯，由呼叫端決定當成沒有；檔案不存在回 {text:'', missing:true}。
// 目前只實作 github（走已經有的 client.getSignalFile，唯讀、不加金鑰）；換 Supabase 或自架後端＝在 SOURCES 加一個 kind。
export const SOURCES = {
  cloud: (deps, cfg) => createThrottledCloudSource(cfg.credentials, deps),
  github: (deps, cfg) => ({
    kind: 'github',
    async read(name) {
      const path = cfg.paths && cfg.paths[name];
      if (!path) throw new Error('沒有這個名稱的資料來源：' + name);
      const r = await deps.client.getSignalFile(path);
      return { text: r && typeof r.text === 'string' ? r.text : '', missing: !!(r && r.missing), ...(r && r.sha ? { sha: r.sha } : {}) }; // sha：呼叫端要比對「有沒有變」時用（輪詢）
    },
  }),
};

export function createSource(cfg, deps) {
  if (!cfg || typeof cfg !== 'object') throw new Error('資料來源設定不能是空的');
  const make = Object.prototype.hasOwnProperty.call(SOURCES, cfg.kind) ? SOURCES[cfg.kind] : null;
  if (!make) throw new Error('不認得的資料來源：' + cfg.kind);
  if (cfg.kind === 'github' && !(deps && deps.client && typeof deps.client.getSignalFile === 'function')) throw new Error('github 資料來源需要 client');
  return make(deps || {}, cfg);
}

// hub_config／history 永遠 GitHub。雲端檔名與 App 邏輯名稱的映射只在這裡。
// onFallback 只帶名稱與固定代碼，不把 relay 的錯誤訊息（可能含私密內容）放進診斷。
// 電腦在線，雲端這份卻超過 CLOUD_STALE_MS 沒更新（雲端寫入失敗、免費額度用完）→ 這次改讀 GitHub。
// 電腦每 8 分鐘會重發一次，所以平常不會走到；電腦不在線或狀態不明時照讀雲端（GitHub 也不會比較新）。
export const CLOUD_STALE_MS = 20 * 60 * 1000;
export const CLOUD_READS_PER_MINUTE = 30;
export const CLOUD_NON_CHAT_READS_PER_MINUTE = 20;
export const CLOUD_READ_WINDOW_MS = 60000;

export const CLOUD_REQUESTS_PER_MINUTE = 35;
export const CLOUD_NON_CHAT_REQUESTS_PER_MINUTE = 25; // 圖片先讓出聊天空間。
const localLimit = () => new RelayError('local_rate_limited');
// 能力開啟時記錄請求（含失敗與重試），只拒絕圖片；文字與既有讀取不受新額度影響。
// 不同分頁以 Web Locks＋localStorage 共用時間與分類。鎖／儲存不可用時只停送圖片。
export function createCloudBudget({ now = Date.now, storage, locks, key = 'agent.cloud.requests', jitter = () => Math.floor(Math.random() * 1000) } = {}) {
  let memory = { starts: [], limitedUntil: 0 };
  const atomic = async (op) => {
    const run = () => {
      let value = memory;
      if (storage) {
        try { value = JSON.parse(storage.getItem(key)) || memory; } catch { throw localLimit(); }
      }
      if (!Array.isArray(value.starts) || !Number.isFinite(value.limitedUntil)) throw localLimit();
      value.starts = value.starts.filter((x) => Number.isFinite(x.at) && now() - x.at < CLOUD_READ_WINDOW_MS);
      const result = op(value);
      memory = value;
      if (storage) { try { storage.setItem(key, JSON.stringify(value)); } catch { throw localLimit(); } }
      return result;
    };
    if (storage && !locks?.request) throw localLimit();
    return locks?.request ? locks.request(key, run) : run();
  };
  return {
    async beforeRequest({ method, path, upload = path === '/v1/uploads' || path.startsWith('/v1/uploads/') }) {
      try {
        await atomic((v) => {
          const chat = method === 'GET' && (path === '/v1/file/chat_view' || path === '/v1/replies');
          if (upload && (now() < v.limitedUntil || v.starts.length >= CLOUD_REQUESTS_PER_MINUTE
            || v.starts.filter((x) => !x.chat).length >= CLOUD_NON_CHAT_REQUESTS_PER_MINUTE)) throw localLimit();
          v.starts.push({ at: now(), chat });
        });
      } catch { if (upload) throw localLimit(); } // 被動計次失敗不能擋文字或讀取。
    },
    async onRateLimit(ms = 60000) {
      try { await atomic((v) => { v.limitedUntil = Math.max(v.limitedUntil, now() + Math.max(60000, ms) + jitter()); }); } catch { /* 不改變原有 429 處理。 */ }
    },
  };
}

// 五種讀取共用滑動視窗；chat_view／replies 可用滿總額，其餘共用較低上限，保留聊天空間。
// 同份並行讀取合併，快取只留記憶體。寫入不占此讀取預算。
export function throttleCloudReads(source, { now = Date.now } = {}) {
  const starts = [], nonChatStarts = [], cache = new Map(), pending = new Map();
  let stateFiles = null, stateReading = null;
  let limitedUntil = 0;
  const limited = (key) => {
    if (!cache.has(key)) throw new RelayError('rate_limited', 429);
    return { ...cache.get(key), fromCache: true, rateLimited: true };
  };
  const read = async (method, args) => {
    if (method === 'read' && args[1]?.fromState) {
      // 只等 state 本身；replies 分批補抓仍在背景，不能拖住首屏。
      if (stateReading) await stateReading.catch(() => {});
      const attached = stateFileResult(stateFiles, args[0]);
      if (attached) return attached; // 已包含在 state 的請求裡，不再占讀取預算。
    }
    // replies 保留最近一批：游標不同時也能沿用；呼叫端只會往實際讀過的序號前進。
    const key = method === 'read' ? 'read:' + args[0] : method;
    const flightKey = key + (method === 'replies' ? ':' + (args[0] || 0) : '');
    if (pending.has(flightKey)) return pending.get(flightKey);
    const at = now();
    const chat = method === 'replies' || (method === 'read' && args[0] === 'chat_view');
    while (starts.length && at - starts[0] >= CLOUD_READ_WINDOW_MS) starts.shift();
    while (nonChatStarts.length && at - nonChatStarts[0] >= CLOUD_READ_WINDOW_MS) nonChatStarts.shift();
    if (at < limitedUntil || starts.length >= CLOUD_READS_PER_MINUTE || (!chat && nonChatStarts.length >= CLOUD_NON_CHAT_READS_PER_MINUTE)) return limited(key);
    starts.push(at); // await 之前先占額度，並行讀不同檔案也不超量；失敗一樣計次。
    if (!chat) nonChatStarts.push(at);
    const task = Promise.resolve().then(() => source[method](...args)).then((value) => {
      cache.set(key, value);
      return value;
    }, (error) => {
      if (fallbackReason(error) !== 'rate_limited') throw error;
      if (error?.code !== 'local_rate_limited') limitedUntil = now() + CLOUD_READ_WINDOW_MS;
      return limited(key);
    });
    pending.set(flightKey, task);
    try { return await task; } finally { pending.delete(flightKey); }
  };
  // 12-02（m-eaeoai3r）：只看不讀的額度快照，給聊天輪詢判斷要不要「偷看」雲端 view（不占額度、不改狀態）
  const readBudget = () => {
    const at = now();
    const used = (list) => list.filter((t) => at - t < CLOUD_READ_WINDOW_MS).length;
    return { free: Math.max(0, CLOUD_READS_PER_MINUTE - used(starts)), nonChatFree: Math.max(0, CLOUD_NON_CHAT_READS_PER_MINUTE - used(nonChatStarts)), limited: at < limitedUntil };
  };
  return { ...source, read: (...args) => read('read', args), async state(...args) {
    stateFiles = null; // state 失敗時不能把上一輪快照冒充這輪附帶的檔案。
    const task = read('state', args).then((value) => {
      stateFiles = value;
      for (const name of ['mobile_state', 'work_status', 'chat_view']) {
        const attached = stateFileResult(value, name), key = 'read:' + name, prev = cache.get(key);
        // 偷看仍發實際請求；只有遇到節流時才沿用這份記憶體快取，且不蓋掉較新的單檔讀取。
        if (attached && (!prev || !Number.isFinite(Date.parse(prev.updatedAt)) || Date.parse(attached.updatedAt) >= Date.parse(prev.updatedAt))) cache.set(key, attached);
      }
      return value;
    });
    stateReading = task;
    try { return await task; } finally { if (stateReading === task) stateReading = null; }
  }, replies: (...args) => read('replies', args), readBudget };
}

// /state 已解密並解析的檔案，還原成單檔 read 的介面；壞信封、錯誤格式或缺時間均補讀單檔。
function stateFileResult(snapshot, name) {
  const files = snapshot?.files;
  if (!files || typeof files !== 'object' || Array.isArray(files) || !Object.hasOwn(files, name)) return null;
  const value = files[name], updatedAt = files[name + '_at'];
  if (!value || typeof value !== 'object' || Array.isArray(value) || !Number.isFinite(Date.parse(updatedAt))) return null;
  try {
    const text = JSON.stringify(value);
    const valid = name === 'chat_view' ? parseView(text).ok : name === 'mobile_state' ? readState(text)?.generatedMs != null : name === 'work_status' && !!readWorkStatus(text);
    return valid ? { text, missing: false, updatedAt, fromState: true, laptopOnline: snapshot.laptop_online, fromCache: !!snapshot.fromCache,
      ...(snapshot.rateLimited ? { rateLimited: true } : {}) } : null;
  } catch { return null; }
}

// 12-02（m-eaeoai3r）：聊天分頁輪詢每 1～2 秒會讀一次雲端 chat_view 看有沒有變（偷看）。等回覆時 2 秒一次＝每分鐘約 30 次，
// 單獨就吃滿每分鐘 30 次的讀取額度，真正的重新整理（state／replies／work_status／mobile_state／chat_view）只能拿快取 → 出現「雲端請求太頻繁」。
// 改成：這一分鐘剩下的額度不到保留量就先不偷看雲端（GitHub 的 commit／signal 兩個 ETag 照查，推播也照常觸發重新整理），額度留給重新整理。
export const CLOUD_PEEK_RESERVE = 15;
export function cloudPeekAllowed(src) {
  const b = src && typeof src.readBudget === 'function' ? src.readBudget() : null;
  return !b || (!b.limited && b.free > CLOUD_PEEK_RESERVE);
}
export function createThrottledCloudSource(cfg, deps = {}) {
  let storage = deps.storage;
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = { getItem() { throw new Error('storage'); } }; } }
  const budget = createCloudBudget({ now: deps.now, storage, locks: deps.locks || globalThis.navigator?.locks, key: 'agent.cloud.requests:' + cfg.url + ':' + cfg.kid });
  const source = createCloudSource(cfg, { ...deps,
    beforeRequest: (request) => source.uploadCapability() ? budget.beforeRequest(request) : undefined,
    onRateLimit: (ms) => source.uploadCapability() ? budget.onRateLimit(ms) : undefined,
  });
  return throttleCloudReads(source, deps);
}
// 11-26（o-hscpqs，使用者 m-i5tulz6t）：退回 GitHub 不能默默發生。原因只用固定代碼（不放 relay 錯誤訊息），
// App 畫面上方顯示「目前讀備援」，並寫進手機診斷（signal/phone_diag.json 的 source），電腦查得到為什麼退回。
export const FALLBACK_REASONS = {
  cloud_missing: '雲端還沒有這份資料',
  cloud_bad: '雲端資料格式不對',
  cloud_bad_json: '雲端資料壞掉',
  cloud_stale: '雲端資料超過 20 分鐘沒更新',
  cloud_network: '連不到雲端',
  cloud_auth: '雲端金鑰過期或沒配對好',
  no_cloud: '這支手機還沒配對雲端',
  cloud_off: '電腦端關掉了雲端',
  cloud_unavailable: '雲端讀不到',
  rate_limited: '雲端請求太頻繁，先顯示剛才的內容',
};
// 11-27：沒有雲端來源時，依雲端設定狀態（lib/cloudcfg.js status()）給原因；還沒同步完回 null＝先不報（冷啟動不閃錯的說明）
export function noCloudReason(status) {
  if (status === 'unsynced') return null;
  if (status === 'off') return 'cloud_off';
  if (status === 'none') return 'no_cloud';
  return 'cloud_unavailable';
}
// 11-27 第二批複查必修 4：這個原因算不算「雲端壞了」（設 cloud.unavailable、送 fallback 診斷）。沒配對、電腦端刻意關掉都不算。
export function cloudBroken(reason) {
  return reason !== 'no_cloud' && reason !== 'cloud_off' && reason !== 'rate_limited';
}
// P79 M1-04：不同資料交替退回時，找同名稱的最後一筆去重；原因改變才立即新增，added 也決定是否送診斷。
export const FALLBACK_DEDUP_MS = 10 * 60 * 1000;
export function pushFallback(list, name, reason, now = Date.now(), max = 10) {
  const arr = Array.isArray(list) ? list : [];
  let prev = null;
  for (let i = arr.length - 1; i >= 0; i--) {
    if (arr[i] && arr[i].name === name) { prev = arr[i]; break; }
  }
  if (prev && prev.reason === reason && now - prev.at <= FALLBACK_DEDUP_MS) return { list: arr, added: false };
  return { list: [...arr, { name, reason, at: now }].slice(-max), added: true };
}
const CLOUD_DATA = ['work_status', 'hub_view'];
export function fallbackReason(e) {
  if (e?.status === 429 || e?.code === 'rate_limited' || e?.code === 'local_rate_limited') return 'rate_limited';
  const m = e && typeof e.message === 'string' ? e.message : '';
  if (Object.prototype.hasOwnProperty.call(FALLBACK_REASONS, m)) return m;
  if (e instanceof SyntaxError) return 'cloud_bad_json';
  const code = String((e && e.code) || '');
  if (/auth|key|token|pair|unauthor|forbid/i.test(code) || e?.status === 401 || e?.status === 403) return 'cloud_auth';
  if (e instanceof TypeError || e?.name === 'AbortError' || e?.name === 'TimeoutError' || /network|timeout|abort|offline|fetch/i.test(code)) return 'cloud_network';
  return 'cloud_unavailable';
}
// 這麼久沒再讀的那份不算（例如對話改走別的來源、之後沒再讀 hub_view），避免雲端恢復後提示一直留著
export const VIA_FRESH_MS = 5 * 60 * 1000;
// via：{ 名稱: { src: 'cloud'|'github', reason, at } }。看板或對話（work_status／hub_view）最近 5 分鐘內有一份是讀 GitHub 就回提示文字，否則 ''。
export function fallbackBannerText(via, now = Date.now()) {
  const limited = Object.values(via || {}).filter((v) => v?.reason === 'rate_limited' && Number.isFinite(v.at) && now - v.at <= VIA_FRESH_MS);
  if (limited.length) return limited.some((v) => v.hasCache === false) ? '雲端請求太頻繁，稍後自動重試' : FALLBACK_REASONS.rate_limited;
  const hit = CLOUD_DATA.map((n) => via && via[n]).filter((v) => v && v.src === 'github' && Number.isFinite(v.at) && now - v.at <= VIA_FRESH_MS);
  if (!hit.length) return '';
  const last = hit.reduce((a, b) => ((b.at || 0) > (a.at || 0) ? b : a));
  return '目前讀備援（GitHub）：' + (FALLBACK_REASONS[last.reason] || FALLBACK_REASONS.cloud_unavailable) + '，內容可能比較舊';
}

// 12-01：首頁不顯示節流（rate_limited）的大橫幅，改成不佔版面的小提示；備援（GitHub）等其他橫幅照舊
export function isThrottleBanner(via, now = Date.now()) {
  return Object.values(via || {}).some((v) => v?.reason === 'rate_limited' && Number.isFinite(v.at) && now - v.at <= VIA_FRESH_MS);
}

export function cloudFirstSource(cloud, github, { onFallback, onRead, onStateRead, laptopOnline, now = Date.now, reportNoCloud = false } = {}) {
  const names = { work_status: 'work_status', hub_view: 'chat_view', mobile_state: 'mobile_state' };
  const report = (name, reason) => { try { onFallback?.(name, reason); } catch { /* 診斷不能擋退回 */ } };
  if (!cloud) {
    if (!reportNoCloud) return github;
    // reportNoCloud：true＝一律報 no_cloud（舊行為）；函式＝讀當下原因，回 null 不報（11-27）
    const why = () => (typeof reportNoCloud === 'function' ? reportNoCloud() : 'no_cloud');
    return { kind: github.kind, read: (name) => { const r = names[name] ? why() : null; if (r) report(name, r); return github.read(name); } };
  }
  const lastReason = {};
  const mapped = (options) => ({
    kind: 'cloud',
    async read(name) {
      try {
        const r = await cloud.read(names[name], options);
        if (!r || r.missing || !r.text) throw new Error('cloud_missing');
        // JSON 壞掉也要能退 GitHub。
        const j = JSON.parse(r.text);
        const okShape = name === 'hub_view' ? parseView(r.text).ok : name === 'mobile_state' ? !!readState(r.text) : !!readWorkStatus(r.text);
        if (!j || typeof j !== 'object' || !okShape) throw new Error('cloud_bad');
        if ((r.fromState && !r.rateLimited ? r.laptopOnline : laptopOnline?.()) === true && now() - Date.parse(r.updatedAt) > CLOUD_STALE_MS) throw new Error('cloud_stale');
        onRead?.(name, r.updatedAt, r.rateLimited ? 'rate_limited' : null, !!r.rateLimited);
        if (r.fromState) onStateRead?.(name);
        return r;
      } catch (e) {
        lastReason[name] = fallbackReason(e);
        if (lastReason[name] === 'rate_limited') onRead?.(name, null, 'rate_limited', false);
        throw e;
      }
    },
  });
  const backup = {
    kind: 'github',
    read(name) {
      if (lastReason[name] === 'rate_limited') throw new RelayError('rate_limited', 429);
      report(name, lastReason[name] || 'cloud_unavailable'); return github.read(name);
    },
  };
  return { kind: 'fallback', read: (name, options) => names[name] ? withFallback([mapped(options), backup]).read(name) : github.read(name) };
}

// 工作狀態／手機投影的節流快取，先跟畫面已採用的 generated_at 比較；一般讀取不改選擇規則。
export function retainNewerThrottledText(result, currentText, parse) {
  const text = result?.text || '';
  if (!result?.rateLimited || !result.fromCache || !currentText) return text;
  const current = parse(currentText), candidate = parse(text);
  return current?.generatedMs != null && candidate?.generatedMs != null && current.generatedMs > candidate.generatedMs ? currentText : text;
}

// P74 M5：mobile/state.json 雲端與 GitHub 各讀一份，generated_at 較新的用；雲端讀不到、壞掉、比較舊都用 GitHub。
// cloudRead／githubRead 回 {text}（可丟錯）；兩邊都沒有可用的就回 {text:''}
export async function pickNewerState(cloudRead, githubRead) {
  const get = async (fn) => { try { const r = fn ? await fn() : null; return r && typeof r.text === 'string' ? r.text : ''; } catch { return ''; } };
  const [cText, gText] = await Promise.all([get(cloudRead), get(githubRead)]);
  const c = cText ? readState(cText) : null;
  const g = gText ? readState(gText) : null;
  if (c && (!g || (c.generatedMs != null && (g.generatedMs == null || c.generatedMs > g.generatedMs)))) return { text: cText, from: 'cloud' };
  return { text: g ? gText : '', from: g ? 'github' : 'none' };
}
