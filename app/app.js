import { TWDate as Date, nowMs, clockSkewMs } from './lib/tz.js';
import { createClient, GitHubError, normalizeRepo, normalizePrefix, SIGNAL_STATUS_FILE } from './lib/github.js';
import { readChatStatus, msgPhase, listenerStalled, intakeAlertText } from './lib/chatstatus.js';
import { separatorPlan } from './lib/datesep.js';
import { pairThreads, threadAtMs, chatTimeline, bubbleStatus, typingState, isLongReply, replyLines, shownLines, asksUser, replyKey, remoteOnFrom, remoteText, remoteBadge, youMetaText, agentMetaText, clockOf, countReplies, replyStableKey, replyLegacyKey, replySeen as replyWasSeen, seenEnough, seenThresholds } from './lib/chatview.js';
import { presence, PRESENCE_TEXT, MESSAGE_TEXT, messageStatus, workerOnlineText, hostCaps, hostMode, presenceLine, capabilityRows } from './lib/presence.js';
import { buildCtx } from './lib/ctx.js';
import { savePushKeys, clearPushKeys, clearWorkerPushKeys } from './lib/pushkeys.js';
import { hintPlace } from './lib/chatview.js'; // 11-12 m-xak70t02
import { nextDelay, latestPendingChatAt, latestReplyAt, BURST_WINDOW_MS, LOADING_HINT_MS, replyHintOn, createPollBackoff } from './lib/chatpoll.js';
import { errMsg } from './lib/errmsg.js';
import { CONSENSUS_PATH, CONSENSUS_TITLE, consensusParts, sectionKind } from './lib/consensus.js';
import { parseLive } from './lib/parse.js';
import { parseThreads, splitRecentThreads, systemLine, replyLabels, threadDates } from './lib/chat.js';
import { quoteTarget, withQuote, quoteView, messageText, copyText, ownThread } from './lib/quote.js';
import { buildActivity } from './lib/activity.js';
import {
  MISSING, pkey, waitText, allProjects, sortProjects, splitProjects, projectTabs, PROJECT_TABS, projectTabOf, STATUS_TEXT, isWaiting, isEmptyCell, hasDeadlineText, rankOf, isActive, projectSummary, relatedQids, projectsByQid,
  BRIEF_LABELS, briefNeedsYou, briefHasDue, progressShort, routineGroups,
} from './lib/projectview.js';
import { renderMarkdown, inline } from './lib/md.js';
import { DOC_INDEX_PATH, DOC_INDEX_TTL_MS, parseDocIndex, docFromHash, docFromHref, docHash, splitDocText, PC_LABEL } from './lib/doclinks.js';
import { FILES } from './lib/actions.js';
import { newId, createItem, loadOutbox, syncOutbox, dropOutbox, retryAll, processOutbox, retry as retryOb, removeItem as removeOb, editPayload, outboxCounts } from './lib/outbox.js';
import { executeItem } from './lib/outbox_exec.js';
import { selectImage, newUploadId, imageDataURL, uploadStatus, applyUploadReceipts } from './lib/imageupload.js';
import { createUploadStore } from './lib/uploadstore.js';
import { readUploadEnabled, writeUploadEnabled, uploadToggleStatus, uploadStatusLines } from './lib/uploadsetting.js';
import { buildMineCtx, deriveMine, filterMine, filterCounts, groupByDate, notReceivedCount, queuedCount, purgeIds, failedCount, FILTERS, settleAbsentAnswers, reviveStuckJournals, obPlainText } from './lib/mine.js';
import { readState, usableState, STATE_FILE, sosMailTo } from './lib/pcstate.js';
import { getDraft, setDraft, clearDraft, clearAllDrafts, useStorage, hasDraft, setEdit, appendDraft } from './lib/drafts.js';
import {
  buildCards, applyStillYours, applyingText, answerPayload, bodyForDisplay, reconcileIfLoaded, cardState, openCards, composeAnswer, summarize, writeItems, groupLabel, hasDeadline, deadlineDate, QUICK,
  parseDoingLine, answerFacts, dueOf, hasDue, doingPayload, answerSummary, answerKeys, recommendedKeys, suggestReason,
} from './lib/questions.js';
import { attention, attentionSegments, urgentLine, dueInfo, mmdd, todayYmd, shortTitle } from './lib/attention.js';
import { journalStatus, mdLabel, WEEKDAYS, JOURNAL_QUESTIONS, readJournal, journalDays, pointStatus } from './lib/journal.js';
import {
  parseTasks, groupTasks, tlabel, tasksOfProject, tasksOfQuestion, parseRemindSettings, ctxPrefix, withCtx, parseCtx, escalateLine, wantsPromote, promoteDefaults, promoteLine, STATE_ICON,
} from './lib/tasks.js';
import { PROMOTE_CLEAR_STATES } from './lib/local.js';
import { KEYS, memStorage, loadSent, saveSent, loadTnum, saveTnum, loadAccepted, addAccepted, loadRecentP, pushRecentP, clearLocalState, projectOptions, loadPromoteReq, addPromoteReq, removePromoteReq, promoteStale } from './lib/local.js';
import { formatUpdated, isStale, STALE_MINUTES, agentStatus, runningNow, remoteActive, syncStatus, latestPcPush, dayTime, readHealth, tabFromParam, chatReplyHint } from './lib/status.js';
import { projectSection } from './lib/projects.js';
import { pipelineView, pipelineItemView, pipelineOpen, stockView, stockItemView } from './lib/pipelines.js';
import { quotaBest, sevOf, SEV_TEXT, DISPLAY_NAME, shortNote, hostUsageView, quotaSheet, QUOTA_GROUPS, quotaPlanLine } from './lib/quota.js';
import { AGENT_NAME, AGENT_ICON, AGENT_ICON_IMG } from './lib/brand.js';
import { SOS_MAIL_SUBJECT, SOS_MAIL_BODY } from './lib/brand.js';
import { SOS_KEY, sosCommand, sosActive, sosEmergency, sosPayload, sosCompose, newerSos, SOS_TS_KEY, nextSosTs, sosNeedsPoll, stripSosMarkers, startSos, serializeSos, restoreSos, reconcileSos, sosView, sosCloseNeedsChoice } from './lib/sos.js';
import { qtabOf, splitGroups, categoryOf, recentResolved } from './lib/qlist.js';
import { routineView, routinePrefixes, oneTimeReminders, dueText, routinesStaleNote, isoOf, mustLine, remindPageSections, MUST_MAX } from './lib/reminders.js';
import { buildReminders } from './lib/home.js';
import { icon } from './lib/icons.js';
import { COPY } from './lib/copy.js';
import { convertCommits } from './lib/commits.js';
import { createVault, validPin, MAX_FAILS } from './lib/pin.js';
import { saveCache as saveCacheLib, loadCache as loadCacheLib, clearCache } from './lib/cache.js';
import { RECORD_FILES, RECORD_SCHEMA_FILE } from './lib/github.js';
import { remoteButtonState, remoteOpenPayload, CONFIRM_TEXT, planNotice } from './lib/remoteopen.js';
import { remoteOffButtonState, remoteOffPayload, CONFIRM_OFF_TEXT } from './lib/remoteoff.js';
import { SIGNAL_PATH as FASTPATH_SIGNAL_PATH, parseFastpathSignal, makeConfig, configValid, pollReplies as fpPollReplies, doorbellForItem, createReplyLoop, addFastReplies, fastReplyForThread } from './lib/fastpath.js';
import { subscribe as pushSubscribe, subscriptionRecord, deviceLabel as deviceLabelOf, pushStatus, PUSH_STATUS_TEXT } from './lib/push.js';
import { PUSH_STATUS_PATH, PUSH_REPAIR_KEY, PUSH_BROKEN_TEXT, hashHex16, parsePushStatus, isDisabled, pushHealth, showPushBanner, pushOpsAfterResubscribe, resubscribe } from './lib/push.js';
import { mergeRecordOp, newRecordId, isoLocal } from './lib/records.js';
import { buildRecord } from './lib/records_schema.js';
import { createRecordsUI } from './lib/records_ui.js';
import { REPORT_INDEX, SHOWN_KINDS as REPORT_KINDS, parseReportIndex, reportPath, reportsSummary, reportRowLabel } from './lib/reports.js';
import { optShort, optDesc } from './lib/remindview.js';
import { taskTabOfGroup, taskTabForOpen, ACTIVE_GROUPS, REC_TABS, resolveRecTab, tabBar } from './lib/tabs.js';
import { createDiagSender, lockInfo, versionFromCaches, errText as diagErrText, validPushAt, refreshTimings, loadRefreshTimings, REFRESH_TIMINGS_KEY } from './lib/diag.js';
import { parseBuild, appOutdated, swapNow, versionText, FOREGROUND_SWAP_MS } from './lib/appver.js';
import { SIGNAL_BRANCH } from './lib/github.js';
import { saidFor, jobSaid, setWorkDetail, setMaskWords } from './lib/p72.js';
import { replyContent, replyPrefix, localSends, orderBoard, waitedText, suggestedIndex, proofView, noteRows, noteOptions, noteOptionsOf, plainTitle, replyEchoes, ORDER_TEXT, STAGES, mergeLabels, problemText } from './lib/p72home.js';
import { readWorkStatus, usable, cardView, detailView, chatRunLine, clockText, dotClass, waitList, runDetail, runPanelRow, doneDetail, jobTarget, pcModeLine, holdSuddenEmpty } from './lib/workstatus.js';
import { deskClearOn, deskClear, deskClearLine } from './lib/desk.js';
import { FIVE_TABS, badgeText, loadChips, saveChips, applyChip, CHIPS_KEY, CHIP_MAX, fiveHome, RUN_MAX_FIVE, workChatState, chatSendPlan, quotaLine, isWorkCtx, loadWorkMode, WORKMODE_KEY, quotedWork, markWorkQuotes, queuedPillText, workQueuedCount } from './lib/five.js';
import { createHold, readHoldS, writeHoldS, holdLabel, UNDO_HOLD_CHOICES } from './lib/undohold.js';
import { buildBoard, quotaTable, resolveLayout, canSendPlain, WORK_QUEUE_TEXT, agentPunctuation, isKnowledgeQuestion, KANBAN_COLUMN_MAX, isLongAsk, titleRepeatsAsk, pendingDecisions } from './lib/kanban.js';
import { buildNotices, parseSeen, markSeen, SEEN_KEY } from './lib/notices.js';
import { createSource, cloudFirstSource, pickNewerState, retainNewerThrottledText, fallbackBannerText, isThrottleBanner, noCloudReason, cloudBroken, pushFallback, fallbackReason, createThrottledCloudSource, cloudPeekAllowed } from './lib/datasource.js';
import { imageFor, loadHub, createMissingGate, isWorkThread, isHubMsgItem, optimisticVisible, hubFailures, parseView, parseHistory, pickThreads, mergeChatStatus, hubDiagInfo, fallbackText, normSource, effectiveSource, CHAT_SOURCE_KEY, isWorkItem } from './lib/hub.js';
import { SOURCE, CLOUD_RELAY_ORIGIN } from './lib/source_config.js';
import { createCloudConfig } from './lib/cloudcfg.js';
import { parsePairFragment, savePair, loadPair, clearPair, parseWorkerFragment, saveWorkerPack, loadWorkerPack, clearWorkerPack } from './lib/cloudpair.js';
import { quickStatusText, addCloudReplies, mergeCloudThreads, cloudBannerText, cloudLaptopOnline, cachedCloudReplies, cacheCloudAnswers, cloudQueueText } from './lib/cloudchat.js';
import { syncCloudPush, CLOUD_PUSH_KEY } from './lib/push.js';
import { createKeyStore, createKey, keyInfo, presign, diagInfo as relaySignDiag } from './lib/relaysign.js'; // 12-17 Q518 A 權限確認卡簽章
import { readRd, isLongFull, allowGate, relayKey, relayRows } from './lib/relaycard.js'; // 12-22 m-rln2uhp2 權限確認卡內容
const relayKeys = createKeyStore(); // IndexedDB heihei-relaysign；私鑰 extractable:false

const CFG_KEY = 'agent.config';
const CACHE_KEY = 'agent.cache';
const params = new URLSearchParams(location.search);
const demo = params.get('demo') === '1'; // 示範模式：不讀 localStorage、不呼叫 API
const TITLES = { home: '首頁', record: '紀錄', chat: AGENT_NAME, tasks: '任務', projects: '專案', todo: '問題', more: '更多', feed: '動態', health: '健康狀態', settings: '設定', mine: '我寫過的', review: '驗收文件', reports: '報表', notices: '通知' };
const MORE_PAGES = ['projects', 'more', 'feed', 'health', 'settings', 'mine', 'reports', 'review']; // 次要頁：底部沒有高亮，標題列左邊有「‹ 返回」
const WORK_HINT = '工作細節用泛稱'; // Q207 還沒答，先放中性提醒
const reduceMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const scrollBehavior = () => (reduceMotion() ? 'auto' : 'smooth');

const state = {
  tab: 'home', cfg: null, client: null, data: null, token: '', locked: false,
  offline: false, error: '', loading: false,
  // 草稿在 lib/drafts.js（存這台手機，agent.draft.*）；sent＝送出的答案紀錄（存這台手機 agent.sent，保留 14 天，重開 App 還在）
  sent: [], sel: {}, openQ: undefined, qtab: 'open', lastDrawDay: '', jsent: {},
  expanded: new Set(), ptab: 'general', restOpen: false, remoteCardOpen: false, capAll: false,
  lastMain: 'home', backTo: '', rtab: 'journal', ttab: null, jday: 'today', jbase: null,
  tf: { open: false, mode: 'auto', pid: '', deadline: '', type: 'agent' }, nf: { source: '', url: '' }, chatCtx: null,
  tnum: { next: 1, map: {} }, accepted: new Set(), keepQ: new Set(), recentP: [],
  p72: { typing: null, sets: new Set() }, // P72：首頁交辦與提問的暫存狀態（正在打字回答哪一題、展開了哪些「還有 N 件」「N 個工作」）
  stOpen: false, qOpen: false, qSheet: false, workPill: false, pendingJob: '', pendingRef: '', refTries: 0, wsExp: new Set(), wsSec: { run: false, done: false, wait: false }, remAll: false, pipeOpen: null, promoteReq: {}, pf: null, rform: null, rmore: null, // rform：提醒的完成／回覆小表單 {key, mode}；rmore：提醒卡「⋯」打開的那張（task key）
  // 狀態列細節、提醒「還有 N 件」、升格請求（任務雜湊→時間）、升格表單
  pending: false, lastFetch: 0, gen: 0, wantTab: '', recDirty: false, // recDirty：剛寫過紀錄，下一次 refresh 重抓紀錄檔
  // v4 M3：寫入紀錄（outbox，存這台手機 agent.outbox）、是否正在送、最後一次送成功的時間（右上角小提示用）、我寫過的頁的篩選與展開
  ob: [], obRev: 0, flushing: false, lastSentAt: 0, noFlush: false, mfilter: 'all', mopen: null,
  quoteRef: null, msgMenu: null, newReply: false, chatReplyCount: undefined, // P62 M3b：聊天快速動作小卡 {key, kind}、「↓ 新回覆」、上次畫的回覆數
  push: { enabled: false, permission: 'unknown', hasSub: null, disabledByPc: null, health: 'ok', lastRepairAt: 0, lastRepairResult: null }, // P70 推播根治：通知健康度（syncPushOnStart 填）
  hubHist: { loading: false, loaded: false, threads: null, err: '' }, hubFallbacks: [], hubFbReason: '', hubDiagNow: null, hubRemote: null, hubRangeStart: null, hubDiagSent: {}, hubResent: new Set(), // P74：「載入更早的對話」、退回 Live.md 的紀錄、給診斷頁的一小包
  diag: { flush: {}, refresh: {} }, // P70 diag：送出迴圈與重新整理的最近一次時間與結果（lib/diag.js buildDiag 讀）
  obUnsaved: false, obDeleted: new Set(), // v4.3：寫入紀錄存不進手機（空間不足）；本分頁刪掉的編號（跟別的分頁合併時不要復活）
};
const UNSAVED_MSG = '⚠ 手機空間不足，這筆只在畫面上，先不要關 App，等它送出';
// 圖片草稿／預覽只在記憶體；持久化一律先加密。
const imageDraft = state.imageDraft = { selected: null, busy: false, error: '', generation: 0 };
const imagePreviews = new Map();
const uploadStore = createUploadStore();

const $ = (id) => document.getElementById(id);
const vault = demo ? null : createVault(localStorage);
const ls = demo ? memStorage() : localStorage; // 示範模式的草稿與 T 編號都只放記憶體
let sosSession = null, sosHidden = false, sosChoice = false, sosReturnFocus = null, sosSaved = null, sosStorageFailed = false, sosSendFailed = false, sosTimer = null, sosFlushing = false, sosTriedAt = 0, sosPolledAt = 0;
try { sosSession = restoreSos(ls.getItem(SOS_KEY), Date.now()); if (!sosSession) ls.removeItem(SOS_KEY); } catch { /* 存取失敗仍可求救 */ }
// 只更新本機畫面，不發網路請求；背景計時暫停後用絕對時間重算。
scheduleSosRender();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') renderSos(); });
if (typeof window !== 'undefined' && !demo) window.addEventListener('storage', (e) => { if (e.key === SOS_KEY && adoptSos()) renderSos(); });
// 工作膠囊的狀態（只存 1／0，不存內容）：重開 App 還亮著，直到使用者自己關；示範模式的 ls 是記憶體，不會真的寫
try { state.workPill = loadWorkMode(ls.getItem(WORKMODE_KEY)); } catch (e) { /* 讀不到就當關著 */ }
function setWorkMode(on) {
  state.workPill = !!on;
  try { ls.setItem(WORKMODE_KEY, on ? '1' : '0'); } catch (e) { /* 存不了就只在這次有效 */ }
}

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid);
  return e;
}

// 會用 innerHTML 的地方只有 mdBlock／inlineHtml：內容一律先經過 renderMarkdown / inline（已 escape）
function mdBlock(text, cls = 'md') {
  const d = h('div', { class: cls });
  d.innerHTML = renderMarkdown(text);
  return linkDocsIn(d);
}
function inlineHtml(text, cls = '') {
  const d = h('div', { class: cls });
  d.innerHTML = inline(text); // inline 會把 ⏎ 標記轉成換行
  return linkDocsIn(d);
}

// P74 文件連結（11-07 m-9ruzn4tc）：已發佈到手機的檔名變連結、點了在 App 內讀；沒發佈的後面標「（只在電腦）」（11-08 統一用字）。
// 索引 mobile/reviews/index.json 由電腦 share_doc.py 寫；還沒讀到索引時不動任何字（不會誤標「電腦上」）
const docs = { index: null, sig: '', at: 0, p: null, pending: '', current: '', opening: '' };
function linkDocsIn(root) {
  if (!docs.index || !root || typeof document === 'undefined' || !document.createTreeWalker || !(root.textContent || '').includes('.md')) return root;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.nodeValue.includes('.md') && !(n.parentElement && n.parentElement.closest('a, button'))) nodes.push(n);
  for (const n of nodes) {
    const parts = splitDocText(n.nodeValue, docs.index);
    if (parts.length === 1 && parts[0].text != null) continue;
    const frag = document.createDocumentFragment();
    for (const x of parts) {
      if (x.text != null) frag.append(x.text);
      else if (x.doc) frag.append(h('a', { class: 'doclink', href: docHash(x.doc), text: x.doc }));
      else frag.append(h('span', { class: 'docpc', text: PC_LABEL }));
    }
    n.replaceWith(frag);
  }
  return root;
}
// 讀索引：5 分鐘內不重讀（force 例外）；同時只跑一個。回傳內容有沒有變
function loadDocIndex(force = false) {
  if (!state.client) return Promise.resolve(false);
  if (docs.p) return docs.p;
  if (!force && docs.index && Date.now() - docs.at < DOC_INDEX_TTL_MS) return Promise.resolve(false);
  docs.p = (async () => {
    try {
      const r = await state.client.getFile(DOC_INDEX_PATH);
      docs.index = parseDocIndex(r.text || '');
    } catch (e) {
      if (e instanceof GitHubError && e.status === 404) docs.index = new Map(); // 其他錯誤保留舊的；還沒讀過就維持 null
    }
    docs.at = Date.now();
    const sig = docs.index ? JSON.stringify([...docs.index]) : '';
    const changed = sig !== docs.sig;
    docs.sig = sig;
    return changed;
  })().finally(() => { docs.p = null; });
  return docs.p;
}
async function openDoc(name) {
  docs.opening = name;
  try {
    let e = docs.index && docs.index.get(name);
    if (!e) { await loadDocIndex(true); e = docs.index && docs.index.get(name); }
    if (!e) { toast('這份文件在電腦上，手機看不到（沒發佈，或是工作文件）'); return; }
    openReview(e.file, e.title, true, name);
  } finally { if (docs.opening === name) docs.opening = ''; }
}
function openPendingDoc() {
  if (!docs.pending || !state.client) return;
  const n = docs.pending; docs.pending = '';
  openDoc(n);
}

const hhmm = (ts) => {
  const d = new Date(ts);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};

let toastTimer = 0;
let toastSticky = false;
function toast(msg, isErr = false, sticky = false) {
  const t = $('toast');
  // 寫入紀錄沒存進手機時，不能說「已存手機」：改成持續顯示的紅字提示
  if (state.obUnsaved && /已存手機/.test(msg)) { msg = UNSAVED_MSG; isErr = true; sticky = true; }
  t.textContent = msg;
  t.className = 'toast' + (isErr ? ' err' : '');
  t.hidden = false;
  clearTimeout(toastTimer);
  toastSticky = sticky;
  if (!sticky) toastTimer = setTimeout(() => { t.hidden = true; }, isErr ? 6000 : 3500);
}

// ---------- 設定與快取 ----------
function loadCfg() {
  if (demo) return { repo: 'demo/demo', branch: 'main', token: '', prefix: '' };
  try { return JSON.parse(localStorage.getItem(CFG_KEY)) || null; } catch (e) { return null; }
}
function saveCfg(cfg) { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); }
// 離線快取（v5 M3）：PIN 關著明文照舊；PIN 開著改存「用 vault 金鑰 AES-GCM 加密」的版本，解鎖後才讀得到（lib/cache.js）
// 要所有手機丟掉舊暫存時改這個值（11-07 使用者：清舊資料）。留言排隊、草稿、設定不在快取裡，不受影響；資料下次從 GitHub 重抓
const CACHE_EPOCH = '2026-11-07';
const CACHE_EPOCH_KEY = 'agent.cacheEpoch';
async function loadCache() {
  if (demo) return null;
  if (ls.getItem(CACHE_EPOCH_KEY) !== CACHE_EPOCH) {
    localStorage.removeItem(CACHE_KEY); clearCache(localStorage);
    ls.setItem(CACHE_EPOCH_KEY, CACHE_EPOCH);
    return null;
  }
  return loadCacheLib(localStorage, { pin: !!(state.cfg && state.cfg.pin), key: vault ? vault.cacheKey() : null });
}
let cacheChain = Promise.resolve();
function saveCache() {
  if (demo || !state.data) return;
  // 開 PIN 時不留明文快取（10-26 查核：PIN 只鎖 token、快取卻是明文，同網域頁面讀得到）：lib/cache.js 開 PIN 時一律刪明文、只存加密版
  const pin = !!(state.cfg && state.cfg.pin);
  state.data = cacheCloudAnswers(state.data, cloud.quick, cloud.replies, state.ob);
  const snap = state.data, gen = state.gen;
  cacheChain = cacheChain.then(() => gen === state.gen ? saveCacheLib(localStorage, snap, { pin, key: vault ? vault.cacheKey() : null }) : false).catch(() => {});
}

function makeClient(cfg, token) {
  if (demo) return demoClient();
  const [owner, repo] = cfg.repo.split('/');
  return createClient({ owner, repo, branch: cfg.branch || 'main', token, prefix: cfg.prefix || '' });
}

// 示範模式用的記憶體 client：只在頁面裡，不連網路
let demoStore = null;
function demoClient() {
  return {
    async getFile(path) { return { text: demoStore[path], sha: 'demo' }; },
    async updateFile(path, mutate) {
      const next = mutate(demoStore[path]);
      const changed = next !== demoStore[path];
      demoStore[path] = next;
      return { text: next, changed, tries: 1 };
    },
    async listCommits() { return demoStore.commits; },
    async getSignalFile(path) { return { text: demoStore[path] || '', sha: 'demo' }; }, // 只有 ?seed=chat 才有內容
    async putFile(path, text) { demoStore.__hubPuts = [...(demoStore.__hubPuts || []), { path, text }]; return {}; }, // P74 示範：json 模式送出的 in/ 檔只記在記憶體（window.__hub.puts）
  };
}

// 示範用報表（全是假內容、假數字）：週回顧 8 份（測「更早的」收起）、月報 2 份；?noreports=1 模擬電腦還沒推送
function demoReports(now) {
  const iso = now.toISOString();
  const items = [];
  const files = {};
  for (let i = 0; i < 8; i++) {
    const id = '2030-W' + String(20 - i).padStart(2, '0');
    const file = 'weekly-' + id + '.md';
    items.push({ kind: 'weekly', id, title: '週回顧 ' + id + '（範例）', file, updated: iso });
    files['mobile/reports/' + file] = ['# 週回顧 ' + id + '（範例）', '', '> 示範資料，不是真的週報。', '', '## 一句話', '假的一句話摘要。', '',
      '## 本週完成', '- **假專案**：做完第一步', '- 假的生活事項', ''].join('\n');
  }
  for (const id of ['2030-04', '2030-03']) {
    const file = 'monthly-' + id + '.md';
    items.push({ kind: 'monthly', id, title: id + ' 個人月報（範例）', file, updated: iso });
    files['mobile/reports/' + file] = ['# ' + id + ' 個人月報（範例）', '', '## 財務', '', '| 項目 | 月底 | 較上月 |', '|---|---|---|',
      '| 範例帳戶 | NT$123,456 | +1,234（+1.0%） |', '| 範例外幣 | USD$1,000 | -10（-1.0%） |', '', '## 我做了什麼', '- 假的工作事項', ''].join('\n');
  }
  return { 'mobile/reports/index.json': JSON.stringify({ version: 1, generated_at: iso, items }), ...files };
}

// 示範用 mobile/state.json（電腦端狀態投影檔的假資料）：電腦 20 分鐘前推送過，Q811 已收到，兩筆假任務一筆處理中一筆完成
function demoState(now) {
  const iso = (ms) => new Date(ms).toISOString();
  const md = (d) => String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const isoDay = (d) => d.getFullYear() + '-' + md(d);
  return {
    version: 1, generated_at: iso(now.getTime() - 20 * 60000), pc: { last_seen: iso(now.getTime() - 20 * 60000), source: 'routine' },
    remote: { on: false, until: null },
    questions: [{ id: 'Q811', title: '假題目：已收到的題', status: '已收到', answered: md(now), answer: '補充一句假的', still_yours: false },
      { id: 'Q812', title: '假題目：已收到但還要你動手', status: '已收到', answered: '', answer: '', still_yours: true },
      // 11-20：最近 7 天結題的題（電腦端 mobile_sync 帶 resolved、result）。Q852 是沒有 result 的舊資料
      { id: 'Q851', title: '假題目：假的工作總表 Due 要不要更新？', status: '已處理', answered: md(new Date(now.getTime() - 2 * 86400000)), answer: 'A', resolved: isoDay(new Date(now.getTime() - 86400000)), result: '假的工作總表 9 列 Due 已更新' },
      { id: 'Q852', title: '假題目：舊的假備份要不要刪？', status: '已處理', answered: md(new Date(now.getTime() - 4 * 86400000)), answer: 'B 先留著', resolved: isoDay(new Date(now.getTime() - 3 * 86400000)), result: '' }],
    quota: { h5: 12, h5_reset: iso(now.getTime() + 4 * 3600000), d7: 61, d7_reset: iso(now.getTime() + 3 * 86400000), read_at: iso(now.getTime() - 60000) },
    quota_b: { h5: 9, h5_reset: iso(now.getTime() + 2 * 3600000), d7: 20, d7_reset: iso(now.getTime() + 4 * 86400000), read_at: iso(now.getTime() - (params.get('qbold') === '1' ? 300 : 15) * 60000) }, // 示範：副帳號席位額度
    tasks: [
      { mid: 'm-demo0002', title: '整理假會議紀錄', state: 'open', result: null, progress: '整理到第三段', date: md(now) },
      { mid: 'm-demo0003', title: '寄出假報告', state: 'done', result: '已寄出（假）', progress: null, date: md(now) },
    ],
    journal: [], truncated: 0,
  };
}

// 示範用「我寫過的」（?seed=outbox）：各種狀態都有；不會真的送（state.noFlush），截圖才看得到排隊中
function demoOutbox(now) {
  const t = now.getTime();
  const MIN = 60000;
  const d = new Date(t);
  const mk = (id, kind, payload, ago, patch = {}) => ({ ...createItem(kind, payload, t - ago * MIN, id), ...patch });
  const dk = String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  const q = (qid, answer, title) => ({ qid, answer, summary: summarize(answer), title, items: [{ qid, sub: '', title }], quick: '', viaLive: false });
  return [
    mk('m-demo0001', 'task', { tag: 'agent', content: '整理本週假簡報的假重點\n補上假附件', project: 'auto', deadline: '', where: '手機 App 任務頁' }, 3, { err: '連不上網路，連上後會自動再送' }),
    mk('m-demo0004', 'note', { content: '假筆記：下次開會先講假結論', source: '假來源', url: '' }, 1, { state: 'sending', attempts: 1 }),
    mk('m-demo0005', 'answer', q('Q803', '先照假建議做', '假題目：自由回答，沒有選項'), 120, { state: 'failed', attempts: 1, err: '這題在題目檔重複，先不送，請到電腦確認（Q803）', code: 'dup' }),
    mk('m-demo0006', 'journal', { day: { month: d.getMonth() + 1, day: d.getDate() }, dk, answers: ['假里程碑：把假報告寄出', '', ''], base: ['', '', ''] }, 300, { state: 'sent', sentAt: t - 299 * MIN }),
    mk('m-demo0007', 'chat', { content: '幫我看一下假報告寄出了沒' }, 40, { state: 'sent', sentAt: t - 39 * MIN }),
    mk('m-demo0008', 'answer', q('Q811', '補充一句假的', '假題目：已收到的題'), 24 * 60 + 30, { state: 'sent', sentAt: t - (24 * 60 + 29) * MIN }),
    mk('m-demo0002', 'task', { tag: 'agent', content: '整理假會議紀錄', project: 'auto', deadline: '', where: '手機 App 任務頁' }, 24 * 60 + 90, { state: 'sent', sentAt: t - (24 * 60 + 89) * MIN }),
    mk('m-demo0003', 'task', { tag: 'agent', content: '寄出假報告', project: 'P901', deadline: '', where: '手機 App 任務頁' }, 3 * 24 * 60, { state: 'sent', sentAt: t - (3 * 24 * 60 - 1) * MIN }),
    mk('m-demo0009', 'keep', { title: '假任務：已經不在清單的那件', key: 'deadbeef', tnum: 9 }, 3 * 24 * 60 + 5, { state: 'sent', sentAt: t - (3 * 24 * 60 + 4) * MIN }),
  ];
}

// 示範用聊天頁（?seed=chat，P62 M3b 截圖用，全是假內容）：兩則長回覆（舊的收合、最新的展開）、
// 已送達／處理中／處理逾時各一則留言（&last=processing|delivered|stalled 決定最後一則）、一筆送出失敗；&remote=on 時遠端開著
function demoChatSeed(now, last) {
  const p2 = (n) => String(n).padStart(2, '0');
  const md = p2(now.getMonth() + 1) + '-' + p2(now.getDate());
  const t = now.getTime();
  const MIN = 60000;
  const iso = (ms) => new Date(ms).toISOString();
  const kids = (n, pre) => Array.from({ length: n }, (_, i) => '        - ' + pre + (i + 1) + ' 項：假的說明內容，用來撐出一個很長的回覆').join('\n');
  const you = (hm, id, text) => '- 💬 你（' + md + ' ' + hm + '，' + id + '）：' + text;
  const mid = ['delivered', 'stalled', last];
  const ids = ['m-chat0002', 'm-chat0004', 'm-chat0003'];
  // &datesep=1：前面多放前天、昨天各一串（日期分隔線截圖用，全是假內容）
  const mdOf = (back) => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back); return p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  const older = params.get('datesep') === '1' ? [
    '- 💬 你（' + mdOf(2) + ' 21:05）：前天的假留言', '    - ↳ 21:06 嘿嘿：前天的假回覆', '',
    '- 💬 你（' + mdOf(2) + ' 21:30）：前天的第二則', '',
    '- 💬 你（' + mdOf(1) + ' 23:58）：昨天的假留言', '    - ↳ 23:59 嘿嘿：昨天的假回覆', '',
  ] : [];
  const lines = [
    ...older,
    you('12:10', 'm-chat0010', '假的問題一：這週的假進度怎麼樣'),
    '    - ↳ 12:12 嘿嘿：這是一則很長的假回覆（舊的，預設收合）：',
    kids(18, '進度第'),
    '',
    you('12:20', 'm-chat0011', '假的問題二：幫我整理假的待辦'),
    '    - ↳ 12:22 嘿嘿：這是最新的長回覆，預設展開：',
    kids(11, '待辦第'),
    '',
    ...mid.flatMap((_, i) => [you('12:' + (30 + i * 10), ids[i], '假的留言' + (i + 3) + '：請幫我看一下'), '']),
  ];
  const msgs = {
    'm-chat0010': { state: 'replied', delivered_at: iso(t - 90 * MIN), processing_at: iso(t - 89 * MIN), replied_at: iso(t - 88 * MIN) },
    'm-chat0011': { state: 'replied', delivered_at: iso(t - 80 * MIN), processing_at: iso(t - 79 * MIN), replied_at: iso(t - 78 * MIN) },
  };
  mid.forEach((s, i) => {
    const at = s === 'stalled' ? t - 10 * MIN : t - MIN;
    msgs[ids[i]] = s === 'processing' ? { state: 'processing', delivered_at: iso(at - 30000), processing_at: iso(at), replied_at: '' } : { state: 'delivered', delivered_at: iso(at), processing_at: '', replied_at: '' };
  });
  const status = { version: 1, updated_at: iso(t), remote: { on: params.get('remote') === 'on', until: '', since: '' }, msgs };
  const mk = (id, content, ago, patch = {}) => ({ ...createItem('chat', { content }, t - ago * MIN, id), state: 'sent', sentAt: t - ago * MIN + 1000, ...patch });
  const items = [
    mk('m-chat0010', '假的問題一', 91), mk('m-chat0011', '假的問題二', 81),
    ...mid.map((_, i) => mk(ids[i], '假的留言' + (i + 3), 5 - i)),
    { ...createItem('chat', { content: '這則假留言送出失敗了' }, t - 2 * MIN, 'm-chat0099'), state: 'failed', attempts: 1, err: '連不上網路，連上後可以按重試' },
  ];
  return { lines: lines.join('\n'), status: JSON.stringify(status), items };
}

// P62 M5b 示範（?seed=remote&ro=idle|queued|waiting|received|cooldown|noreply|on）：遠端關著時「叫電腦開遠端」按鈕的各種狀態
function demoRemoteSeed(now, mode) {
  const t = now.getTime();
  const MIN = 60000;
  const iso = (ms) => new Date(ms).toISOString();
  const mkItem = (ageMin, patch = {}) => ({ ...createItem('remoteopen', remoteOpenPayload('m-demo0001', t - ageMin * MIN), t - ageMin * MIN, 'm-demo0001'), state: 'sent', sentAt: t - ageMin * MIN + 2000, ...patch });
  const mkOff = (ageMin, patch = {}) => ({ ...createItem('remoteoff', remoteOffPayload('m-demooff1', t - ageMin * MIN), t - ageMin * MIN, 'm-demooff1'), state: 'sent', sentAt: t - ageMin * MIN + 2000, ...patch });
  let items = [];
  let opener = null;
  if (mode === 'queued') items = [mkItem(0, { state: 'queued', sentAt: 0 })];
  else if (mode === 'waiting') items = [mkItem(1)];
  else if (mode === 'received') { items = [mkItem(1)]; opener = { req_id: 'm-demo0001', result: 'launched', at: iso(t - 30000), reason: '電腦已開遠端視窗' }; }
  else if (mode === 'cooldown') { items = [mkItem(3)]; opener = { req_id: 'm-demo0001', result: 'cooldown', at: iso(t - 2.5 * MIN), reason: '太頻繁，冷卻時間過了再試' }; }
  else if (mode === 'noreply') items = [mkItem(6)];
  // P69 關遠端（ro=offqueued|offwait|offfail|offold|offdone|offnoreply）
  else if (mode === 'offqueued') items = [mkOff(0, { state: 'queued', sentAt: 0 })];
  else if (mode === 'offwait') items = [mkOff(1)];
  else if (mode === 'offfail') { items = [mkOff(2)]; opener = { req_id: 'm-demooff1', result: 'failed', at: iso(t - 60000), reason: '電腦沒關成遠端' }; }
  else if (mode === 'offold') { items = [mkOff(2)]; opener = { req_id: 'm-demooff1', result: 'rejected', at: iso(t - 60000), reason: '請求格式不對，沒有開' }; }
  else if (mode === 'offdone') { items = [mkOff(1)]; opener = { req_id: 'm-demooff1', result: 'off_done', at: iso(t - 30000), reason: '電腦已關遠端' }; }
  else if (mode === 'offnoreply') items = [mkOff(6)];
  const remote = { on: mode === 'on' || mode === 'stalled' || (mode.startsWith('off') && mode !== 'offdone'), until: '', since: '' };
  if (mode === 'stalled') remote.stalled_since = iso(t - 5 * MIN); // 監聽停了：遠端開著但電腦端看門狗回報停了
  const status = { version: 1, updated_at: iso(t), remote, msgs: {}, ...(opener ? { opener } : {}) };
  return { items, status: JSON.stringify(status) };
}

// 示範用 Live.md：最後更新改成「現在往前 5 分鐘」（不然假日期會顯示成資料過期），並補一段假額度（讀不到額度的畫面測試另有 fixture）
function demoLive(text, now) {
  const p2 = (n) => String(n).padStart(2, '0');
  const at = (ms) => new Date(now.getTime() + ms);
  const hm = (d) => p2(d.getHours()) + ':' + p2(d.getMinutes());
  const md = (d) => p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const reset = at(3 * 86400000 + 3600000);
  const ymd = (d) => d.getFullYear() + '-' + md(d) + ' ' + hm(d);
  // 11-29：額度表多的幾行（Codex 讀取時間故意 90 分鐘前，示範「過時變淡」）
  const extra = ['- **Fable 本週**：讀不到（Claude Code 狀態列沒有給 Fable 的數字）｜重置 ' + ymd(reset) + '（跟每週同時）',
    '- **Codex 5 小時**：30%｜重置 ' + ymd(at(2 * 3600000)) + '｜讀取 ' + ymd(at(-90 * 60000)),
    '- **Codex 本週**：21%｜重置 ' + ymd(at(5 * 86400000)) + '｜讀取 ' + ymd(at(-90 * 60000)),
    '- **Codex 重置券**：5 張｜到期 ' + ymd(at(86400000)) + '（最早一張）｜讀取 ' + ymd(at(-90 * 60000)),
    '- **全模型重置券**：到期 2026-12-11 06:00', '- **Fable 重置券**：到期 2027-03-09 15:59'];
  const quota = ['<!-- 額度 -->', '- **5 小時**：42%（這個窗口 ' + hm(at(-2 * 3600000)) + '～' + hm(at(3 * 3600000)) + '）', '- **weekly**：86%（' + p2(reset.getMonth() + 1) + '/' + p2(reset.getDate()) + '（三）' + p2(reset.getHours()) + ':00 重置）', '- 數字讀取時間 ' + hm(at(-180000)), ...extra, '<!-- /額度 -->', ''].join('\n');
  // {{MD-N}}＝N 天前的 MM-DD（對話串的日期，讓「最近 3 天」「更早的對話」永遠對得上）
  const days = (t) => t.replace(/\{\{MD-(\d+)\}\}/g, (_, n) => md(new Date(now.getFullYear(), now.getMonth(), now.getDate() - Number(n))));
  return days(text.replace('> 最後更新 03-05 14:20', '> 最後更新 ' + md(at(-300000)) + ' ' + hm(at(-300000))).replace('\n## 🏃 現在', '\n' + quota + '\n## 🏃 現在'));
}

// 示範用 commits：整串時間平移到「最新一筆是 25 分鐘前」（電腦同步狀態列才不會永遠是離線）
function demoCommits(list, now) {
  const dates = list.map((c) => Date.parse(c.commit.author.date));
  const shift = now.getTime() - 25 * 60000 - Math.max(...dates);
  return list.map((c, i) => ({ ...c, commit: { ...c.commit, author: { ...c.commit.author, date: new Date(dates[i] + shift).toISOString() } } }));
}

// 示範用 Task.md 裡的 {{TODAY}}／{{YESTERDAY}} 換成當天與昨天的 MM/DD（日記頁才看得到「今天」與「昨天」）
function demoTask(text, now) {
  const md = (d) => String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0');
  // {{SLASH-N}}／{{SLASH+N}}＝N 天前／後的 MM/DD（提醒標題裡的日期，示範「過期提醒」與「近期提醒」）
  const sl = (t) => t.replace(/\{\{SLASH([+-])(\d+)\}\}/g, (_, sg, n) => md(new Date(now.getFullYear(), now.getMonth(), now.getDate() + (sg === '-' ? -1 : 1) * Number(n))));
  return sl(text).split('{{TODAY}}').join(md(now)).split('{{YESTERDAY}}').join(md(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)));
}

// 示範資料裡的 {{D+N}}／{{D-N}} 換成「今天加減 N 天」的 YYYY-MM-DD（讓提醒的逾期、明天、N 天後永遠對得上）
function demoDates(text, now) {
  return text.replace(/\{\{D([+-])(\d+)\}\}/g, (_, sg, n) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (sg === '-' ? -1 : 1) * Number(n));
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  });
}

// 示範用紀錄中心資料：{{TS-N}}＝N 天前的時間戳、{{D±N}}＝日期、"{{WD+N}}"＝N 天後是星期幾（1～7）；?recmode=preview 時 schema-version 改成預覽
function demoRecords(files, now, mode) {
  const iso = (ms) => new Date(ms).toISOString().replace('Z', '+00:00');
  const out = {};
  for (const [k, v] of Object.entries(files)) {
    out[k] = demoDates(v, now)
      .replace(/\{\{TS-(\d+)\}\}/g, (_, n) => iso(now.getTime() - Number(n) * 86400000 - 60000))
      .replace(/"\{\{WD\+(\d+)\}\}"/g, (_, n) => String(((new Date(now.getFullYear(), now.getMonth(), now.getDate() + Number(n)).getDay() + 6) % 7) + 1));
  }
  const sv = JSON.parse(out['records/schema-version.json']);
  sv.mode = mode;
  out['records/schema-version.json'] = JSON.stringify(sv, null, 2) + '\n';
  return out;
}

// ---------- 抓資料 ----------
const HEALTH_FILE = 'dashboard/health.json'; // 私人 repo；.gitignore 白名單有它。只讀，不在寫入白名單
const missingOk = (e) => {
  if (e instanceof GitHubError && e.status === 404) return { text: '' };
  throw e;
};

// 回傳 changed：五個檔的文字或最新 commit 跟上一次不同。沒變就不用整頁重畫（約 95% 的輪詢結果是沒變的）
async function fetchAll() {
  const c = state.client;
  const gen = state.gen;
  // 憑證跟既有 GitHub 請求並行，不能排在首屏所有讀取之前。
  const cloudReady = cloudSyncConfig();
  const cloudMeta = cloudSource() && navigator.onLine !== false ? cloudRefresh() : cloudReady.then(() => cloudRefresh());
  cloudMeta.catch(() => {});
  // 完整刷新才重用這輪 state 附帶檔；來源會等 state 本身，config/history 和 GitHub 讀取照舊並行。
  const source = { read: (name) => appSource(c).read(name, { fromState: true }) };
  const readMobileState = () => cloudSource()?.read('mobile_state', { fromState: true }).then((r) => ({ ...r, text: retainNewerThrottledText(r, state.data?.stateText, readState) }));
  // Live.md 先發出去（跟其他檔並行），但 json 模式不等它：對話與首屏靠 view.json，Live.md（「等你」、公司額度、現在區塊還在用）讀好再背景補上
  const seq = ++liveSeq;
  const livePromise = c.getFile(FILES.live);
  livePromise.catch(() => {});
  const [questions, task, project, health, stateF, cm, sig, wsr, hub] = await Promise.all([
    c.getFile(FILES.questions).catch(missingOk), c.getFile(FILES.task),
    c.getFile(FILES.project).catch(missingOk),
    // health.json 讀不到（沒有、沒權限）不影響其他頁：當成沒有
    c.getFile(HEALTH_FILE).catch(() => ({ text: '' })),
    // mobile/state.json（電腦端狀態投影檔，只讀）：404、沒權限都當成沒有，壞掉的 JSON 由 readState 當成沒有
    // P74 M5：雲端也有一份（雲端名稱 mobile_state），generated_at 較新的用；雲端沒有、讀不到就是 GitHub 那份
    pickNewerState(cloudSource() && navigator.onLine !== false ? readMobileState : null, () => c.getFile(STATE_FILE)).catch(() => ({ text: '' })),
    // commits 跟檔案並行抓（首屏一次往返）；失敗只影響動態頁
    c.listCommits(30).then((r) => ({ list: convertCommits(r) })).catch((e) => ({ err: errMsg(e) })),
    // P62：signal 分支的 chat_status.json（電腦端寫、手機只讀）；分支或檔案不存在、讀不到都當成沒有
    c.getSignalFile ? c.getSignalFile(SIGNAL_STATUS_FILE).catch(() => ({ text: '' })) : { text: '' },
    // P71：電腦寫的工作狀態檔，經可替換的資料來源（lib/datasource.js）讀；讀不到、沒有檔都當成沒有（首頁退回舊的 Live.md 做法）
    // P79 M1-03：一律經 appSource；沒雲端、離線時回的就是同一個 GitHub 來源，退回才會記原因、標 via、出備援提示。
    Promise.resolve().then(() => source.read('work_status')).catch(() => ({ text: '' })),
    // P74：對話資料來源。json 模式讀 signal/hub/view.json（讀不到、壞掉自動退回 Live.md）；本機或遠端設定要 live 就完全不讀 view
    loadHub({ source, local: hubLocal(), lastRemote: state.hubRemote, gate: hubGate, lastViewText: (state.data && state.data.hubText) || '' }).catch((e) => ({ mode: 'live', requested: 'json', local: hubLocal(), remote: state.hubRemote, remoteKnown: false, view: null, viewText: '', viewSha: '', bad: 0, remoteBad: '', fallback: { reason: 'view_unreadable', detail: diagErrText(e) } })),
  ]);
  if (gen !== state.gen) return true; // 抓的途中使用者按了清除：不要把資料寫回
  // 憑證缺檔／慢速也不擋首屏；準備好後在背景補狀態。
  cloudMeta.then((changed) => { if (changed && gen === state.gen && !state.locked) render(); }).catch(() => {});
  const prev = state.data || {};
  // json 模式：不等 Live.md（先用上一份，沒有就空的），讀好再背景補上；Live.md 讀失敗也不擋 view。live（退回）模式照舊一定要讀到
  let live;
  if (hub.mode === 'json') { live = { text: prev.live != null ? prev.live : '' }; liveLater(livePromise, gen, seq); } else { live = await livePromise; if (seq > liveApplied) liveApplied = seq; }
  if (gen !== state.gen) return true;
  const commits = cm.list || null;
  const next = {
    live: live.text, questions: questions.text, task: task.text, project: project.text, healthText: (health && health.text) || '', stateText: (stateF && stateF.text) || '', chatStatusText: hub.mode === 'json' ? mergeChatStatus((sig && sig.text) || '', hub.view) : (sig && sig.text) || '', workStatusText: retainNewerThrottledText(wsr, prev.workStatusText, readWorkStatus),
    hubMode: hub.mode, hubText: hub.mode === 'json' ? hub.viewText : '',
    commits: commits || prev.commits || [], commitsErr: cm.err || '', fetchedAt: Date.now(),
    cloudReplies: prev.cloudReplies, // 完成的快答跟對話同保留期；更新 view、換憑證都保留
    records: prev.records, // 紀錄中心的資料另外抓（fetchRecords），這裡原樣帶過去
  };
  const firstSha = (l) => (l && l[0] && (l[0].sha || l[0].time || l[0].text)) || '';
  const changed = !state.data || ['live', 'questions', 'task', 'project', 'healthText', 'stateText', 'chatStatusText', 'workStatusText', 'hubMode', 'hubText'].some((k) => prev[k] !== next[k]) ||
    firstSha(prev.commits) !== firstSha(next.commits) || (prev.commitsErr || '') !== next.commitsErr;
  state.data = next;
  if (hub.remoteKnown) state.hubRemote = hub.remote;
  noteHub(hub);
  state.offline = false;
  state.error = '';
  state.lastFetch = Date.now();
  // 內容沒變（全是 304）就不要每分鐘把約 450KB 的快取重新 stringify＋同步寫 localStorage；最多 10 分鐘補寫一次讓 fetchedAt 不要太舊
  if (changed || Date.now() - lastCacheAt > 600000) { lastCacheAt = Date.now(); saveCache(); }
  return changed;
}

// ---------- P74 hub v2：對話改讀 signal/hub/view.json（lib/hub.js）----------
// 本機設定 agent.chatsource（預設 json）＋遠端 signal/hub/config.json 的 chat_source，任一邊是 live 就用 live；下次重新整理生效。
// json 模式：view 轉成跟 parseThreads() 同形狀的 threads（畫面元件不動）；view 讀不到、整份壞 → 自動退回 Live.md，診斷記一筆；單則壞 → 略過那則。
function hubLocal() {
  if (demo && params.get('chatsrc')) return normSource(params.get('chatsrc'));
  try { return normSource(ls.getItem(CHAT_SOURCE_KEY)); } catch (e) { return 'json'; }
}
function setHubLocal(v) {
  try { ls.setItem(CHAT_SOURCE_KEY, normSource(v)); } catch (e) { /* 存不了就這次有效 */ }
  if (demo) params.set('chatsrc', normSource(v));
}
const hubGate = createMissingGate(); // view／config／history 回 missing 後 5 分鐘內不再查（手動重新整理、切回前景、讀到檔案就恢復）
let lastCacheAt = 0; // 上次 fetchAll 寫快取的時間
let liveSeq = 0; // json 模式背景補 Live.md 的序號：舊的回應不能蓋新的
let liveApplied = 0;
const hubOn = () => !!state.data && state.data.hubMode === 'json'; // 目前實際用的是 json（不是「想用」）
let hubMemo = { text: null, view: null };
function hubView() {
  const d = state.data;
  if (!d || d.hubMode !== 'json' || !d.hubText) return null;
  if (hubMemo.text !== d.hubText) { const v = parseView(d.hubText); hubMemo = { text: d.hubText, view: v.ok ? v.view : null }; }
  return hubMemo.view;
}
// 對話串的唯一入口（對話頁、首頁「你說」、回覆計數、我寫過的都走這裡）；app.js 其他地方不再直接解析 Live.md 的對話區
let threadMemo = { live: null, hub: null, hist: null, day: '', val: [] };
function chatThreads(now = new Date()) {
  const d = state.data;
  if (!d) return [];
  const view = hubView();
  const live = view ? null : d.live;
  const hist = view ? state.hubHist.threads : null;
  const day = dayKey();
  if (threadMemo.live !== live || threadMemo.hub !== view || threadMemo.hist !== hist || threadMemo.day !== day) {
    threadMemo = { live, hub: view, hist, day, val: pickThreads({ hub: view ? { mode: 'json', view } : null, history: hist, liveText: d.live, now, parseLive: parseThreads }) };
  }
  const replies = cachedCloudReplies(d);
  for (const [id, reply] of cloud.replies) replies.set(id, { ...replies.get(id), ...reply });
  return mergeCloudThreads(threadMemo.val, cloud.quick, replies, state.ob, now);
}
// json 模式不等 Live.md：讀好之後背景補上（有變才換、才重畫；失敗就算了，下次重新整理再試）
function liveLater(p, gen, seq) {
  p.then((r) => {
    if (seq < liveApplied) return; // 比較新的那一輪已經套用過了：舊的回應不能蓋新的
    liveApplied = seq;
    if (gen !== state.gen || !state.data || state.data.live === r.text) return;
    state.data = { ...state.data, live: r.text };
    saveCache();
    render();
  }).catch(() => {});
}
// 診斷：換了來源或原因才記一筆（不是每次重新整理都記）；記了就順便請診斷送出器寫出去（有節流）
function noteHub(h) {
  try {
    if (applyUploadReceipts(state.ob, h.view && h.view.upload_receipts)) obChanged();
    const reason = h.fallback ? h.fallback.reason : '';
    if (reason && reason !== state.hubFbReason) {
      state.hubFallbacks = [...state.hubFallbacks, { at: new Date().toISOString(), reason, detail: h.fallback.detail || '' }].slice(-10);
      // 同一個原因一小時內只寫一次診斷檔（網路時好時壞時原因會來回跳，不要每次都多一個 signal commit）
      if (!demo && Date.now() - (state.hubDiagSent[reason] || 0) > 3600000) {
        state.hubDiagSent[reason] = Date.now();
        try { sendDiag('hub').catch(() => {}); } catch (e) { /* 診斷不能影響本業 */ }
      }
    }
    if (reason || state.hubFbReason) state.hubFbReason = reason;
    if (h.view) state.hubRangeStart = h.view.threads.length ? Date.parse(h.view.threads[0].at) : Date.parse(h.view.at);
    state.hubDiagNow = hubDiagInfo(h, state.hubFallbacks);
    // 載入過較早的對話後，view 又擠了幾則進 history：自動再讀一次（不然那幾則既不在 view、也不在舊的 history 裡）
    if (h.view && state.hubHist.loaded && state.hubHist.sig !== histSig(h.view.history)) loadHubHistory(true);
  } catch (e) { /* 診斷不能影響本業 */ }
}
// 「載入更早的對話」：按了才讀 signal/hub/history.json，接在 view 前面
const histSig = (h) => (h ? h.count + '|' + h.from : '');
async function loadHubHistory(silent = false) {
  if (state.hubHist.loading || !state.client) return;
  state.hubHist = { ...state.hubHist, loading: true, err: '' };
  if (!silent) render();
  try {
    if (hubGate.skip('hub_history')) throw new Error('電腦還沒有發佈較早的對話');
    const r = await createSource(SOURCE, { client: state.client }).read('hub_history');
    hubGate.note('hub_history', !!(r.missing || !r.text));
    if (r.missing || !r.text) throw new Error('電腦還沒有發佈較早的對話');
    const p = parseHistory(r.text);
    if (!p.ok) throw new Error('較早的對話檔壞掉了（' + p.reason + '）');
    state.hubHist = { loading: false, loaded: true, threads: p.threads, err: '', sig: histSig(hubView() && hubView().history) };
    if (!silent) state.chatReplyCount = undefined; // 載入的是舊回覆，不是「新回覆」（不要跳出 ↓ 新回覆）
    if (p.bad && state.hubDiagNow) state.hubDiagNow = { ...state.hubDiagNow, bad: state.hubDiagNow.bad + p.bad };
    if (!silent) toast('已載入 ' + p.threads.length + ' 則較早的對話');
  } catch (e) {
    state.hubHist = { ...state.hubHist, loading: false, err: errMsg(e) };
    if (!silent) toast(errMsg(e), true);
  }
  render();
}
// 按過「重送」的失敗留言（編號）：按一次就變「已重送」不能再按；存在這台手機（只有編號），重新整理後不會又出現按鈕
// 重送要帶原本那則的 needs（標了工作的重送還是只走加密留言）；原本沒標，但現在膠囊亮著，也帶
const resendNeeds = (id) => ((state.ob.find((x) => x.id === id)?.payload?.needs === 'local_login') || workChatState({ five: fiveOn(), pill: state.workPill, ctx: state.chatCtx }).on ? { needs: 'local_login' } : {});
const RESENT_KEY = 'agent.hubresent';
function markResent(id) {
  state.hubResent.add(id);
  try { ls.setItem(RESENT_KEY, JSON.stringify([...state.hubResent].slice(-100))); } catch (e) { /* 存不了就這次有效 */ }
}
try { for (const x of JSON.parse(ls.getItem(RESENT_KEY)) || []) if (typeof x === 'string') state.hubResent.add(x); } catch (e) { /* 沒有就空的 */ }
// 這一筆寫入走 json 嗎：寫入當下實際在用 json 才標（讀不到 view 退回 live 時，留言照舊寫 Live.md）
// hub：排隊當下是 json 模式（樂觀顯示用）。實際走哪條路在送出當下才決定（hubRouteNow），hubReply／hubOpt 一律留著，兩條路都用得到
const hubPayload = (p) => (hubOn() ? { ...p, hub: true } : p);
const hubRouteNow = () => hubLocal() !== 'live' && hubOn();

// ---------- 紀錄中心的資料（v5 M3）----------
// 啟動時、在紀錄頁／我寫過的頁時、剛寫過紀錄之後才抓（不跟著每 60 秒輪詢所有頁）。5 個資料檔＋schema-version.json（只讀）。404＝還沒建立（存 null）
async function fetchRecords() {
  const c = state.client;
  const gen = state.gen;
  if (!state.data) return false;
  const prev = state.data.records || { texts: {}, schema: undefined, fetchedAt: 0, err: '' };
  const errs = [];
  const got = await Promise.all([RECORD_SCHEMA_FILE, ...RECORD_FILES].map(async (n) => {
    try { const r = await c.getFile(n); return [n, r.text == null ? null : r.text]; } catch (e) {
      if (e instanceof GitHubError && e.status === 404) return [n, null];
      errs.push(e); return [n, undefined];
    }
  }));
  if (gen !== state.gen || !state.data) return false;
  const texts = { ...prev.texts };
  let schema = prev.schema;
  let changed = !state.data.records;
  for (const [n, t] of got) {
    if (t === undefined) continue; // 這次沒抓到：沿用上次的
    if (n === RECORD_SCHEMA_FILE) { if (schema !== t) changed = true; schema = t; } else { if (texts[n] !== t) changed = true; texts[n] = t; }
  }
  const err = errs.length ? errMsg(errs[0]) : '';
  if ((prev.err || '') !== err) changed = true;
  state.data.records = { texts, schema, fetchedAt: errs.length === got.length ? prev.fetchedAt || 0 : Date.now(), err };
  state.recDirty = false;
  saveCache();
  return changed;
}
// ---------- P74 Phase 2：憑證與串流只放記憶體；完成的快答併入既有對話快取 ----------
// P74 掃碼配對：pairedCfg＝這台手機存的配對金鑰（有就優先用，不讀 signal 的金鑰）；pendingPair＝剛掃到、PIN 鎖著還存不進去的
let pairedCfg = null, pendingPair = null;
// P74 P3a 雲端值班：workerPack＝這台手機存的主機金鑰包（只有 K_enc_w、K_e2e_w）；pendingWorkerPack＝剛掃到、PIN 鎖著還存不進去的
let workerPack = null, pendingWorkerPack = null;
const cloudConfig = createCloudConfig({ now: nowMs, makeSource: createThrottledCloudSource, paired: () => pairedCfg, deps: { workerPack: () => workerPack } });
async function applyPairing() {
  if (demo || !vault) return;
  const pin = !!(state.cfg && state.cfg.pin), key = pin ? vault.cacheKey() : null;
  if (pin && !key) return; // 鎖著：解鎖後再來
  if (pendingPair) {
    const p = pendingPair;
    if (await savePair(localStorage, p, { pin, key })) {
      pendingPair = null; pairedCfg = p; cloudConfig.invalidate();
      toast('✅ 雲端已配對（金鑰 ' + p.kid + '，' + mmddhhmm(p.expiresAt) + ' 到期前電腦會自動續期）');
    }
  } else {
    pairedCfg = await loadPair(localStorage, { pin, key, now: nowMs() });
    cloudConfig.invalidate();
  }
  if (pendingWorkerPack) {
    const w = pendingWorkerPack;
    if (await saveWorkerPack(localStorage, w, { pin, key })) {
      pendingWorkerPack = null; workerPack = w;
      toast('✅ 雲端值班金鑰已存好（' + w.worker_kid + '，' + mmddhhmm(w.expiresAt) + ' 到期）');
    }
  } else {
    workerPack = await loadWorkerPack(localStorage, { pin, key, now: nowMs() });
  }
}
function unpairWorker() {
  invalidatePushKeys(); // 先讓舊同步失效，再排在已開始的寫入之後清除。
  clearWorkerPack(localStorage); workerPack = null; pendingWorkerPack = null;
  return queuePushKeyWrite(() => clearWorkerPushKeys());
}
function unpair() {
  clearPair(localStorage); pairedCfg = null; pendingPair = null; unpairWorker(); cloudClear();
  return queuePushKeyWrite(() => clearPushKeys());
}
// P74 推播預覽：把解回覆用的 CryptoKey（拿不出位元組）存進 IndexedDB 給 Service Worker；金鑰換了才重存
let pushKeySig = '', pushKeySrc = null, pushGen = 0, pushKeyWrite = Promise.resolve();
function invalidatePushKeys() { pushGen++; pushKeySig = ''; pushKeySrc = null; }
function queuePushKeyWrite(write) {
  pushKeyWrite = pushKeyWrite.catch(() => {}).then(write);
  return pushKeyWrite;
}
async function syncPushKeys(c) {
  if (demo || !c || typeof c.pushKeys !== 'function') return;
  const sig = (pairedCfg?.kid || '') + '|' + (workerPack?.worker_kid || '') + '|' + (workerPack?.expiresAt || 0);
  if (sig === pushKeySig && c === pushKeySrc) return;
  const gen = pushGen;
  try {
    const keys = await c.pushKeys();
    if (gen !== pushGen) return;
    const saved = await queuePushKeyWrite(() => gen === pushGen ? savePushKeys(keys) : false);
    if (saved && gen === pushGen) { pushKeySig = sig; pushKeySrc = c; }
  } catch { /* 存不了就只是推播沒預覽 */ }
}
const cloud = { snapshot: null, updated: {}, quick: new Map(), replies: new Map(), after: 0, reading: null, source: null, fallbacks: [], via: {}, mode: 'thinking', askCtl: null, pollStarted: false, refreshNeeded: false, unavailable: false };
const cloudSource = () => !demo && state.client && !state.locked ? cloudConfig.get() : null;
function cloudFallback(name, reason, hasCache = false) {
  if (reason === 'rate_limited') noteVia(name, 'cloud', reason, hasCache);
  if (cloudBroken(reason)) cloud.unavailable = true; // 沒配對、電腦端關雲端都不算「雲端壞了」（11-27 複查必修 4）
  const result = pushFallback(cloud.fallbacks, name, reason, Date.now());
  if (result.added) {
    cloud.fallbacks = result.list;
    // 11-26 o-hscpqs：新的退回原因回報電腦（signal/phone_diag.json 的 source；同一份資料同一原因 10 分鐘內最多一次）
    if (!demo && cloudBroken(reason)) setTimeout(() => { try { sendDiag('fallback').catch(() => {}); } catch (e) { /* 診斷不能影響本業 */ } }, 0);
  }
}
// 11-26 o-hscpqs：每份資料這次是從哪裡讀的（畫面上方「目前讀備援」與手機診斷用）
function noteVia(name, src, reason = null, hasCache = null) {
  cloud.via[name] = { src, reason, at: Date.now(), ...(reason === 'rate_limited' ? { hasCache } : {}) };
}
function cloudClear() {
  imageDraft.generation++; imageDraft.selected = null; imageDraft.error = ''; imageDraft.busy = false; imagePreviews.clear();
  cloudConfig.clear(state.client);
  cloud.refreshNeeded = false;
  cloud.askCtl?.abort();
  cloud.snapshot = null; cloud.updated = {}; cloud.via = {}; cloud.quick.clear(); cloud.replies.clear(); cloud.unavailable = false;
  cloud.after = 0; cloud.source = null; cloud.reading = null; cloud.mode = 'thinking';
}
async function cloudSyncConfig() {
  if (demo || !state.client || state.locked) return null;
  if (navigator.onLine === false) return null;
  const client = state.client, gen = state.gen;
  const c = await cloudConfig.sync(client);
  if (gen !== state.gen || client !== state.client || state.locked) return null;
  if (cloud.source !== c) {
    saveCache(); // 換來源前保留完成的答案，清掉的只是傳輸狀態。
    cloud.after = 0; cloud.replies.clear(); cloud.snapshot = null; cloud.updated = {}; hubGate.reset();
    cloud.source = c;
    if (c) {
      if (state.loading) cloud.refreshNeeded = true;
      else refresh(true, true);
    }
  }
  if (c) Promise.resolve().then(() => syncPushKeys(c)).catch(() => {}); // 推播預覽金鑰；失敗不影響同步
  if ((c || workQueuedCount(state.ob) > 0) && !cloud.pollStarted) {
    cloud.pollStarted = true;
    // 有憑證或工作留言等待通道就啟動；沿用同一個 30 秒輪詢，沒有待送工作且無憑證時不多讀。
    if (!demo) setInterval(() => cloudTick().catch(() => {}), 30000);
  }
  return c;
}
function appSource(client) {
  return cloudFirstSource(navigator.onLine === false ? null : cloudSource(), createSource(SOURCE, { client }), {
    onFallback: (name, reason) => { noteVia(name, 'github', reason); cloudFallback(name, reason); },
    onRead: (name, at, reason, hasCache) => { noteVia(name, 'cloud', reason, hasCache); if (at) cloud.updated[name] = at; },
    onStateRead: (name) => { cloud.via[name].src = 'cloudState'; },
    laptopOnline: () => cloud.snapshot?.laptop_online,
    // 離線另有「離線」橫幅，不算退回；11-27：原因看雲端設定狀態，冷啟動還沒同步完不報、電腦關雲端講 cloud_off
    reportNoCloud: !demo && navigator.onLine !== false ? () => noCloudReason(cloudConfig.status()) : false,
  });
}
async function cloudRefresh() {
  if (demo) return false;
  const c = cloudSource();
  if (!c || navigator.onLine === false) { const changed = !!cloud.snapshot; cloud.snapshot = null; return changed; }
  if (cloud.reading) return cloud.reading;
  const gen = state.gen;
  const before = JSON.stringify([cloud.snapshot, [...cloud.replies], cloud.unavailable, cloud.via]);
  const pending = (async () => {
    const [st, rs] = await Promise.allSettled([c.state(), c.replies(cloud.after)]);
    if (gen !== state.gen || cloudSource() !== c) return false;
    if (st.status === 'fulfilled') {
      // state 只在此讀取；節流重播不蓋掉送出成功後補上的在線狀態，首份快照仍可採用。
      if (!(st.value?.rateLimited && st.value.fromCache && cloud.snapshot)) cloud.snapshot = st.value;
      if (rs.status === 'fulfilled') cloud.unavailable = false;
      if (st.value?.rateLimited) cloudFallback('state', 'rate_limited', true);
      else if (cloud.via) delete cloud.via.state;
    }
    else {
      const reason = fallbackReason(st.reason);
      if (reason !== 'rate_limited') cloud.snapshot = null;
      cloudFallback('state', reason);
    }
    let batch = rs;
    for (;;) {
      if (gen !== state.gen || cloudSource() !== c) return false;
      if (batch.status !== 'fulfilled') { cloudFallback('replies', fallbackReason(batch.reason)); break; }
      if (batch.value.rateLimited) cloudFallback('replies', 'rate_limited', true);
      else if (cloud.via) delete cloud.via.replies;
      const rows = batch.value.replies || [];
      addCloudReplies(cloud.replies, rows);
      if (rows.length) saveCache(); // 空批次不寫：有憑證時每 30 秒輪詢一次，不能每次同步寫 localStorage
      // lastSeq 是伺服器的全域尾端，每批最多 20 則；只能前進到這批實際讀過的序號。
      // tail 含被濾掉的列（別支手機、驗不過）：整批都被濾掉時游標才不會卡住，後面的回覆才讀得到。
      const tail = Number.isSafeInteger(batch.value.tail) ? batch.value.tail : cloud.after;
      const next = rows.reduce((n, r) => Number.isSafeInteger(r.seq) ? Math.max(n, r.seq) : n, Math.max(cloud.after, tail));
      if (next <= cloud.after) break; // 空批次或重複批次不再重讀，避免無限循環。
      cloud.after = next;
      if (navigator.onLine === false) break;
      batch = await c.replies(cloud.after).then((value) => ({ status: 'fulfilled', value }), (reason) => ({ status: 'rejected', reason }));
    }
    cloudSyncPush().catch(() => {});
    return before !== JSON.stringify([cloud.snapshot, [...cloud.replies], cloud.unavailable, cloud.via]);
  })();
  cloud.reading = pending;
  try { return await pending; } finally { if (cloud.reading === pending) cloud.reading = null; }
}
async function cloudTick(force = false) {
  if (demo || document.visibilityState !== 'visible' || state.locked || !state.client) return;
  if (state.ob?.some((it) => it.kind === 'chat_image')) uploadStore.prune().catch(() => {});
  const waitingWork = workQueuedCount(state.ob) > 0;
  if (!cloud.source && !cloudSource() && !waitingWork) return;
  const before = cloud.source;
  // 先重讀憑證才重送：啟動時雲端沒開，也能在原本的輪詢中接到後來開啟的通道。
  if (navigator.onLine !== false && (waitingWork || force || state.tab === 'chat')) await cloudSyncConfig();
  if (cloudSource() && workQueuedCount(state.ob) > 0) flushOutbox().catch(() => {});
  if ((!force && state.tab !== 'chat') || navigator.onLine === false) return;
  const replyN = cloud.replies.size;
  const changed = await cloudRefresh();
  if (cloud.replies.size > replyN) schedulePoll();
  if (changed || before !== cloudSource()) render(); // 憑證過期時也要隱藏模式切換
}
async function cloudSyncPush(sub = null) {
  const c = cloudSource();
  if (!c || navigator.onLine === false) return;
  const gen = state.gen;
  const current = sub || await currentPushSub();
  if (gen !== state.gen || cloudSource() !== c) return;
  await syncCloudPush(c, current, deviceLabel(), ls, CLOUD_RELAY_ORIGIN);
}
function cloudBanner() {
  const updated = cloud.updated[state.tab === 'chat' ? 'hub_view' : 'work_status'] ||
    cloud.snapshot?.files?.[state.tab === 'chat' ? 'chat_view_at' : 'work_status_at'];
  const text = cloudSource() ? cloudBannerText(cloud.snapshot, updated) : '';
  return text ? h('div', { class: 'banner warn cloud-banner', role: 'status', text }) : null;
}
function currentPresence(p = derive().p) {
  const cs = readChatStatus(state.data?.chatStatusText);
  const remoteOn = remoteOnFrom(cs, remoteActive(p, new Date()));
  return presence({ snapshot: cloud.snapshot, remote: cs?.remote || { on: remoteOn }, workerPack,
    online: navigator.onLine !== false, cloudReachable: !cloud.unavailable,
    sync: { ...currentSync(p), intakeWarn: intakeAlertText(cs), error: state.error }, now: nowMs() });
}
// P74 M3：主機在租約自報 caps 含 ctx 才帶對話脈絡（舊主機看到多的欄位會拒收整封信）；工作留言、排隊中的工作串不帶
function hostCtxFor(item) {
  if (!hostCaps(cloud.snapshot).includes('ctx')) return null;
  const skip = new Set(state.ob.filter((x) => isWorkItem(x)).map((x) => x.id));
  return buildCtx(chatThreads(), String(item.payload?.content || ''), item.id, skip);
}
function cloudWaiting(item, replies = []) {
  if (item?.kind !== 'chat' || item.state !== 'sent') return '';
  return messageStatus(item, { current: currentPresence(), snapshot: cloud.snapshot, thread: { replies } });
}
// ---------- P69 快路徑（lib/fastpath.js）：金鑰與設定只放記憶體 ----------
// 【退場】11-08 a-hbem8n：電腦端已關（remote_config.json fastpath.enabled=false），這段只在 signal 說有開時才跑；11-22 後連電腦端一起刪。
// 遠端開著、在聊天分頁、前景時，讀一次 signal/fastpath.json（getSignalFile，帶 ETag；之後最多每 30 秒、或門鈴／長輪詢失敗時再讀）。
// 不加進每 1～2 秒的輪詢（pollTick）。有有效設定：送聊天時順便按門鈴；同時跑一條 GET /reply 長輪詢收電腦提早放的回覆。
// 遠端關了、讀到 off、過期、離開聊天頁、切到背景：清掉記憶體裡的金鑰、停長輪詢。signal 檔的內容不存進任何儲存空間。
const FP_SIGNAL_EVERY_MS = 30000;
const FP_FORCE_MIN_MS = 5000;
const fp = { cfg: null, lastRead: 0, reading: false, replies: new Map(), bell: null, poll: null, loop: null, sigKey: '' };
const fpCfg = () => (fp.cfg && configValid(fp.cfg, nowMs()) ? fp.cfg : null);
function isRemoteOnNow() {
  const d = state.data;
  if (!d) return false;
  return remoteOnFrom(readChatStatus(d.chatStatusText), remoteActive(derive().p, new Date()));
}
function fpWanted() {
  return !demo && !!state.client && !state.locked && state.tab === 'chat' && document.visibilityState === 'visible' && isRemoteOnNow();
}
function fpClear() {
  fp.cfg = null;
  fp.sigKey = '';
  fp.lastRead = 0; // 回到前景可以馬上重讀
  if (fp.loop) fp.loop.stop();
  try { if (state.client && typeof state.client.forget === 'function') state.client.forget(FASTPATH_SIGNAL_PATH, SIGNAL_BRANCH); } catch (e) { /* 只是清記憶體快取 */ }
}
function fpDiagInfo() {
  const c = fpCfg();
  return { configured: !!c, urlOk: !!c, expiresAt: c ? c.expiresAt : null, polling: !!(fp.loop && fp.loop.running()), bell: fp.bell, poll: fp.poll, replies: fp.replies.size };
}
function fpEnsureLoop() {
  if (!fp.loop) {
    fp.loop = createReplyLoop({
      getCfg: () => (fpWanted() ? fpCfg() : null),
      poll: (cfg, after, signal) => fpPollReplies(cfg, after, signal),
      onReplies: (rs) => {
        fp.poll = { ok: true, why: '', at: Date.now() };
        if (addFastReplies(fp.replies, rs)) { if (state.tab === 'chat') render(); refresh(true, true); } // 收到就先畫出來，再提早抓一次 Live.md（有正式回覆會換成 Live.md 的）
      },
      onFail: (why) => { if (!fp.poll || fp.poll.ok || fp.poll.why !== why) fp.poll = { ok: false, why, at: Date.now() }; fpSyncSignal(true); },
    });
  }
  fp.loop.start();
}
async function fpSyncSignal(force = false) {
  try {
    if (!fpWanted()) { if (fp.cfg || (fp.loop && fp.loop.running())) fpClear(); return; }
    const now = Date.now();
    if (fp.reading || now - fp.lastRead < (force ? FP_FORCE_MIN_MS : FP_SIGNAL_EVERY_MS)) { if (fpCfg() && !(fp.loop && fp.loop.running())) fpEnsureLoop(); return; }
    fp.reading = true;
    fp.lastRead = now;
    const gen = state.gen;
    let text = '';
    try { text = (await state.client.getSignalFile(FASTPATH_SIGNAL_PATH)).text || ''; } catch (e) { if (!fpCfg()) fpClear(); return; } // 讀不到：還沒過期就沿用，否則清掉
    if (gen !== state.gen || !fpWanted()) { fpClear(); return; }
    const sig = parseFastpathSignal(text, nowMs());
    if (!sig) { fpClear(); return; } // off、過期、格式不對
    const key = sig.url + '|' + sig.kid + '|' + sig.expiresAt;
    if (key !== fp.sigKey || !fpCfg()) {
      const cfg = await makeConfig(sig);
      if (!cfg) { fpClear(); return; }
      fp.cfg = cfg;
      fp.sigKey = key;
    }
    fpEnsureLoop();
  } catch (e) { /* 快路徑壞了不能影響本業：沒有設定就是走 GitHub */ } finally { fp.reading = false; }
}
function fpUpdate() { fpSyncSignal(false); }

// ---------- 輪詢（P62）：間隔由 lib/chatpoll.js 的 nextDelay 決定；聊天分頁只查兩個 ETag 網址（commits sha、signal 狀態檔），有變才 refresh ----------
let pollTimer = 0;
const pollBackoff = createPollBackoff();
let pollKey = '';
let lastHubPeek = ''; // 上次偷看雲端 view 的結果；額度不夠先不看時沿用（12-02 m-eaeoai3r）
let polling = false; // P70 N2 QC：同一時間只跑一個 pollTick（送出、切前景會重排，1 秒間隔下容易疊兩條）
// P74 刷新：只在五欄開關內使用。訊息身分只在記憶體，量測只存白名單欄位。
let burstUntil = 0, burstTimer = null, pushRefreshPending = false;
let burstReplies = new Set(), foregroundAt = document.hidden ? null : Date.now();
const activePushes = new Set();
let loadingHint = null; // {pushAt, hasRef, hintUntil}：只管「載入中」那行字，連查另外算（12-29 m-9bj86zoi）
const refreshSamples = loadRefreshTimings(ls);
const sampleReplies = new Map();
const replyIdentity = (t, r, ri) => 'r:' + (r.id || replyKey(t, ri));
const replyIdentities = () => new Set(chatThreads().flatMap((t) => (t.replies || []).map((r, i) => replyIdentity(t, r, i))));
// P74 回覆看不到（11-07 m-ola0f1nt）：記住哪些回覆真的出現在畫面上過。沒看過的：嘿嘿分頁有數字、長回覆自動展開、
// 掛在舊留言底下的在聊天最底加一行「嘿嘿 HH:MM 在『…』底下補了回覆」，點了跳過去。只存這支手機（最多 400 筆）
// 11-10 m-ifpzu9nl：每則回覆記兩個編號（來源編號＋穩定編號，lib/chatview.js replyStableKey），來源換了也認得；上限跟著加倍
const CHAT_SEEN_KEY = 'agent.chatseen', CHAT_SEEN_MAX = 800, CHAT_SEEN_VER_KEY = 'agent.chatseen.v', CHAT_SEEN_VER = '2';
const CHAT_SEEN_SK_KEY = 'agent.chatseen.sk', CHAT_SEEN_SK = '2'; // U-08：穩定編號改雜湊（s2:）；舊 s: 編號只在升級後第一次掃描時用來補新編號
const replyStable = (t, r) => replyStableKey(t, r);
const replyIsSeen = (t, r, ri) => replyWasSeen(chatSeenSet(), replyIdentity(t, r, ri), replyStable(t, r));
let chatLastThread = null; // 聊天頁最後一串（提示列重畫用）
const chatSeen = { set: null, fresh: false, saveT: 0, obsList: [] };
function chatSeenSet() {
  if (chatSeen.set) return chatSeen.set;
  let arr = null;
  try { arr = JSON.parse(lsGet(CHAT_SEEN_KEY) || 'null'); } catch (e) { arr = null; }
  chatSeen.set = new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
  chatSeen.fresh = !Array.isArray(arr); // 第一次用：現有回覆都當看過，不會一更新就冒出一堆
  // 換成穩定編號的第一次：舊紀錄只有來源編號，已經誤判成沒看過的那一批一次清掉（現有回覆都當看過），之後才準
  if (lsGet(CHAT_SEEN_VER_KEY) !== CHAT_SEEN_VER) { chatSeen.fresh = true; try { ls.setItem(CHAT_SEEN_VER_KEY, CHAT_SEEN_VER); } catch (e) { /* 存不了下次再清一次 */ } }
  return chatSeen.set;
}
function saveSeen() {
  clearTimeout(chatSeen.saveT);
  chatSeen.saveT = setTimeout(() => { try { ls.setItem(CHAT_SEEN_KEY, JSON.stringify([...chatSeenSet()].slice(-CHAT_SEEN_MAX))); } catch (e) { /* 存不了只影響下次的數字 */ } }, 400);
}
function markRepliesSeen(ids, paint = true) {
  const s = chatSeenSet();
  let n = 0;
  for (const id of ids) if (!s.has(id)) { s.delete(id); s.add(id); n++; }
  if (!n) return;
  saveSeen();
  if (paint) { try { paintFiveTabs(fiveOn()); } catch (e) { /* 數字畫不出來不影響聊天 */ } }
  if (paint) { try { refreshUnseenHints(); } catch (e) { /* 提示列下次重畫會更新 */ } }
}
const seenIdsOf = (x) => [x.id, x.sid].filter(Boolean);
// 最近 3 天的串裡還沒看過的回覆（舊到新）：{ t, r, ri, id }
function unseenReplies(now = new Date()) {
  if (!state.data || state.locked) return [];
  const s = chatSeenSet();
  const out = [];
  const migrate = lsGet(CHAT_SEEN_SK_KEY) !== CHAT_SEEN_SK;
  let added = false;
  for (const t of splitRecentThreads(chatThreads(now), now).recent) (t.replies || []).forEach((r, ri) => {
    const id = replyIdentity(t, r, ri), sid = replyStable(t, r);
    if (!replyWasSeen(s, id, sid) && migrate) {
      const lk = replyLegacyKey(t, r); // U-08 遷移：舊格式編號記過＝看過，補上新編號，不讓已看過的舊回覆全部跳回未看
      if (lk && s.has(lk) && sid) { s.add(sid); added = true; return; }
    }
    if (!replyWasSeen(s, id, sid)) out.push({ t, r, ri, id, sid });
    else if (sid && !s.has(sid)) { s.add(sid); added = true; } // 舊紀錄只有來源編號：順手補上穩定編號，之後來源換了也認得
  });
  if (migrate) { try { ls.setItem(CHAT_SEEN_SK_KEY, CHAT_SEEN_SK); } catch (e) { /* 存不了下次再遷一次 */ } }
  if (added) saveSeen(); // U-10：補了編號就存，不然只在記憶體、重開就掉
  if (chatSeen.fresh) { chatSeen.fresh = false; markRepliesSeen(out.flatMap(seenIdsOf), false); return []; }
  return out;
}
// 聊天頁畫完：沒看過的回覆一出現在畫面上（至少一半）就記成看過
function observeSeen() {
  for (const o of chatSeen.obsList) o.io.disconnect();
  chatSeen.obsList = [];
  if (!('IntersectionObserver' in self)) return;
  const s = chatSeenSet();
  const nodes = [...$('view').querySelectorAll('[data-rid]')].filter((n) => !replyWasSeen(s, n.getAttribute('data-rid'), n.getAttribute('data-sid')));
  if (!nodes.length) return;
  // 11-10 m-ifpzu9nl：原本要「一半以上出現在畫面」才算看過，比兩個螢幕高的長回覆永遠到不了一半 → 提示和數字清不掉。
  // 改成一半以上，或佔了螢幕四成以上（lib/chatview.js seenEnough）；門檻切細，長回覆捲過去也會觸發
  // 11-13 U-09：比視窗高很多的回覆，固定門檻到不了；每個節點依自己的高度算門檻（lib/chatview.js seenThresholds），一個節點一個 observer
  const onEnts = (ents) => {
    const ids = [];
    for (const e of ents) {
      if (!e.isIntersecting || document.hidden) continue;
      const vh = (e.rootBounds && e.rootBounds.height) || window.innerHeight || 0;
      if (!seenEnough(e.intersectionRatio, e.intersectionRect ? e.intersectionRect.height : 0, vh)) continue;
      ids.push(e.target.getAttribute('data-rid'), e.target.getAttribute('data-sid'));
      const o = chatSeen.obsList.find((x) => x.n === e.target); if (o) o.io.unobserve(e.target);
    }
    if (ids.filter(Boolean).length) markRepliesSeen(ids.filter(Boolean));
  };
  const vh0 = window.innerHeight || 0;
  for (const n of nodes) {
    const io = new IntersectionObserver(onEnts, { threshold: seenThresholds(n.getBoundingClientRect().height, vh0) });
    chatSeen.obsList.push({ n, io });
    io.observe(n);
  }
}
// 跳到某則回覆：在收起來的段落裡就先展開，再捲過去、閃一下
function jumpToReply(x) {
  const all = chatThreads();
  const { recent } = splitRecentThreads(all, new Date());
  const ti = recent.findIndex((t) => (t.replies || []).some((r, ri) => replyIdentity(t, r, ri) === x.id));
  if (ti >= 0 && !chatShowAll()) { const need = recent.length - ti; if (need > (state.chatShow || CHAT_PAGE)) state.chatShow = need; }
  const key = replyKey(x.t, x.ri);
  state.expanded.add(key); state.expanded.delete('!' + key);
  state.newReply = false;
  render();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const el = [...$('view').querySelectorAll('[data-rid]')].find((n) => n.getAttribute('data-rid') === x.id);
    markRepliesSeen(seenIdsOf(x)); // 點了就算看過（找不到那則也一樣，不然這行提示永遠清不掉）
    // 11-12 m-xak70t02：找不到那則就明講，不要捲到別的地方讓人以為就是這則
    if (!el) { toast('找不到那則回覆（可能超過 3 天或已收起來），往上捲或按「載入更早的對話」'); return; }
    el.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
    el.classList.add('kb-flash'); setTimeout(() => el.classList.remove('kb-flash'), 1400);
  }));
}
// 聊天最底的提示：沒看過、而且不在最後一串的回覆（掛在舊留言底下，新回覆會出現在畫面中間）
const threadKey = (t) => (t ? t.id || t.rid || replyKey(t, -1) : '');
function unseenHintRows(lastThread) {
  chatLastThread = lastThread;
  const lk = threadKey(lastThread);
  const list = unseenReplies().filter((x) => threadKey(x.t) !== lk);
  if (!list.length) return null;
  const snip = (t) => hintPlace(t, new Date()); // 11-12 m-xak70t02：不是今天的留言加日期；看不出是哪則就寫「前面」，不猜
  const rows = list.slice(-3).reverse().map((x) => h('button', { class: 'unseenhint', type: 'button', onclick: () => jumpToReply(x) },
    h('span', { text: AGENT_NAME + ' ' + (x.r.label || x.r.time || '') + ' 在' + snip(x.t) + '補了回覆' }), h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' })));
  // 11-10 m-ifpzu9nl：一鍵清掉（不想一則一則點的時候）
  const clear = h('button', { class: 'unseenclear', type: 'button', text: '都看過了，收起來', onclick: () => markRepliesSeen(unseenReplies().flatMap(seenIdsOf)) });
  return h('div', { class: 'unseenhints', role: 'status' }, list.length > 3 ? h('div', { class: 'hint', text: '還有 ' + (list.length - 3) + ' 則沒看過的回覆在更前面' }) : null, ...rows, clear);
}
// 記成看過之後，馬上把聊天最底的提示列換成最新的（原本要等下一次整頁重畫，看完回來提示還在）
function refreshUnseenHints() {
  if (state.tab !== 'chat') return;
  const view = $('view');
  const old = view && view.querySelector('.unseenhints');
  if (!old) return;
  const next = unseenHintRows(chatLastThread);
  if (next) old.replaceWith(next); else old.remove();
}
const burstOn = () => fiveOn() && burstUntil > Date.now();
const newestReplyAt = () => chatThreads().reduce((n, t) => (t.replies || []).reduce((m, r) => Math.max(m, r.atMs || 0), n), 0);
const loadingHintOn = () => burstOn() && !!loadingHint && replyHintOn({ ...loadingHint, newestReplyAt: newestReplyAt(), now: Date.now() });
// 不用等整頁重畫：提示不成立就直接拿掉那行（連查結束、但內容沒變時不會重畫，原本會一直留著）
function dropLoadingHint() {
  if (!loadingHintOn()) document.querySelector('.reply-loading')?.remove();
}
function saveRefreshSamples() {
  try { ls.setItem(REFRESH_TIMINGS_KEY, JSON.stringify(refreshTimings(refreshSamples))); } catch { /* 診斷不擋聊天 */ }
}
function endReplyBurst() {
  burstUntil = 0;
  loadingHint = null;
  activePushes.clear();
  clearTimeout(burstTimer);
}
function receiveReplyPush(value, ref = '') {
  if (!fiveOn()) return;
  const pushAt = validPushAt(value);
  // REFRESH 與 GOTO 是同一個通知，不重開已完成的連查。
  const existing = pushAt ? refreshSamples.find((s) => s.pushAt === pushAt) : null;
  if (existing && (existing.dataAt || burstOn())) return;
  if (pushAt && !existing) {
    refreshSamples.push({ pushAt, foregroundAt: document.hidden ? null : foregroundAt, dataAt: null, domAt: null, visible: !document.hidden, tab: state.tab });
    refreshSamples.splice(0, Math.max(0, refreshSamples.length - 20));
    for (const key of sampleReplies.keys()) if (!refreshSamples.some((s) => s.pushAt === key)) sampleReplies.delete(key);
    saveRefreshSamples();
  }
  if (existing && !document.hidden) { existing.foregroundAt = foregroundAt; saveRefreshSamples(); }
  if (!burstOn()) activePushes.clear();
  if (pushAt) activePushes.add(pushAt);
  burstReplies = state.data ? replyIdentities() : null; // 冷啟動無快取：第一輪只能建立基準，不能把舊回覆量成新回覆
  burstUntil = Date.now() + BURST_WINDOW_MS;
  loadingHint = { pushAt: pushAt || Date.now(), hasRef: typeof ref === 'string' && ref.startsWith('m-'), hintUntil: Date.now() + LOADING_HINT_MS };
  setTimeout(dropLoadingHint, LOADING_HINT_MS + 50);
  clearTimeout(burstTimer);
  burstTimer = setTimeout(() => { endReplyBurst(); if (!document.hidden) render(); if (!demo) schedulePoll(); }, BURST_WINDOW_MS);
  if (!document.hidden) render();
  if (!demo) schedulePoll();
}
function observeReplyData() {
  if (!burstOn()) return;
  if (burstReplies === null) { burstReplies = replyIdentities(); return; }
  const added = new Set([...replyIdentities()].filter((k) => !burstReplies.has(k)));
  if (!added.size) return;
  const now = Date.now();
  for (const s of refreshSamples) if (activePushes.has(s.pushAt) && !s.dataAt && s.pushAt <= now) {
    s.dataAt = now; s.visible = !document.hidden; s.tab = state.tab;
    sampleReplies.set(s.pushAt, added);
  }
  saveRefreshSamples();
  endReplyBurst();
  if (!demo) schedulePoll();
}
async function pollTick(light = false) {
  const c = state.client;
  if (!c || state.locked || (state.tab === 'settings' && !burstOn() && !light) || document.visibilityState !== 'visible') return;
  if (polling) return;
  polling = true;
  try {
    if ((!light && !burstOn() && state.tab !== 'chat') || !c.headSha) { await refresh(true); return; }
    try {
      // P74：json 模式（本機沒選 live）另外看 view.json 與遠端 config 的 ETag（沒變回 304，不扣 rate limit）；view 只發佈在 signal 分支，main 的 commit 不會動
      const hubSrc = hubLocal() !== 'live' ? appSource(c) : null;
      // missing 的檔 5 分鐘內不再查。12-02 m-eaeoai3r：雲端這一分鐘的讀取額度剩不到保留量，就先不偷看雲端 view
      // （沿用上次結果＝不觸發重新整理），額度留給真正的重新整理
      const peek = (name) => (hubGate.skip(name) ? 'missing' : name === 'hub_view' && !cloudPeekAllowed(cloudSource()) ? lastHubPeek
        : hubSrc.read(name).then((r) => { hubGate.note(name, !!(r.missing || !r.text)); return r.sha || r.updatedAt || (r.missing ? 'missing' : r.text || ''); }, () => 'err')
          .then((v) => { if (name === 'hub_view') lastHubPeek = v; return v; }));
      const [h, sg, hv, hc] = await Promise.all([c.headSha(), c.getSignalFile(SIGNAL_STATUS_FILE), hubSrc ? peek('hub_view') : '', hubSrc ? peek('hub_config') : '']);
      const key = h.sha + '|' + (sg.sha || '') + '|' + hv + '|' + hc;
      // P70 N2 QC：別的 refresh 正在跑時 refresh 會直接跳過，這時不能先記 pollKey，不然這次的變化（例如第二段回覆）要等下一個 commit 才看得到
      if (key !== pollKey && !state.loading) { pollKey = key; await refresh(true); }
    } catch (e) { await refresh(true); }
  } finally { polling = false; }
}
// 回覆變多就記下「剛收到回覆」（只放記憶體）；雲端／快路徑回覆不一定會改 hubText。
let replySeen = { live: null, n: -1 };
function trackReplies() {
  const d = state.data;
  const rk = d ? [d.hubMode === 'json' ? 'h' + d.hubText : d.live, cloud.replies.size, fp.replies.size].join('|') : null;
  if (!d || replySeen.live === rk) return;
  const n = replyIdentities().size;
  if (replySeen.n >= 0 && n > replySeen.n) state.lastReplySeenAt = Date.now();
  replySeen = { live: rk, n };
}
function schedulePoll() {
  clearTimeout(pollTimer);
  const d = state.data;
  try { trackReplies(); } catch (e) { /* 保底而已，不能影響輪詢 */ }
  const cs = d ? readChatStatus(d.chatStatusText) : null;
  const rows = mineRows();
  const rAt = latestReplyAt(rows, cs, Date.now()); // replied_at 是電腦時鐘；換回手機時鐘再跟 Date.now() 比（P70 N2 QC）
  const lastReplyAt = Math.max(rAt ? rAt - clockSkewMs() : 0, state.lastReplySeenAt || 0);
  // 重置鍵用原始 replied_at：手機時鐘偏差超過 2 分鐘時 clockSkewMs() 每次 GitHub 回應都會微調，用校正後的值會每輪誤重置、卡在 1 秒
  pollBackoff.observe([state.lastChatSendAt || 0, rAt || 0, state.lastReplySeenAt || 0, cloud.replies.size].join('|'));
  const delay = nextDelay({
    tab: state.tab, visible: document.visibilityState === 'visible', lastSendAt: state.lastChatSendAt || 0,
    burstUntil: fiveOn() ? burstUntil : 0,
    pending: latestPendingChatAt(rows),
    lastReplyAt, backoffStep: pollBackoff.step(),
    remoteOn: remoteOnFrom(cs, d ? remoteActive(derive().p, new Date()) : false),
    rateRemaining: state.client && state.client.rateRemaining ? state.client.rateRemaining() : null, now: Date.now(),
  });
  pollTimer = setTimeout(async () => { pollBackoff.advance(); await pollTick(); schedulePoll(); }, delay == null ? 60000 : delay);
}

const wantRecords = () => !!state.data && (!state.data.records || state.recDirty || state.tab === 'record' || state.tab === 'mine');

async function refresh(silent = false, force = false, source = '') {
  if (state.client && !state.locked) flushOutbox(); // 手動重新整理、60 秒輪詢、切回前景、online、啟動、解鎖後都會經過這裡：順便把排隊中的寫入再送一次
  if (state.loading || !state.client || state.locked) {
    if (fiveOn() && state.loading && source === 'push') pushRefreshPending = true;
    return;
  }
  if (!silent || force) hubGate.reset(); // 使用者按重新整理、切回前景：馬上重查 view／config（不等 5 分鐘）
  state.loading = true;
  const btn = $('btn-refresh');
  btn.disabled = true;
  btn.classList.add('spin');
  if (!state.data && !isTyping()) render(); // 第一次載入：先顯示「正在讀資料」，不要停在「請按重新整理」（那時按鈕是灰的）
  const hadProblem = !!(state.error || state.offline);
  let changed = true;
  try {
    changed = await fetchAll();
    loadDocIndex().then((c) => { openPendingDoc(); if (c && !isTyping()) render(); }).catch(() => {}); // 文件連結索引：不擋重新整理
    if (fiveOn()) observeReplyData();
    diagNote('refresh', { lastOk: Date.now(), lastErr: '' });
    if (wantRecords()) { try { if (await fetchRecords()) changed = true; } catch (e) { /* 紀錄檔抓不到不影響其他頁 */ } }
    purgeHandled(); // 已處理超過 30 天的寫入紀錄自動移除
    settleStuckAnswers(); // 12-05：電腦早就收到同一個答案、晚到那筆卡在「沒送出」的，自動改成已送出
    reviveJournals(); // 12-17：那天已收錄而送不出去的日記，自動重送一次（改成對話留言送給嘿嘿）
  } catch (e) {
    diagNote('refresh', { lastErr: diagErrText(e) });
    if (e instanceof GitHubError) {
      state.error = errMsg(e);
      state.offline = false;
    } else {
      state.offline = true;
      state.error = '';
    }
    if (!silent) toast(errMsg(e), true);
  } finally {
    if (!silent && !state.error && !state.offline && state.data) { const pc = latestPcPush(state.data.commits || [], new Date()); toast('已拉到最新' + (pc ? '（電腦 ' + pc.hhmm + ' 同步）' : '')); }
    state.loading = false;
    btn.disabled = false;
    btn.classList.remove('spin');
    dropLoadingHint();
    if (burstOn() && !demo) schedulePoll(); // 本輪若讀到低額度，立刻用新餘額重排退避
    if (fiveOn() && pushRefreshPending && !document.hidden) {
      pushRefreshPending = false;
      queueMicrotask(() => { if (document.hidden) pushRefreshPending = true; else refresh(true, true, 'push-followup'); });
    }
    if (!silent) { try { sendDiag('refresh').catch(() => {}); } catch (e) { /* 診斷不能影響重新整理 */ } }
  }
  // 自動輪詢且資料沒變、前後都沒有錯誤：只更新標題列與徽章，不重建整頁（首頁有「N 分鐘前」、健康頁有額度時間，照舊重畫）
  // 日期換了、或從背景切回來（force）一律整頁重畫：跨日的「今天／N 天後」不能留著舊畫面
  if (cloud.refreshNeeded) { cloud.refreshNeeded = false; refresh(true, true); }
  if (silent && !force && !changed && !hadProblem && !state.error && !state.offline && state.tab !== 'home' && state.tab !== 'health' && state.lastDrawDay === dayKey()) { renderChrome(); return; }
  render();
}

// ---------- 畫面 ----------
const mmddhhmm = (ms) => { const d = new Date(ms); const p2 = (n) => String(n).padStart(2, '0'); return p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); };
const dayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
function isTyping() {
  const a = document.activeElement;
  // 游標在輸入框裡（不管有沒有字）就延後重畫，否則自動重新整理會把焦點和鍵盤收掉；blur 後照舊補畫
  return !!a && $('view').contains(a) && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT' || a.tagName === 'SELECT');
}

function render() {
  try { workStatus(); } catch (e) { /* 啟動早期還沒準備好：下一次 render 再設 */ } // a-tq57u1：每次畫之前先把遮罩字眼與顯示模式設好（聊天頁也要用）
  renderSos(); // 即使打字、鎖定或沒有資料，也先更新求救畫面。
  if (!demo && (state.locked || !state.client) && cloud.source) cloudClear();
  renderChrome();
  if (state.tab !== 'settings' && !state.locked && isTyping()) {
    state.pending = true;
      if (fiveOn() && state.tab === 'chat' && document.activeElement === document.querySelector('#chatbar .chatrow textarea') && state.data) renderChatMessages();
      if (state.tab === 'chat') updateUploadComposer($('chatbar'));
    return;
  }
  state.pending = false;
  const view = $('view');
  // A7：重畫前記下「是否在底部附近」與上一次的回覆數，重畫後有新回覆才決定要捲到底還是出「↓ 新回覆」
  const wasNear = state.tab === 'chat' && nearBottom();
  const prevReplies = state.chatReplyCount;
  let node;
  if (state.locked) node = viewLock();
  else if (state.tab === 'settings') node = viewSettings();
  else if (!state.data) node = emptyNoData();
  else {
    try {
      const live = derive().p;
      node = { home: viewHome, record: viewRecord, chat: viewChat, tasks: viewTasks, projects: viewProjects, todo: fiveOn() ? viewTodoV75 : viewTodo, notices: viewNotices, more: viewMore, feed: viewFeed, health: viewHealth, mine: viewMine, review: viewReview, reports: viewReports }[state.tab](live);
    } catch (e) {
      // 任何一頁的資料格式出問題，只影響那一頁，不能讓整個 App 空白
      node = h('div', { class: 'empty', text: '這一頁讀不出來（資料格式可能被改了）：' + (e && e.message ? e.message : e) });
    }
  }
  view.replaceChildren(node);
  if (fiveOn() && state.tab === 'chat') finishChatMessages();
  try { updateRemoteChip(); } catch (e) { /* 膠囊壞了不影響頁面 */ }
  if (state.pendingRef && state.data && !state.locked) applyPendingRef();
  state.lastDrawDay = dayKey();
  if (state.tab === 'chat') {
    if (!state.locked && state.data && prevReplies != null && state.chatReplyCount > prevReplies) {
      if (wasNear) { state.newReply = false; scrollBottom(); } else state.newReply = true;
    }
    const bar = $('chatbar');
    if (bar && state.newReply && !bar.querySelector('.newpill')) bar.prepend(newPill());
    fitChatBar();
    observeSeen();
  }
  if (!demo) fpUpdate(); // P69：進聊天頁、遠端狀態改變時順便檢查快路徑（內部有 30 秒節流、不在聊天頁會停掉）
}

const nearBottom = () => innerHeight + scrollY >= document.body.scrollHeight - 120;
const paintedBubbles = new Set();
let bubblesInitialized = false;
function finishChatMessages() {
  const nodes = [...$('view').querySelectorAll('[data-bubble-key]')];
  const visibleKeys = new Set();
  for (const node of nodes) {
    const key = node.getAttribute('data-bubble-key');
    if (bubblesInitialized && !paintedBubbles.has(key) && !reduceMotion()) {
      node.classList.add('reply-enter');
      node.addEventListener('animationend', () => node.classList.remove('reply-enter'), { once: true });
    }
    paintedBubbles.add(key);
    if (!node.closest('details:not([open])')) visibleKeys.add(key);
  }
  if (nodes.length) bubblesInitialized = true;
  if (document.hidden) return;
  let measured = false;
  for (const s of refreshSamples) {
    const keys = sampleReplies.get(s.pushAt);
    if (s.dataAt && !s.domAt && keys && [...keys].some((k) => visibleKeys.has(k))) {
      s.domAt = Date.now(); s.visible = true; s.tab = state.tab; measured = true;
      sampleReplies.delete(s.pushAt);
    }
  }
  if (measured) { saveRefreshSamples(); try { sendDiag('chat-refresh').catch(() => {}); } catch { /* 診斷不擋訊息 */ } }
}
function renderChatMessages() {
  const page = document.querySelector('#view .chatpage'), bar = $('chatbar');
  if (!page || !bar) return;
  const wasNear = nearBottom(), prev = state.chatReplyCount;
  // 傳入現有輸入列供訊息動作使用；不可把 bar 移到離線 DOM，否則會中斷組字與焦點。
  const next = viewChat(derive().p, { bar, ta: bar.querySelector('textarea') });
  for (const child of [...page.children]) if (child !== bar) child.remove();
  for (const child of [...next.children]) page.insertBefore(child, bar);
  if (prev != null && state.chatReplyCount > prev) {
    if (wasNear) { state.newReply = false; scrollBottom(); } else state.newReply = true;
  }
  if (state.newReply && !bar.querySelector('.newpill')) bar.prepend(newPill());
  if (!state.newReply) bar.querySelector('.newpill')?.remove();
  finishChatMessages();
  fitChatBar();
  observeSeen();
}
function newPill() {
  return h('button', { class: 'newpill', type: 'button', text: '↓ 新回覆', onclick: () => {
    const all = chatThreads(); const last = all[all.length - 1];
    const away = unseenReplies().filter((x) => threadKey(x.t) !== threadKey(last)); // m-ola0f1nt：新回覆掛在舊留言底下時跳到那則，不是捲到最底
    if (away.length) { jumpToReply(away[0]); return; }
    state.newReply = false; scrollBottom(); render();
  } });
}

function renderChrome() {
  $('title').textContent = state.locked ? '已鎖定' : state.tab === 'todo' && fiveOn() ? '問答' : state.tab === 'review' && review.path === CONSENSUS_PATH ? '當前共識' : TITLES[state.tab];
  // 次要頁（待我／動態／健康／設定／更多）：底部導覽沒有高亮，標題列左邊出現「‹ 返回」
  const secondary = (MORE_PAGES.includes(state.tab) && !mainTabs().includes(state.tab)) || (state.tab === 'tasks' && fiveOn()); // 五欄版：任務頁不在底欄，當次要頁（有返回鍵、底欄不高亮）
  for (const b of document.querySelectorAll('#tabs button')) {
    const on = b.dataset.tab === state.tab && !state.locked && !secondary;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  $('tabs').classList.toggle('inchat', state.tab === 'chat');
  document.body.classList.toggle('tab-chat', state.tab === 'chat' && !state.locked);
  $('btn-back').hidden = !(secondary && state.client && !state.locked);
  $('btn-more').classList.toggle('on', state.tab === 'settings' || state.tab === 'more'); // 11-28：右上角是設定齒輪
  const upd = $('updated');
  let text = '';
  let stale = false;
  let updatedText = '';
  let todoBadge = 0; // 底部「問題」徽章＝重要題數（跟首頁同一個定義；已存手機、排隊中的不算）
  const tbtn = tabLastBtn(); // 最右邊那顆（關著＝任務；五欄版換成通知，paintFiveTabs 負責）
  const tb = tbtn.querySelector('.lbl');
  for (const old of tb.querySelectorAll('.count')) old.remove();
  tbtn.setAttribute('aria-label', '任務');
  if (state.data && !state.locked) {
    const live = derive().p;
    text = formatUpdated(live.updated); // MM-DD HH:MM
    stale = isStale(live.updated, new Date()) && remoteActive(live, new Date()); // 只有 ⚡ 即時模式（📡 開著而且沒過期）下 Live.md 超過 45 分鐘沒更新才算異常
    updatedText = text;
    const n = taskAttention(); // 等我的任務＋待驗收的任務（任務頁分頁籤上的數字）
    if (n && !fiveOn()) { tb.append(h('span', { class: 'count', text: String(n) })); tbtn.setAttribute('aria-label', '任務，' + n + ' 件需要你'); }
    todoBadge = getReminders().importantQids.length;
  }
  upd.textContent = state.tab === 'home' ? '' : text; // 首頁的狀態列已經有時間
  upd.removeAttribute('title');
  if (state.tab === 'home' && state.client && !state.locked && isThrottleBanner(cloud.via)) { // 12-01：節流改小點，不佔版面
    upd.textContent = '●'; upd.title = fallbackBannerText(cloud.via); upd.setAttribute('aria-label', fallbackBannerText(cloud.via));
  }
  const qbtn = document.querySelector('#tabs button[data-tab="todo"]');
  const qlbl = qbtn.querySelector('.lbl');
  for (const old of qlbl.querySelectorAll('.count')) old.remove();
  if (todoBadge) qlbl.append(h('span', { class: 'count', text: String(todoBadge) }));
  qbtn.setAttribute('aria-label', todoBadge ? '問題，' + todoBadge + ' 題重要' : '問題');
  $('btn-more').setAttribute('aria-label', '設定');
  const bn = $('banner');
  const staleMsg = '⚠ 資料可能過期（最後更新 ' + updatedText + '，超過 ' + STALE_MINUTES + ' 分鐘）';
  if (state.tab === 'home' && state.data && !state.locked && (state.error || state.offline)) {
    bn.hidden = true; // 首頁有資料時，錯誤與離線由狀態列說明，不講兩次
  } else if (state.error) {
    bn.hidden = false; bn.className = 'banner err'; bn.textContent = state.error;
  } else if (state.offline && state.data) {
    bn.hidden = false; bn.className = 'banner'; bn.textContent = '離線，資料時間 ' + dayTime(state.data.fetchedAt, new Date()) + (stale ? '｜' + staleMsg : '');
  } else if (state.client && !state.locked && fallbackBannerText(cloud.via) && !(state.tab === 'home' && isThrottleBanner(cloud.via))) { // 11-26 o-hscpqs：退回 GitHub 備援要講（首頁也講）
    bn.hidden = false; bn.className = 'banner warn fallback-banner'; bn.textContent = fallbackBannerText(cloud.via) + (stale ? '｜' + staleMsg : '');
  } else if (stale && state.tab !== 'home') { // 首頁的狀態列已經在講，不重複
    bn.hidden = false; bn.className = 'banner stale'; bn.textContent = staleMsg;
  } else bn.hidden = true;
  syncKanbanAbove();
  document.body.classList.toggle('five', fiveOn());
  document.body.classList.toggle('kanban', kanbanOn());
  document.body.classList.toggle('kanban-home-on', kanbanOn() && state.tab === 'home' && !state.locked);
  paintFiveTabs(fiveOn()); // 關著時只做「要是換過就換回來」，不動任何東西
  updatePill();
}

// 額度卡：數字旁標「HH:MM 的數字」；超過 60 分鐘醒目提示；重置時間已過就標「已重置」，舊數字變淡（lib/quota.js）
function quotaRow(r, stale, dateText = '', atMs = null) {
  const pct = r.pct;
  const cls = r.reset ? 'old' : sevOf(pct);
  const fill = h('div', { class: 'fill' });
  fill.style.width = Math.max(0, Math.min(100, pct || 0)) + '%';
  return h('div', { class: 'qrow ' + cls + (stale ? ' stale' : '') },
    h('div', { class: 'qhead' }, h('span', { class: 'qname', text: DISPLAY_NAME[r.name] || r.name }), h('span', { class: 'qpct', text: pct == null ? '—' : pct + '%' }),
      !r.reset && sevOf(pct) ? h('span', { class: 'qsev', text: (sevOf(pct) === 'bad' ? '⛔ ' : '⚠ ') + SEV_TEXT[sevOf(pct)] }) : null),
    h('div', { class: 'bar' }, fill),
    h('div', { class: 'qnote' + (dateText ? ' muted' : ''), text: (dateText && r.note ? dateText + ' ' : '') + (shortNote(r.name, r.note, new Date(), atMs ? new Date(atMs) : null) || (pct == null ? '讀不到這項數字' : '')) }),
    r.reset ? h('div', { class: 'qreset', text: '⟳ 已重置（數字是重置前的）' }) : null);
}

// v4.2：Live.md 額度與電腦狀態檔（mobile/state.json）的額度取較新的；超過 3 小時改次要文字色並提示
const quotaOf = (p) => { const pc = pcState(); return quotaBest(p.quota, new Date(), p.updated, pc ? pc.quota : null); };
// 公司額度沿用原來源；雲端用量只讀已驗證解密的主機快照。
// 12-17 m-3wkyjzjf：拿不到數字時帶原因代碼（沒金鑰包／雲端沒連上／快照裡的 host_usage_why），首頁與額度表照實寫
const hostUsageOf = () => hostUsageView(demo || workerPack ? cloud.snapshot?.host_usage : null, undefined,
  demo ? '' : !workerPack ? 'no_pack' : !cloud.snapshot ? 'no_cloud' : cloud.snapshot.host_usage_why || '');
const quotaAName = () => { const pc = pcState(); return (pc && pc.quotaLabel) || '公司'; };
// 五欄版頂端的額度要「原始數字＋讀取時間」（過時、已重置自己判斷）。形狀 {h5,h5ResetMs,d7,d7ResetMs,readMs}
const fiveQuotaA = (p) => {
  const v = quotaOf(p);
  const pc = pcState();
  if (v.source === 'pc' && pc && pc.quota) return pc.quota;
  const [five, weekly] = v.rows; // Live.md 來源：只有「已重置」旗標，沒有重置時刻（0＝已過）
  return v.atMs == null ? null : { h5: five.pct, h5ResetMs: five.reset ? 0 : null, d7: weekly.pct, d7ResetMs: weekly.reset ? 0 : null, readMs: v.atMs };
};
function hostUsageRow(u = hostUsageOf()) {
  return h('div', { class: 'qlrow rt' + (u.old ? ' qidle' : '') },
    h('span', { class: 'qlwho', text: u.label }),
    h('span', { class: 'qlv' + (u.sev ? ' ' + u.sev : '') + (u.old ? ' dim' : '') },
      h('b', { text: u.amount }), u.reset ? h('span', { text: '・' + u.reset }) : null,
      u.sev ? h('span', { class: 'qlsev', text: SEV_TEXT[u.sev] }) : null),
    u.old && u.readText ? h('small', { class: 'muted', text: u.readText }) : null,
    u.why ? h('small', { class: 'muted qlwhy', text: u.why }) : null);
}
function hostUsageDetails() {
  const u = hostUsageOf();
  return h('div', { class: 'host-usage' },
    hostUsageRow(u),
    u.period ? h('div', { class: 'hint', text: '本期：' + u.period }) : null,
    u.calls != null ? h('div', { class: 'hint', text: '本期 ' + u.calls + ' 則；已用 ' + u.amount.replace('／', '，上限 US$') }) : null,
    u.updated ? h('div', { class: 'hint', text: '更新時間：' + u.updated }) : null);
}
const quotaNext = (v) => (v.old ? h('div', { class: 'qnext', text: '電腦下次推送時更新' }) : null);
// 11-29：首頁額度那行點開的完整額度表（底部面板）。每列：名稱｜用了多少＋讀取時間｜幾點重置／到期；讀不到照樣列出，過時變淡
function quotaSheetEl(p) {
  const close = () => { state.qSheet = false; render(); };
  const rows = quotaSheet({ view: quotaOf(p), extra: p.quotaExtra || {}, host: hostUsageOf(), now: new Date() });
  // 11-30 排版：三欄固定對齊「名稱｜用量｜重置時間」；讀取時間與備註收進第三欄下方小字，窄螢幕不擠
  const rowEl = (r) => h('div', { class: 'qsrow' + (r.stale ? ' stale' : '') + (r.missing ? ' missing' : ''), role: 'row' },
    h('div', { class: 'qsname', role: 'rowheader', text: r.name }),
    h('div', { class: 'qsused', role: 'cell' },
      h('b', { class: r.tone || null, text: r.used }), r.tone ? h('span', { class: 'qssev', text: SEV_TEXT[r.tone] }) : null),
    h('div', { class: 'qsreset', role: 'cell' },
      h('span', { class: 'qsrt', text: r.reset || '—' }),
      r.note ? h('small', { class: 'qsnote', text: r.note }) : null,
      r.at ? h('small', { class: 'qsat', text: r.at + ' 讀取' + (r.stale ? '・過時' : '') }) : null));
  const sheet = h('div', { class: 'rsheet qsheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': '完整額度表' },
    h('div', { class: 'rsheethead' }, h('div', { class: 'rsheettitle', text: '額度' }), h('button', { class: 'btn ghost rsheetclose', type: 'button', text: '✕', 'aria-label': '關閉', onclick: close })),
    h('div', { class: 'rsheetbody' },
      ...QUOTA_GROUPS.map((g) => ({ g, rs: rows.filter((r) => r.group === g.key) })).filter((x) => x.rs.length).map(({ g, rs }) =>
        h('section', { class: 'qsgroup qsg-' + g.key, 'aria-label': g.title + ' 額度' },
          h('h3', { class: 'qsgtitle', text: g.title }),
          h('div', { class: 'qstable', role: 'table', 'aria-label': g.title + ' 額度表' }, ...rs.map(rowEl)))),
      h('div', { class: 'hint qshint', text: '讀取超過 60 分鐘的數字變淡。' })));
  return h('div', { class: 'qsheethost' }, h('div', { class: 'rsheetbg', 'aria-hidden': 'true', onclick: close }), sheet);
}

function quotaCard(p, title) {
  const v = quotaOf(p);
  const card = h('section', { class: 'card quota' + (v.stale ? ' stale' : '') + (v.old ? ' qold' : '') },
    h('h2', { text: title + (v.label ? '｜' + v.label + (v.ageText ? '（' + v.ageText + '）' : '') : '') }));
  if (v.stale) card.append(h('div', { class: 'qstale', text: v.liveFresh ? '⚠ 額度數字還沒更新（Live.md 其他內容是新的）' : '⚠ 數字可能已過時（電腦沒在更新）' }));
  if (!v.readAt) card.append(h('div', { class: 'hint', text: '讀不到「數字讀取時間」，無法判斷新舊' }));
  for (const r of v.rows) card.append(quotaRow(r, v.stale, v.dateText, v.atMs));
  if (v.old) card.append(quotaNext(v));
  card.insertBefore(h('div', { class: 'qwho', text: quotaAName() }), card.children[1] || null);
  card.append(h('div', { class: 'qsep' }), hostUsageDetails());
  return card;
}

// ---------- 1. 首頁（新設計，見 lib/home.js 與 docs/v3_UIUX檢視與優化方向.md 第 1 節） ----------
const dash = (s) => (s && String(s).trim() ? s : MISSING);

// 目前的 Agent 狀態（首頁與任務頁共用）
// pending 一律傳 0：狀態列只講 Agent 與同步，「等你」由重要提醒負責
function curStatus(p) {
  const now = new Date();
  const health = readHealth((state.data && state.data.healthText) || '', now);
  return agentStatus({ now, updated: p.updated, error: state.error, offline: state.offline, health, running: runningNow(p), pending: 0, remote: remoteActive(p, now) });
}

// 任務清單（含 T 編號與狀態）。T 編號第一次配出來就存起來（只存雜湊與數字）
let taskMemo = { sig: '', val: null };
function taskInfo() {
  if (!state.data) return { tasks: [], notes: [] };
  const { p, cards } = derive();
  const answered = new Set(cards.filter((c) => cst(c) !== 'open').map((c) => c.qid));
  const waitLocal = curStatus(p).key === 'wait-local';
  const knownPids = allProjects(state.data.project || '').filter((x) => x.pid && !x.closed).map((x) => x.pid);
  const sig = [state.data.task, [...answered].join(','), state.accepted.size, waitLocal, JSON.stringify(state.tnum), knownPids.join(',')].join('\u0001');
  if (taskMemo.sig === sig) return taskMemo.val;
  const r = parseTasks(state.data.task || '', { answered, accepted: state.accepted, waitLocal, tnum: state.tnum, knownPids });
  if (r.tnumChanged) { state.tnum = r.tnum; saveTnum(ls, r.tnum); }
  // 升格請求只在任務還是「等我」時有意義：任務離開 waiting（升格完成、結案、被改狀態）就清掉那筆
  for (const t of r.tasks) if (PROMOTE_CLEAR_STATES.includes(t.state) && state.promoteReq[t.key] != null) state.promoteReq = removePromoteReq(ls, t.key);
  const sig2 = [state.data.task, [...answered].join(','), state.accepted.size, waitLocal, JSON.stringify(state.tnum), knownPids.join(',')].join('\u0001');
  taskMemo = { sig: sig2, val: r };
  return r;
}

function taskAttention() {
  return taskInfo().tasks.filter((t) => t.tag !== 'remind' && (t.state === 'waiting' || t.state === 'review')).length;
}

const blurActive = () => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); };

// ---------- 寫入紀錄（outbox，v4 M3）：每一筆寫入先存手機、再送；規則在 lib/outbox.js ----------
const FILE_KEY = { questions: 'questions', task: 'task', live: 'live' };
const isOffline = () => state.offline || (typeof navigator !== 'undefined' && navigator.onLine === false);
// 存檔前先跟 storage 合併；容量不足可清可重抓的快取，但有完成快答時保留，避免答案消失。
const freeCacheSpace = () => { if (!demo && !cachedCloudReplies(state.data).size) { localStorage.removeItem(CACHE_KEY); clearCache(localStorage); } };
// v4.3.1：合併＋存檔在 lib/outbox.js 的 syncOutbox（含刪除墓碑 agent.outbox.del 與每筆的 rev），這裡只接線
const mergeFromStorage = () => { state.ob = syncOutbox(ls, state.ob, { deleted: state.obDeleted, persist: false }).list; };
function obChanged() {
  const r = syncOutbox(ls, state.ob, { deleted: state.obDeleted, freeSpace: freeCacheSpace });
  state.ob = r.list;
  const ok = r.ok;
  const was = state.obUnsaved;
  state.obUnsaved = !ok;
  state.obRev++;
  if (!ok) toast(UNSAVED_MSG, true, true);
  else if (was && toastSticky) { $('toast').hidden = true; toastSticky = false; }
}
// 刪掉的編號：記在本分頁的集合，也寫進 storage 的墓碑，別的分頁合併時才知道要丟掉（寫不進去不影響本分頁）
const dropOb = (ids) => { for (const id of ids) state.obDeleted.add(id); dropOutbox(ls, ids); };
function buzz() { try { if (navigator.vibrate) navigator.vibrate(15); } catch (e) { /* 沒有震動就算了 */ } }

// 電腦狀態檔（mobile/state.json）：同一份文字只解析一次
let pcsMemo = { text: null, val: null };
function pcState(at = nowMs()) { // 電腦投影檔的時間是伺服器時間：用校正後的現在比
  const t = state.data ? state.data.stateText || '' : '';
  if (pcsMemo.text !== t) {
    pcsMemo = { text: t, val: readState(t) };
    sosMailTo(usableState(pcsMemo.val, at), ls);
  }
  return usableState(pcsMemo.val, at);
}
// 12-09 o-xidahb 提案 4：有額度計畫才多一行（電腦 state.json quota_plan）；漏檢核警告色、state.json 舊了整行灰。五欄版與看板版共用
function quotaPlanEl() {
  const pcs = pcState();
  const qpl = quotaPlanLine(pcs ? pcs.quotaPlan : null, nowMs());
  return qpl ? h('div', { class: 'v75qplan' + (qpl.tone ? ' ' + qpl.tone : '') + (qpl.stale ? ' stale' : ''), text: qpl.text }) : null;
}

// 右上角小提示：已存手機 → 送出中… → 已送出 HH:MM（3 秒後收起）；沒網路、失敗會一直留著，點下去到「我寫過的」
let pillTimer = 0;
function updatePill() {
  const el = $('sendpill');
  if (!el) return;
  const c = outboxCounts(state.ob);
  let text = '';
  let cls = 'busy';
  if (state.obUnsaved) { text = '⚠ 手機空間不足，沒存到，先別關 App'; cls = 'bad'; }
  else if (c.sending) text = '⏳ 送出中…';
  else if (c.failed) { text = '⚠ ' + c.failed + ' 件沒送出，點這裡看'; cls = 'bad'; }
  else if (c.queued) {
    text = queuedPillText({ queued: c.queued, work: workQueuedCount(state.ob), offline: isOffline(), offlineWord: COPY.offlineQueued }); // 有工作留言時「等加密通道 N 件」和「等送出 N 件」分開寫
    if (isOffline()) cls = 'warn';
  } else if (state.lastSentAt && Date.now() - state.lastSentAt < 3000) {
    text = '✅ 已送出 ' + hhmm(state.lastSentAt); cls = 'ok';
    clearTimeout(pillTimer);
    pillTimer = setTimeout(updatePill, 3200);
  }
  // 首頁（狀態列與「你寫的 N 件」已經在講）、我寫過的（整頁就是狀態）不重複顯示，也不會蓋到狀態列
  // 空間不足的警告任何頁都要看得到
  // 11-20：問答頁不顯示成功膠囊（答題的回饋寫在那張卡上）；沒網路、失敗、空間不足照舊顯示
  el.hidden = !text || state.locked || (!state.obUnsaved && (state.tab === 'home' || state.tab === 'mine' || (state.tab === 'todo' && cls === 'ok')));
  if (text) { el.textContent = text; el.className = 'sendpill ' + cls; }
  document.body.classList.toggle('has-pill', !el.hidden); // 對話頁要多留一條高度給它（style.css body.tab-chat.has-pill）
}

// 一筆寫入：先建紀錄（有編號、狀態 queued）、立刻存手機、震一下，畫面馬上看得到，再背景送
function enqueue(kind, payload, id) {
  const sos = kind === 'chat' && /救|取|安/.test(payload?.content || '') ? sosCompose(payload, sosSession) : null;
  if (sos) {
    // 所有入口（含重送）都用一般 chat、原詞、只給電腦；不帶快答、引用或上下文。
    let last = sosTs;
    try { last = Math.max(last, Number(ls.getItem(SOS_TS_KEY)) || 0); } catch { /* 讀不到就用這次開著時記的 */ }
    sosTs = nextSosTs(last);
    try { ls.setItem(SOS_TS_KEY, String(sosTs)); } catch { /* 存不進去也照送 */ }
    payload = { ...sos, sosTs };
  }
  // 引用的是工作內容（目標 work:true、或編號是工作的 m-／a-／o-）一定是工作留言：不靠畫面狀態，建立時就補上 needs（新舊版面都一樣）
  if (kind === 'chat' && payload && payload.needs !== 'local_login' && quotedWork(payload.content, isWorkTargetId)) payload = { ...payload, needs: 'local_login' };
  const item = createItem(kind, payload, Date.now(), id);
  if (kind === 'chat') { state.lastChatSendAt = item.createdAt; if (!demo) schedulePoll(); } // 送出聊天訊息後 60 秒內快查
  state.ob.push(item);
  obChanged();
  if (kind === 'chat_image' && state.obUnsaved) {
    state.ob = state.ob.filter((it) => it.id !== item.id);
    throw new Error('手機無法保存送出紀錄，圖片與文字仍保留，請騰出空間後再試');
  }
  buzz();
  updatePill();
  flushOutbox();
  // P69 快路徑：聊天留言順便按一下電腦的門鈴（同一個 m-編號、同樣內容）。GitHub 正本照常寫（上面的 outbox）；
  // 門鈴不等待、不改畫面、不提示、不重試，失敗只記一筆診斷並重讀 signal（lib/fastpath.js doorbellForItem 永遠不丟例外）
  if (kind === 'chat' && payload.mode !== 'auto' && !demo && !isWorkItem(item)) { // 工作留言不按門鈴（門鈴會把內容送到快路徑，工作內容只走加密通道）； 不看 isOffline：可能是誤判，門鈴失敗也不影響留言
    doorbellForItem(item, { getCfg: fpCfg, onResult: (r) => { fp.bell = { ok: r.ok, why: r.why, at: Date.now() }; if (!r.ok) fpSyncSignal(true); } }).catch(() => {});
  }
  return item;
}

// 紀錄中心的一筆寫入（v5 M3）。spec：{file, op, rtype, title, id?, typed?(create：表單欄位), patch?, base?}
// create：紀錄編號＝<前綴>-<outbox 編號>（重送天然去重）；update：排隊中的同一筆修改併進去（base 留最早的值），不每改一次就一個 commit
function enqueueRecord(spec) {
  const now = Date.now();
  if (spec.op === 'create') {
    const mid = newId();
    const id = newRecordId(spec.rtype, mid);
    const record = buildRecord(spec.rtype, id, spec.typed, isoLocal(now));
    return enqueue('record', { file: spec.file, op: 'create', rtype: spec.rtype, id, title: spec.title, record }, mid);
  }
  const payload = { file: spec.file, op: spec.op, rtype: spec.rtype, id: spec.id, title: spec.title };
  if (spec.op === 'update') { payload.patch = spec.patch; payload.base = spec.base || {}; }
  const queued = state.ob.filter((x) => x.kind === 'record' && x.state === 'queued' && x.payload.file === spec.file && x.payload.id === spec.id).sort((a, b) => b.createdAt - a.createdAt)[0];
  if (queued && spec.op === 'update') {
    const merged = mergeRecordOp(queued, payload);
    if (merged) { editPayload(queued, merged); obChanged(); buzz(); updatePill(); flushOutbox(); return queued; }
  }
  return enqueue('record', payload);
}

// 存不進手機時，各處「已存手機」字樣改成講實話
const savedWord = () => (state.obUnsaved ? '只在畫面上（手機空間不足）' : '已存手機');

// 寫入成功後：把回來的新檔案文字放進畫面資料；回答要記進送出紀錄（agent.sent），升格請求記時間
function applyResult(item, r) {
  lastCacheAt = 0; // 寫入成功改了畫面資料：下一次 fetchAll 不受節流限制，一定要存快取，斷網重開才看得到
  if (cloud.snapshot && r?.via === 'cloud' && typeof r.laptopOnline === 'boolean') {
    cloud.snapshot = { ...cloud.snapshot, laptop_online: r.laptopOnline,
      host: { ...cloud.snapshot.host, laptop: { ...cloud.snapshot.host?.laptop, online: r.laptopOnline } } };
  }
  const p = item.payload || {};
  if (r && r.text != null && state.data && FILE_KEY[r.file]) state.data[FILE_KEY[r.file]] = r.text;
  if (item.kind === 'record' && r && r.path && state.data) {
    const rec = state.data.records || { texts: {}, schema: undefined, fetchedAt: 0, err: '' };
    state.data.records = { ...rec, texts: { ...rec.texts, [r.path]: r.text } };
    state.recDirty = true; // 寫入成功後重抓那一檔（refresh 會做）
  }
  if (item.kind === 'answer') {
    state.sent.push({
      qid: p.qid, at: item.createdAt, text: '', summary: p.summary || summarize(p.answer), received: false,
      target: r && r.supplement && r.supplement.includes(p.qid) ? 'supplement' : 'questions',
    });
    saveSent(ls, state.sent);
  } else if (item.kind === 'promote' && p.key) state.promoteReq = addPromoteReq(ls, p.key, item.createdAt);
}

// ---------- P70 diag：手機自我診斷回報（lib/diag.js）----------
// 記錄函式一律 try/catch，不能改變原本送出、重新整理的行為。寫出不走 outbox（outbox 卡住時診斷也會卡）
// P74 介面改進 C（11-07）：沒有快取又讀不到時，頁中間放一顆大的「再試一次」，有成功過就寫上次成功的時間
function emptyNoData() {
  if (state.loading) return h('div', { class: 'empty', text: COPY.loading });
  if (!state.error && !state.offline) return h('div', { class: 'empty', text: '還沒有資料，請按「重新整理」' });
  const last = state.diag && state.diag.refresh && state.diag.refresh.lastOk;
  return h('div', { class: 'empty retrybox' },
    h('div', { text: state.offline ? '現在連不上網路，還沒拿到資料。' : '這次沒讀到資料。' }),
    h('button', { class: 'btn wide', type: 'button', text: '再試一次', onclick: () => refresh(false, true) }),
    h('div', { class: 'hint', text: last ? '上次成功：' + hhmm(last) : '這支手機還沒成功讀過資料；' + (state.offline ? '連上網路後 App 也會自動再試。' : 'App 也會自動再試。') }));
}

function diagNote(group, patch) {
  try { state.diag[group] = { ...state.diag[group], ...patch }; } catch (e) { /* 診斷不能影響本業 */ }
}
const diagFlushMark = () => { const f = state.diag.flush || {}; return (f.lastStart || 0) + ':' + (f.lockMissAt || 0); };
// 12-22 首頁根治：首頁看板實際畫的內容（只有編號與件數），寫進手機診斷給電腦對帳。算不出來回 null
function homeDiagInfo() {
  try {
    const w = usableWs();
    if (!state.data) return null;
    const m = kanbanModel(w);
    const counts = {}; for (const c of m.columns) counts[c.key] = c.cards.length;
    return { gen: w ? w.generatedMs : null, usable: !!w, held: Number.isFinite(state.wsHeldSince), cleared: !!m.desk,
      doing: m.columns.find((c) => c.key === 'doing').cards.map((c) => c.key), counts };
  } catch (e) { return null; }
}
async function diagCtx() {
  const version = await myVersion();
  let rows = [];
  try { rows = mineRows(); } catch (e) { /* 取不到就空的 */ }
  return {
    version: version.v, build: version.build, ua: navigator.userAgent, standalone: !!((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone),
    onLine: navigator.onLine, locked: state.locked, hasClient: !!state.client, client: state.client,
    rateRemaining: state.client && state.client.rateRemaining ? state.client.rateRemaining() : null,
    ob: state.ob, diag: state.diag, flushing: state.flushing, noFlush: state.noFlush,
    lock: await lockInfo(navigator.locks), loading: state.loading, mine: rows, push: state.push, fastpath: fpDiagInfo(), hub: state.hubDiagNow,
    home: homeDiagInfo(), // 12-22：首頁「在跑」實際畫了哪幾件
    source: { via: cloud.via, fallbacks: cloud.fallbacks }, // 11-26 o-hscpqs：資料讀哪裡、為什麼退回 GitHub
    // 12-17 m-3wkyjzjf：首頁雲端 API 為什麼是「—」（只有代碼與金鑰編號、到期，不含金鑰）
    hostUsage: { ok: !!cloud.snapshot?.host_usage, why: cloud.snapshot?.host_usage ? '' : (!workerPack ? 'no_pack' : !cloud.snapshot ? 'no_cloud' : cloud.snapshot.host_usage_why || ''),
      packKid: workerPack?.worker_kid || null, packExpired: workerPack ? !(nowMs() < workerPack.expiresAt) : null },
    relaySign: state.relaySign !== undefined ? state.relaySign : relaySignDiag(await keyInfo({ store: relayKeys }).catch(() => null)), // 12-17：公鑰（公開資訊）給電腦登記
    ...(fiveOn() ? { refreshTimings: refreshSamples } : {}),
  };
}
const sendDiag = demo ? async () => ({ skipped: 'demo' }) : createDiagSender({ getCtx: diagCtx, storage: ls, signalBranch: SIGNAL_BRANCH });

// 依建立順序一筆一筆送（同時間只送一筆）。網路錯誤留在排隊；其他錯誤標失敗、繼續下一筆
// v4.3：同時開兩個分頁時，用瀏覽器的鎖讓同一時間只有一個分頁在送；拿不到鎖（別的分頁在送）就直接返回，不顯示錯誤
async function flushOutbox() {
  flushSos().catch(() => {}); // 求救不排在別的留言後面，也不等別的分頁的鎖
  if (state.flushing || state.noFlush || !state.client || state.locked) return;
  if (!state.ob.some((x) => x.state === 'queued')) { updatePill(); return; }
  if (!demo && typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request) {
    const mark0 = diagFlushMark();
    let ran = false;
    try {
      await navigator.locks.request('agent-outbox', { ifAvailable: true }, async (lock) => {
        if (!lock) return;
        ran = true;
        await doFlush();
      });
      if (!ran) diagNote('flush', { lockMissAt: Date.now() }); // 別的分頁或舊版拿著鎖：記下來，診斷看得到
    } finally {
      if (diagFlushMark() !== mark0) { try { sendDiag('flush').catch(() => {}); } catch (e) { /* 診斷不能影響送出 */ } }
    }
    return;
  }
  const mark1 = diagFlushMark();
  try { await doFlush(); } finally {
    if (diagFlushMark() !== mark1) { try { sendDiag('flush').catch(() => {}); } catch (e) { /* 診斷不能影響送出 */ } }
  }
}

// 求救專用的送出迴圈：雲端 5 秒沒回就同時走 GitHub；送不出去時求救畫面每 5 秒再試一次（scheduleSosRender）
async function flushSos() {
  if (sosFlushing || state.noFlush || !state.client || state.locked) return;
  if (!state.ob.some((x) => x.state === 'queued' && isSosItem(x))) return;
  sosFlushing = true; sosTriedAt = Date.now();
  const client = state.client;
  let res = null;
  try {
    if (!cloudSource()) { // 剛開 App：等加密通道憑證，最多 3 秒
      let timer;
      try { await Promise.race([cloudSyncConfig().catch(() => null), new Promise((resolve) => { timer = setTimeout(resolve, 3000); })]); }
      finally { clearTimeout(timer); }
    }
    res = await processOutbox(() => state.ob, async (item) => {
      const r = await executeItem(client, item, { useHub: hubRouteNow, cloud: cloudSource() });
      applyResult(item, r);
      return r;
    }, {
      lane: isSosItem,
      onChange: (it) => { if (it.state === 'sent') state.lastSentAt = Date.now(); obChanged(); updatePill(); render(); },
      shouldStop: () => state.client !== client || state.locked,
      beforeSend: async (it) => {
        const minutes = Math.floor((Date.now() - it.createdAt) / 60000);
        if (sosCommand(it.payload?.content)?.kind !== 'sos' || minutes < 30) return true;
        if (confirm('這是 ' + minutes + ' 分鐘前的求救，還要送嗎？')) return true;
        dropOb([it.id]); state.ob = state.ob.filter((x) => x.id !== it.id); obChanged(); // 說不要就拿掉，不再一直問
        if (sosSession?.requests[0].id === it.id) { sosSession = { ...sosSession, localCancelled: true, reply: { state: 'cancelled' } }; persistSos(); renderSos(); }
        return false;
      },
    });
  } finally { sosFlushing = false; }
  if (res && res.sent && !demo) cloudTick(true).catch(() => {});
}

async function doFlush() {
  if (state.flushing || state.noFlush || !state.client || state.locked) return;
  // 開始送之前先跟 storage 合併：別的分頁剛送完的就不再送
  if (!demo) { mergeFromStorage(); state.obRev++; }
  if (markWorkQuotes(state.ob, isWorkTargetId)) obChanged(); // 送出前再判斷一次：引用的是工作內容卻沒標工作的排隊留言，補上標記（只走加密通道）
  if (!state.ob.some((x) => x.state === 'queued')) { updatePill(); return; }
  state.flushing = true;
  diagNote('flush', { lastStart: Date.now(), lastError: '' });
  const client = state.client;
  let res = null;
  try {
    const cfgReady = cloudSyncConfig().catch(() => null);
    // 重開後憑證只在記憶體：排隊快答必須等讀取完成，不能搶先寫成 GitHub 明文。
    if (state.ob.some((x) => x.state === 'queued' && (x.kind === 'chat_image' || x.payload?.mode === 'auto' || isWorkItem(x)))) {
      let timer;
      try { await Promise.race([cfgReady, new Promise((resolve) => { timer = setTimeout(resolve, 3000); })]); }
      finally { clearTimeout(timer); }
    } // 讀憑證最多等 3 秒；沒有憑證的工作／快答仍由 skip 留隊，一般留言照送。
    res = await processOutbox(() => state.ob, async (item) => {
      const c = navigator.onLine === false && !isWorkItem(item) ? null : cloudSource(); // 工作留言不看 navigator.onLine（誤判離線也不會退成明文；真的斷線 fetch 會失敗，照樣排隊）
      // skip 到 execute 之間會更新狀態與重畫，憑證也可能剛好過期；仍須保留快答的路徑。
      if (!demo && item.payload?.mode === 'auto' && !c) throw new TypeError('network cloud credentials unavailable');
      const gen = state.gen, ctl = new AbortController();
      if (item.payload?.mode === 'auto' && c) cloud.askCtl = ctl;
      let r;
      try {
        r = c ? await executeItem(client, item, { useHub: hubRouteNow, cloud: c, cloudSnapshot: cloud.snapshot, ...(item.kind === 'chat_image' ? { uploadStore, onUploadProgress: (it, progress) => {
          const preview = imagePreviews.get(it.id); if (preview) preview.expiresAt = progress.expires_at;
          obChanged(); render();
        } } : {}),
          signal: ctl.signal, onCloudFallback: cloudFallback, ctxFor: (it) => hostCtxFor(it), // 呼叫端在 try 裡，出錯就不帶脈絡
          onQuickChange(row) {
            if (gen !== state.gen || state.locked || ctl.signal.aborted) return;
            cloud.quick.set(item.id, row);
            if (row.status === 'done' && row.answer) saveCache();
            render(); scrollBottom();
          },
          onQuickFallback(id) { cloud.quick.delete(id); },
        }) : await executeItem(client, item, { useHub: hubRouteNow });
      } finally { if (cloud.askCtl === ctl) cloud.askCtl = null; }
      applyResult(item, r);
      return r;
    }, {
      onChange: (it) => { if (it.state === 'sent') state.lastSentAt = Date.now(); obChanged(); updatePill(); render(); },
      shouldStop: () => state.client !== client || state.locked,
      // GitHub 沿用實際嘗試送出；離線或憑證未就緒的快答繼續排隊，不能退成明文。
      // 工作留言：沒有憑證就留在排隊（等加密通道），不嘗試任何寫入
      lane: (it) => !isSosItem(it),
      skip: (it) => it.id === state.mopen || (isWorkItem(it) && !cloudSource()) || (it.kind === 'chat_image' && !chatUploadCapability()) || (!demo && it.payload?.mode === 'auto' && (navigator.onLine === false || !cloudSource())),
    });
    diagNote('flush', { lastEnd: Date.now(), lastResult: { sent: res.sent, failed: res.failed, offline: res.offline, tried: res.tried } });
  } catch (e) {
    diagNote('flush', { lastEnd: Date.now(), lastError: diagErrText(e) });
    throw e; // 原本的行為：例外照樣往外丟
  } finally {
    state.flushing = false;
  }
  updatePill();
  if (res && res.failed) {
    const bad = state.ob.filter((x) => x.state === 'failed');
    toast('❌ ' + res.failed + ' 件沒送出：' + (bad.length ? bad[bad.length - 1].err : '') + '（到「我寫過的」可以重試或刪除）', true);
  }
  if (res && res.sent && !demo) refresh(true);
}

function isSosItem(it) { return it?.kind === 'chat' && /救|取|安/.test(it.payload?.content || '') && !!sosEmergency(it); }

// 失敗的寫入：重試（日記衝突可以選「用我的版本覆蓋」）或刪除
function doRetry(id, patch = null) {
  const it = state.ob.find((x) => x.id === id);
  if (!it || it.state !== 'failed') return;
  retryOb(it, patch);
  obChanged();
  buzz();
  updatePill();
  render();
  flushOutbox();
}

// 全部重試：token 過期（401）或沒權限（403）時每一筆都會失敗，一次全部重新排隊
function doRetryAll() {
  const n = retryAll(state.ob);
  if (!n) return;
  obChanged();
  buzz();
  updatePill();
  render();
  flushOutbox();
  toast('已重新排隊 ' + n + ' 件');
}

// 別的分頁改了寫入紀錄：併進本分頁的記憶體（不回寫，避免兩邊互相觸發）
function onOutboxStorage(e) {
  if (!e || (e.key !== KEYS.outbox && e.key !== KEYS.outboxDel)) return; // 寫入紀錄或刪除墓碑被別的分頁改了
  mergeFromStorage();
  state.obRev++;
  updatePill();
  const a = document.activeElement; // 正在打字就先不重畫，免得打到一半的字消失
  if (!(a && /^(TEXTAREA|INPUT)$/.test(a.tagName))) render();
}

// 刪除時把使用者寫的內容放回草稿，不會白寫
function restoreDraft(it) {
  const p = it.payload || {};
  if (it.kind === 'answer') { if (p.answer && !Object.values(QUICK).includes(p.answer) && !parseDoingLine(p.answer)) setDraft('ans:' + p.qid, p.answer); }
  else if (it.kind === 'chat' || it.kind === 'chat_image') appendDraft('chat', parseCtx(p.content || '').rest);
  else if (it.kind === 'task') appendDraft('taskv3', p.content || '');
  else if (it.kind === 'note') { appendDraft('note', p.content || ''); if (p.source) setDraft('note:source', p.source); if (p.url) setDraft('note:url', p.url); }
  else if (it.kind === 'journal') (p.answers || []).forEach((a, i) => { if (pointStatus((p.base || [])[i], a) === 'dirty') setEdit('jv:' + p.dk + ':' + (i + 1), a); });
  else if (it.kind === 'record') rui.restoreDraft(p); // 刪掉排隊中的紀錄：內容放回表單草稿
}
function doDelete(id) {
  const it = state.ob.find((x) => x.id === id);
  if (!it) return;
  if (it.state === 'sending') { toast('正在送出，等一下', true); return; }
  if (it.kind === 'chat_image') { uploadStore.remove(it.payload.uploadRef).catch(() => {}); imagePreviews.delete(it.id); }
  if (it.state !== 'sent') restoreDraft(it);
  try { state.ob = removeOb(state.ob, id); } catch (e) { toast('正在送出，等一下', true); return; }
  dropOb([id]); // 記下來：跟別的分頁合併時不要把這筆復活
  if (state.mopen === id) state.mopen = null;
  obChanged();
  updatePill();
  toast(it.state === 'sent' ? '已移除這筆紀錄' : '已刪除，內容放回草稿');
  render();
}

const obChip = (it) => (it.kind === 'chat' && isWorkItem(it) && it.state === 'queued' ? '🔒 等加密通道' : cloudWaiting(it, chatThreads().find((t) => t.id === it.id)?.replies) || (it.state === 'sending' ? '⏳ 送出中…' : it.state === 'failed' ? '❌ 沒送出' : it.state === 'sent' ? '✅ 已送出 ' + hhmm(it.sentAt || it.createdAt) : '⏳ 排隊中，' + savedWord()));

// 工作留言的「再試一次」：雲端沒開時要說一聲（不能完全沒反應）；有憑證就照常再送一次
function retryWorkNow() {
  if (!cloudSource()) toast('雲端還沒開，交給電腦的留言要等加密通道打開才送得出', true);
  state.mopen = null; render(); flushOutbox();
}
function obActions(it) {
  const row = h('div', { class: 'quick obacts' });
  const waitWork = fiveOn() && !cloudSource() && it.kind === 'chat' && isWorkItem(it);
  if (it.state === 'failed') {
    if (!waitWork) row.append(h('button', { class: 'btn small', type: 'button', text: '重試', onclick: () => doRetry(it.id) }));
    if ((it.kind === 'journal' || it.kind === 'record') && it.code === 'conflict') row.append(h('button', { class: 'btn small ghost', type: 'button', text: '用我的版本覆蓋', onclick: () => doRetry(it.id, { force: true }) }));
    // 12-17 m-goqlipl2：沒送出的內容一定拿得回來（不用刪除放回草稿才看得到）
    if (it.kind !== 'record' && it.kind !== 'chat_image' && obPlainText(it).trim()) row.append(h('button', { class: 'btn small ghost', type: 'button', text: '複製內容', onclick: async () => { const ok = await copyToClipboard(obPlainText(it)); toast(ok ? '已複製' : '複製失敗，請手動選取', !ok); } }));
  }
  if (it.state === 'queued' && it.kind === 'chat' && isWorkItem(it) && !waitWork) row.append(h('button', { class: 'btn small', type: 'button', text: '再試一次', onclick: retryWorkNow }));
  if (canSendPlain(it, { modern: fiveOn(), cloudOn: !!cloudSource(), isWorkId: isWorkTargetId })) row.append(h('button', { class: 'btn small ghost', type: 'button', text: '改成一般留言送出', onclick: () => sendPlainWork(it.id) }));
  if (it.state !== 'sending' && it.state !== 'sent') row.append(h('button', { class: 'btn small ghost', type: 'button', text: '刪除', onclick: () => doDelete(it.id) }));
  return row;
}

function sendPlainWork(id) {
  const current = () => state.ob.find((x) => x.id === id);
  const allowed = (it) => canSendPlain(it, { modern: fiveOn(), cloudOn: !!cloudSource(), isWorkId: isWorkTargetId });
  if (!allowed(current())) return;
  if (!confirm('這則會走一般通道，內容會進 GitHub。確定要取消工作標記，改成一般留言送出嗎？')) return;
  // 確認後再合併與檢查一次，避免另一分頁已開始送出同一筆。
  if (!demo) { mergeFromStorage(); state.obRev++; }
  const it = current();
  if (!allowed(it)) { toast('這則狀態已改變，請重新查看。', true); render(); return; }
  editPayload(it, { needs: undefined, mode: 'thinking' });
  obChanged(); updatePill(); render(); flushOutbox();
}

// 題目卡上的「已存手機／送出中／沒送出」
function obCardState(it) {
  if (!it) return h('div', { class: 'qstate' });
  const box = h('div', { class: 'qstate ob-' + it.state });
  if (it.state === 'failed') {
    box.append(h('div', { text: '❌ 沒送出：' + it.err }), obActions(it));
    return box;
  }
  box.append(h('div', { text: (it.state === 'sending' ? '⏳ 送出中…' : state.obUnsaved ? '⚠ ' + savedWord() + '，先別關 App｜' + hhmm(it.createdAt) : '⏳ 已存手機，連上網路會自動送｜' + hhmm(it.createdAt)) + '｜' + (it.payload.summary || '') }));
  if (it.state === 'queued') box.append(h('button', { class: 'btn small ghost', type: 'button', text: '改內容或刪除', onclick: () => { state.mopen = it.id; setTab('mine'); } }));
  return box;
}

// 還沒進到 Task.md／Live.md 畫面資料的寫入（排隊中、送出中、失敗，或剛送出、畫面資料還沒更新）：樂觀顯示用
function pendingOf(kind) {
  const ti = kind === 'task' || kind === 'note' ? taskInfo() : null;
  // P74：json 模式送出的留言要等電腦收件、發佈 view 才看得到（比 Live.md 慢）。這類留言（optimisticVisible）：目前的對話串（不論 json 或退回的 Live.md）
  // 找得到編號才收，不設時限；回答／交辦操作（hubReply）不會變成對話串，送出後就不顯示；其他種類與舊路徑照舊
  const hubChat = kind === 'chat';
  const hubTh = hubChat ? chatThreads() : null;
  const hubCtx = hubChat ? { threads: hubTh, status: readChatStatus(state.data && state.data.chatStatusText), rangeStartMs: state.hubRangeStart != null ? state.hubRangeStart : Date.now() - 3 * 86400000, now: Date.now() } : null;
  const seen = (it) => (ti ? (kind === 'task' ? ti.tasks : ti.notes).some((x) => x.mid === it.id) : true);
  const shown = (it) => {
    if (it.state !== 'sent') return true;
    if (hubChat && (isHubMsgItem(it) || it.result?.reason === 'cloud_answered')) return optimisticVisible(it, hubCtx);
    return Date.now() - it.sentAt < 120000 && !seen(it);
  };
  return state.ob.filter((it) => (it.kind === kind || (kind === 'chat' && it.kind === 'chat_image')) && shown(it)).sort((a, b) => b.createdAt - a.createdAt);
}

function pendingCard(it) {
  const p = it.payload || {};
  const title = String(p.content || '').split('\n')[0];
  const box = h('div', { class: 'q taskcard pending ob-' + it.state });
  box.append(h('div', { class: 'ttitle' }, h('span', { class: 'qid', text: it.kind === 'note' ? '📝' : '新' }), h('span', { class: 'tname clamp2', text: title })));
  box.append(h('div', { class: 'tstatebox' }, h('span', { class: 'tag tstate ' + (it.state === 'failed' ? 'bad' : it.state === 'sent' ? 'review' : 'warn'), text: obChip(it) })));
  if (it.state === 'failed') box.append(h('div', { class: 'hint', text: it.err }));
  if (it.state !== 'sent') box.append(obActions(it));
  return box;
}

// 已送出的驗收回覆或手打回答：只存在這支手機的送出紀錄，顯示成你的一則留言
function echoBubble(e) {
  const ws = workStatus();
  const order = e.kind === 'order' && ws ? (ws.orders || []).find((o) => o.id === e.target) : null;
  const head = e.kind === 'order' ? '驗收回覆' + (order ? '：' + plainTitle(order.title) : '') : '回答提問';
  const b = h('div', { class: 'bubble you echo', 'data-echo': e.id });
  b.append(h('span', { class: 'meta', text: head + '｜已送出｜' + hhmm(e.at) }));
  b.append(h('div', { text: e.text }));
  const work = isWorkItem(state.ob.find((it) => it.id === e.id)) || isWorkTargetId(e.target);
  // 電腦登記回答時另編號，只能引用內容片段。
  msgPress(b, ownThread({ id: '', text: e.text, time: hhmm(e.at), work }), -1);
  return b;
}

function pendingThread(it) {
  return ownThread({ id: it.state === 'failed' ? '' : it.id, text: it.payload?.content, time: hhmm(it.createdAt), work: isWorkItem(it) });
}

function pendingBubble(it) {
  const b = h('div', { class: 'bubble you pending' + (it.state === 'failed' ? ' failed' : '') });
  if (it.kind === 'chat_image') b.append(uploadBubble(it));
  b.append(h('span', { class: 'meta', text: messageStatus(it, { current: currentPresence(), snapshot: cloud.snapshot, online: navigator.onLine !== false }) + '｜' + hhmm(it.createdAt) }));
  b.append(...msgBody(String((it.payload || {}).content || ''), chatAllThreads));
  if (it.state === 'failed') b.append(h('div', { class: 'bstatus bad', text: it.err }));
  if (it.state === 'queued' && it.kind === 'chat' && isWorkItem(it)) b.append(h('div', { class: 'bstatus muted waitcloud', role: 'status', text: MESSAGE_TEXT.work + '；等加密通道恢復後自動送' }));
  if (it.state !== 'sent') b.append(obActions(it));
  msgPress(b, pendingThread(it), -1);
  return b;
}

// 升格請求、維持任務還沒送成功的那一筆（任務卡上顯示狀態用）
const obPending = (kind, key) => state.ob.find((x) => x.kind === kind && x.payload && x.payload.key === key && x.state !== 'sent');

// ---------- 我寫過的（v4 M3）：每一筆寫入現在是什麼狀態；排隊中可以改內容或刪除 ----------
let mrMemo = { sig: '', val: [] };
function mineRows() {
  const d = state.data;
  if (!d) return [];
  const sig = [state.obRev, d.task, d.questions, d.live, d.hubText, state.hubHist.threads ? state.hubHist.threads.length : 0, d.stateText, d.chatStatusText, d.workStatusText, d.fetchedAt, d.records ? d.records.fetchedAt : 0, Math.floor(Date.now() / 60000)].join('|');
  if (mrMemo.sig === sig) return mrMemo.val;
  const ti = taskInfo();
  const ctx = buildMineCtx({ tasks: ti.tasks, notes: ti.notes, taskText: d.task || '', questionsText: d.questions || '', liveText: d.live || '', state: pcState(), chatStatus: readChatStatus(d.chatStatusText), workStatus: usableWs(), threads: hubView() ? chatThreads() : null, now: Date.now(), fetchedAt: d.fetchedAt || 0, records: d.records ? d.records.texts : null, recFetchedAt: d.records ? d.records.fetchedAt || 0 : 0 });
  const val = deriveMine(state.ob, ctx);
  mrMemo = { sig, val };
  return val;
}

// 12-05：同一題晚一步送出、題目已被電腦收走（absent）的答案，電腦狀態檔明寫收到同一個答案 → 不再算「沒送出」（規則在 lib/mine.js）
function settleStuckAnswers() {
  if (!state.ob.length || !state.data) return;
  try {
    if (!settleAbsentAnswers(state.ob, pcState(), Date.now())) return;
    obChanged();
    updatePill();
  } catch (e) { /* 判斷不了就照舊留著，使用者還是可以手動刪 */ }
}

// 12-17 m-goqlipl2：舊版留下的「日記沒送出」自動重排一次（規則在 lib/mine.js reviveStuckJournals；內容不改不刪）
function reviveJournals() {
  if (!state.ob.length || demo) return;
  try {
    const n = reviveStuckJournals(state.ob);
    if (!n) return;
    obChanged();
    updatePill();
    flushOutbox();
    toast('📔 ' + n + ' 則送不出去的日記，改成留言送給嘿嘿補寫');
  } catch (e) { /* 判斷不了就照舊留著，使用者還是可以按重試或複製 */ }
}

// 已處理超過 30 天的自動移除
function purgeHandled() {
  if (!state.ob.length || !state.data) return;
  try {
    const ids = purgeIds(mineRows(), Date.now());
    if (!ids.length) return;
    state.ob = state.ob.filter((x) => !ids.includes(x.id));
    dropOb(ids);
    obChanged();
  } catch (e) { /* 清不掉就留著 */ }
}

function goMine(r) {
  const j = r.jump;
  if (!j) return;
  if (j.type === 'q') {
    // P70 M3b（Q334＝A）：動手題改在問題頁當一般題目，不再跳任務頁
    state.qtab = qtabFor(j.id); state.openQ = j.id; setTab('todo'); scrollToCard(j.id);
  }
  else if (j.type === 'chat') setTab('chat');
  else if (j.type === 'journal') { state.rtab = 'journal'; state.jday = j.id; setTab('record'); }
  else if (j.type === 'note') { state.rtab = 'note'; setTab('record'); }
  else if (j.type === 'record') rui.openRecord(j.rtype, j.id);
  else if (j.type === 'task') openTask(j.id);
  else { state.ttab = 'agent'; setTab('tasks'); } // 沒有更具體的線索（任務還沒進 Task.md 等）：落在「交辦 Agent」，剛寫的卡在那裡
}

// 排隊中、失敗的寫入可以直接改內容
function saveEdit(it, vals) {
  if (it.state === 'sending' || it.state === 'sent') { editLost(it, vals); return; }
  try {
    if (it.kind === 'journal') editPayload(it, { answers: vals.map((v) => v.trim()) });
    else {
      const t = (vals[0] || '').trim();
      if (!t) { toast('內容不能是空的，要不要改成刪除？', true); return; }
      if (it.kind === 'answer') editPayload(it, { answer: t, summary: summarize(t), quick: '', viaLive: false });
      else editPayload(it, { content: t });
    }
  } catch (e) { editLost(it, vals); return; }
  state.mopen = null;
  if (it.state === 'failed') { retryOb(it); obChanged(); toast('已更新，重新送出'); render(); flushOutbox(); return; }
  obChanged();
  toast('已更新');
  render();
  flushOutbox();
}

// 編輯到一半，那一筆已經在送或送出了：修改沒套用，把改過的內容放回草稿，並說清楚
function editLost(it, vals) {
  const t = (vals[0] || '').trim();
  if (it.kind === 'journal') vals.forEach((v, i) => { if (v.trim()) setEdit('jv:' + (it.payload.dk) + ':' + (i + 1), v.trim()); });
  else if (it.kind === 'answer') { if (t) setDraft('ans:' + it.payload.qid, t); }
  else if (it.kind === 'chat') appendDraft('chat', t);
  else if (it.kind === 'task') appendDraft('taskv3', t);
  else if (it.kind === 'note') appendDraft('note', t);
  state.mopen = null;
  toast('這筆剛剛已經送出，修改沒套用；改過的內容放回草稿了', true);
  obChanged();
  render();
}

function mineEditor(r) {
  const it = r.item;
  const p = it.payload || {};
  const areas = [];
  const wrap = h('div', { class: 'mineedit' });
  if (it.kind === 'journal') {
    JOURNAL_QUESTIONS.forEach((q, i) => {
      const ta = h('textarea', { rows: 2, 'aria-label': q });
      ta.value = (p.answers || [])[i] || '';
      areas.push(ta);
      wrap.append(h('label', { text: (i + 1) + '. ' + q }), ta);
    });
  } else {
    const ta = h('textarea', { rows: 4, 'aria-label': '內容' });
    ta.value = it.kind === 'answer' ? p.answer || '' : p.content || '';
    areas.push(ta);
    wrap.append(ta);
  }
  wrap.append(h('div', { class: 'quick' }, h('button', { class: 'btn small', type: 'button', text: '儲存修改', onclick: () => saveEdit(it, areas.map((a) => a.value)) }),
    h('button', { class: 'btn small ghost', type: 'button', text: '先收起來', onclick: () => { state.mopen = null; render(); flushOutbox(); } })));
  return wrap;
}

function mineRow(r) {
  const it = r.item;
  const open = state.mopen === it.id && (it.state === 'queued' || it.state === 'failed');
  const box = h('div', { class: 'q minerow ph-' + r.phase, id: 'm-' + it.id });
  const head = h('button', {
    class: 'mhead', type: 'button', 'aria-expanded': open ? 'true' : 'false',
    onclick: () => { if (r.jump) goMine(r); else if (it.state === 'queued' || it.state === 'failed') { state.mopen = open ? null : it.id; render(); if (open) flushOutbox(); } },
  },
  h('div', { class: 'mtop' }, h('span', { class: 'mico', text: r.icon }), h('span', { class: 'mkind', text: r.kindLabel }), h('span', { class: 'mtime', text: r.time }), h('span', { class: 'tag mchip ph-' + r.phase, text: r.chip })),
  h('div', { class: 'mprev' + (open ? '' : ' clamp2'), text: r.preview }),
  h('div', { class: 'mlabel', text: r.label }));
  box.append(head);
  if (it.state === 'failed') box.append(obActions(it));
  else if (it.state === 'queued' && !open) box.append(h('div', { class: 'hint mhint', text: '點一下可以改內容或刪除' }));
  if (open && r.editable) box.append(mineEditor(r), it.state === 'queued' ? obActions(it) : null);
  return box;
}

function viewMine() {
  const rows = mineRows();
  const wrap = h('div', { class: 'minepage' });
  const n = notReceivedCount(rows);
  wrap.append(h('section', { class: 'card sumcard' },
    h('div', { class: 'bignum', text: String(n) }),
    h('div', { class: 'sumtitle', text: n ? '件電腦還沒收' : '你寫的都收到了' }),
    h('div', { class: 'hint sumhint', text: '共 ' + rows.length + ' 筆｜已處理的留 30 天' })));
  const counts = filterCounts(rows);
  const chips = h('div', { class: 'chips tabbar', role: 'group', 'aria-label': '篩選' });
  const fl = failedCount(state.ob) ? [FILTERS.find(([k]) => k === 'failed'), ...FILTERS.filter(([k]) => k !== 'failed')] : FILTERS; // 有失敗就把「失敗」放第一個、標紅
  for (const [k, label] of fl) {
    chips.append(h('button', {
      class: 'chip' + (state.mfilter === k ? ' active' : '') + (k === 'failed' && counts[k] ? ' bad' : ''), type: 'button', text: label + ' ' + counts[k], 'aria-pressed': state.mfilter === k ? 'true' : 'false',
      onclick: () => { state.mfilter = k; render(); },
    }));
  }
  wrap.append(h('div', { class: 'chipwrap' }, chips));
  // 2 件以上失敗（常見原因：token 過期或沒權限，每一筆都失敗），而且正在看「失敗」或「全部」：一鍵全部重試
  const nFail = failedCount(state.ob);
  if (nFail >= 2 && (state.mfilter === 'failed' || state.mfilter === 'all')) {
    wrap.append(h('div', { class: 'retryall' },
      h('button', { class: 'btn small', type: 'button', text: '全部重試（' + nFail + ' 件）', onclick: doRetryAll }),
      h('span', { class: 'hint', text: '都失敗的話，先到設定檢查 token' })));
  }
  const shown = filterMine(rows, state.mfilter);
  if (!shown.length) wrap.append(h('div', { class: 'empty', text: rows.length ? '這個分類沒有項目' : '還沒有寫過東西。從手機送出的回答、日記、筆記、任務、對話都會記在這裡。' }));
  for (const g of groupByDate(shown, new Date())) {
    wrap.append(h('div', { class: 'group-title', text: g.label + ' ' + g.rows.length }));
    for (const r of g.rows) wrap.append(mineRow(r));
  }
  return wrap;
}

// 首頁狀態列下面那一行小字
function mineLine() {
  if (state.obUnsaved) return h('div', { class: 'mineline bad', role: 'alert' }, h('span', { text: UNSAVED_MSG }));
  const f = failedCount(state.ob);
  if (f) {
    return h('button', { class: 'mineline bad', type: 'button', onclick: () => { state.mfilter = 'failed'; setTab('mine'); } },
      h('span', { text: '⚠ ' + f + ' 件沒送出' }), h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' }));
  }
  const n = state.data ? notReceivedCount(mineRows()) : 0;
  if (!n) return null;
  return h('button', { class: 'mineline', type: 'button', onclick: () => setTab('mine') },
    h('span', { text: '你寫的 ' + n + ' 件電腦還沒收' }), h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' }));
}

function scrollToId(id) {
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
  });
}

// 跳到任務頁並展開那一張
function openTask(key) {
  // 11-28 使用者手機選「全部搬、拿掉提醒頁」：提醒都在 Google Tasks，App 沒有提醒頁；點到提醒只說明，不跳頁
  if (taskInfo().tasks.some((x) => x.key === key && x.tag === 'remind')) { toast('提醒已搬到 Google Tasks，請到 Google Tasks 看'); return; }
  if (kanbanOn()) { // m-vebeix39：看板版沒有任務頁；交辦跳到首頁看板那張卡所在的欄
    const hit = (x) => x.key === 'task:' + key || x.taskKey === key;
    const col = kanbanModel().columns.find((c) => c.cards.some(hit));
    if (!col) { toast('這件已經不在看板上（可能已經結束）'); return; } // P74 體驗檢查：找不到就留在原頁，不要丟回首頁迷路
    const card = col.cards.find(hit);
    setTab('home'); // setTab 進首頁會清掉 kanbanColumn，所以之後再設、再畫一次
    kanbanColumn = col.key;
    render();
    const el = card && [...document.querySelectorAll('[data-card]')].find((e) => e.getAttribute('data-card') === card.key);
    if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('kb-flash'); setTimeout(() => el.classList.remove('kb-flash'), 1200); }
    return;
  }
  const g = groupTasks(taskInfo().tasks, new Date()).find((x) => x.items.some((t) => t.key === key));
  if (g && COLLAPSED_TASK_GROUPS.includes(g.key)) state.expanded.add('tg:' + g.key);
  state.expanded.add('task:' + key);
  state.ttab = taskTabForOpen(groupTasks(taskInfo().tasks, new Date()), key); // 任務在哪個分頁就切過去（提醒在「提醒」，其餘或找不到在「交辦 Agent」）
  setTab('tasks');
  scrollToId('t-' + key);
}

function openProject(pr) {
  state.expanded.add(pkey(pr));
  state.ptab = projectTabOf(pr);
  if (!isActive(pr) && pr.group !== 'routine') state.restOpen = true; // 在收合區（暫停、構想、已結案）就自動展開
  setTab('projects');
  scrollToId('p-' + pkey(pr));
}

// 開新增任務表單（可預填內容與專案）
function openTaskForm({ content = '', pid = '', type = 'agent' } = {}) {
  if (kanbanOn()) { // m-vebeix39：看板版沒有任務頁，新交辦在聊天室打（帶［專案］前綴）
    const pre = (pid ? '［' + pid + '］' : '') + content;
    if (pre && !getDraft('chat').trim()) setDraft('chat', pre);
    setTab('chat');
    return;
  }
  if (content) appendDraft('taskv3', content);
  state.tf = { open: true, mode: pid ? 'pick' : 'auto', pid, deadline: '', type };
  state.ttab = 'agent'; // 新增表單在「交辦 Agent」分頁
  setTab('tasks');
}

// 開對話頁並帶 context
function startChat(ctx, prefill = '') {
  state.chatCtx = ctx;
  if (fiveOn() && isWorkCtx(ctx)) setWorkMode(true); // 工作專案追問：膠囊狀態也寫進手機，之後清掉討論對象、重開都還亮著
  if (prefill) appendDraft('chat', prefill);
  setTab('chat');
}

const ctxText = (c) => (c.kind === 'project' ? c.id + ' · ' + (c.name || c.label || '') : c.id + ' · ' + [...String(c.label || '')].slice(0, 20).join(''));

// 現在要送的這則是不是引用工作內容：引用列自己帶 work，或內容的引用編號查得到是工作
const quoteIsWork = (ref, text) => !!ref && (ref.work === true || quotedWork((ref.prefix || '') + String(text || ''), isWorkTargetId));
function sendQuick(key, area, okMsg) {
  if (key === 'chat' && /救|取|安|sos|help|🆘/iu.test(area.ta.value) && sendSosQuick(key, area)) return;
  if (key === 'chat' && (state.imageDraft?.selected || state.imageDraft?.busy)) { queueChatImage(key, area); return; }
  const v = area.ta.value.trim();
  if (!v) { if (Date.now() - (state.lastSentAt || 0) > 1500) toast('請先寫點內容', true); return; } // 剛送出時連點第二下：不報錯
  // P74 五欄版：工作膠囊開著（或工作專案追問）＝強制深思、needs=local_login；關著時 plan 跟原本一樣
  const qWork = quoteIsWork(state.quoteRef, v);
  const plan = chatSendPlan({ five: fiveOn(), workOn: workChatState({ five: fiveOn(), pill: state.workPill, ctx: state.chatCtx, quote: qWork }).on, cloudOn: !!cloudSource(), hubRoute: hubRouteNow(), mode: cloud.mode, quoteWork: qWork });
  const mode = plan.mode;
  if (mode === 'auto' && [...v].length > 4000) { toast('這則超過 4,000 字，請分成兩則送', true); return; }
  cloud.mode = 'thinking'; // 只影響下一則；不存 localStorage
  if (state.quoteRef && state.quoteRef.kind === 'order') { enqueue('chat', hubPayload({ content: state.quoteRef.prefix + problemText(v), hubReply: true, ...(plan.needs || state.quoteRef.work ? { needs: 'local_login' } : {}) })); dropProblemRef(); } // P72：對交辦說「還有問題」，內容一定以 ↩o-編號｜還有問題 開頭
  else if (mode === 'auto') enqueue('chat', hubPayload({ content: v, mode }));
  else if (plan.needs) enqueue('chat', hubPayload({ content: withCtx(state.chatCtx, withQuote(state.quoteRef, v)), needs: plan.needs })); // 工作膠囊：這則只給電腦（雲端不領）
  else enqueue('chat', hubPayload({ content: withCtx(state.chatCtx, withQuote(state.quoteRef, v)) })); // 先存手機、立刻出現在對話裡（排隊中），送成功才是真的寫進 Live.md「對話」區
  state.quoteRef = null;
  dropProblemRef(); // P79 N7-01：不管走哪一支送出，「還有問題」引用鍵都清掉（不然重開時有草稿會被掛回舊交辦）
  state.lastSentAt = Date.now();
  clearDraft(key);
  const keepKb = typeof document !== 'undefined' && document.activeElement === area.ta; // P74 體驗檢查：送出後不收鍵盤，方便連發
  // 11-07 修錯（m-1cl2qf1m）：輸入框還有焦點時 render() 不重建輸入列，舊字會留在框裡，再打字又被存回草稿；送出成功就直接清空這個框、拿掉已用掉的引用列
  area.ta.value = '';
  if (keepKb) {
    const qb = area.ta.closest && area.ta.closest('#chatbar') && document.querySelector('#chatbar .quotebar'); if (qb) qb.remove();
    if (!fiveOn()) area.ta.blur(); // 舊版面打字時不會局部重畫訊息，先放掉焦點讓整頁重畫，下面再把焦點放回新的輸入框
  }
  toast('✅ 已存手機 ' + hhmm(Date.now()) + '｜' + (plan.needs ? (plan.wait ? '等加密通道（雲端還沒開）' : isOffline() ? '沒網路，連上會自動送（只走加密留言）' : '送出中（加密留言）') : isOffline() ? '沒網路，連上會自動送' : '送出中'));
  state.pending = false;
  render();
  if (keepKb) { const t = document.querySelector('.chatbar textarea'); if (t) t.focus(); }
  if (state.tab === 'chat') scrollBottom();
}

// 首頁額度（P66）的 quotaCompact、首頁提醒列 11-28 隨 v71／v72 舊首頁與提醒頁一起刪掉；看板首頁的額度在 viewHomeKanban（hostUsageRow）

// SOS_UI_BEGIN：求救覆蓋畫面獨立於整頁 render，避免每秒重建按鈕或搶焦點。
function scheduleSosRender() {
  if (sosTimer || !sosSession || document.hidden) return;
  sosTimer = setTimeout(() => { sosTimer = null; sosKeepTrying(); renderSos(); }, 1000);
}

function sosKeepTrying() {
  if (demo || state.locked) return;
  const now = Date.now();
  if (now - sosTriedAt >= 5000 && state.ob.some((it) => it.state === 'queued' && isSosItem(it))) flushSos().catch(() => {});
  if (now - sosPolledAt >= 5000 && sosNeedsPoll(sosSession, now)) { sosPolledAt = now; cloudTick(true).catch(() => {}); }
}

let sosTs = 0; // 上一則求救訊息的先後順序（只增不減）
// 別的分頁喊了新的一次：換成那一次（storage 事件與每次存檔前都看）
function adoptSos() {
  let stored = null;
  try { stored = restoreSos(ls.getItem(SOS_KEY), Date.now()); } catch { /* 讀不到就用自己的 */ }
  if (!newerSos(stored, sosSession)) return false;
  sosSession = stored; sosSaved = null; sosHidden = false; sosChoice = false; sosSendFailed = false;
  return true;
}

function persistSos() {
  if (adoptSos()) return;
  const value = serializeSos(sosSession, Date.now());
  if (value === sosSaved && !sosStorageFailed) return;
  try {
    if (value) ls.setItem(SOS_KEY, value); else ls.removeItem(SOS_KEY);
    sosSaved = value; sosStorageFailed = false;
  } catch { sosStorageFailed = true; }
}

function sendSosCommand(content) {
  const command = sosCommand(content);
  if (!command) return;
  if (command.kind !== 'sos' && sosSession && !sosSession.sent && !sosSession.prior && sosSession.deliveredAt == null && !sosSession.reply) {
    const ids = sosSession.requests.filter((r) => r.kind === 'sos').map((r) => r.id);
    const queued = ids.map((id) => state.ob.find((it) => it.id === id));
    if (queued.length && queued.every((it) => it?.state === 'queued' && !it.everStarted && !it.attempts)) {
      dropOb(ids); state.ob = state.ob.filter((it) => !ids.includes(it.id)); obChanged();
      sosSession = { ...sosSession, localCancelled: true, reply: { state: 'cancelled' } };
      sosHidden = false; sosChoice = false; persistSos(); renderSos(); return;
    }
  }
  const id = newId();
  const item = { id, createdAt: Date.now(), payload: { content: command.content } };
  sosSession = startSos(sosSession, item);
  if (demo && sosSession) sosSession = { ...sosSession, drill: true };
  if (command.kind === 'sos' || sosCloseNeedsChoice(sosSession)) sosHidden = false;
  sosChoice = false; sosSendFailed = false;
  persistSos();
  renderSos(); // 必須在 enqueue／flushOutbox 開始任何送出之前蓋上畫面。
  try { enqueue('chat', hubPayload(sosPayload(command, {}, sosSession)), id); }
  catch { sosSendFailed = true; }
  renderSos();
}

function sendSosQuick(key, area) {
  const command = sosCommand(area.ta.value);
  if (!command) return false;
  const quoted = !!state.quoteRef;
  if (quoted && command.kind !== 'sos' && command.kind !== 'maybe'
    && !(sosActive(sosSession) && sosSession.requests.some((r) => String(state.quoteRef.prefix || '').includes(r.id)))) return false;
  if (command.kind === 'maybe' || (quoted && command.kind === 'sos')) {
    const dialog = h('dialog', { class: 'sos-screen', 'aria-label': '要啟動求救嗎？' },
      h('h2', { text: '要啟動求救嗎？' }),
      h('p', { text: '真的危險請打 110、119' }),
      h('a', { class: 'sos-action', href: 'tel:110', text: '打 110' }),
      h('a', { class: 'sos-action', href: 'tel:119', text: '打 119' }),
      h('button', { class: 'sos-action', text: '是，送出救命', onclick: () => { dialog.close(); dialog.remove(); sendSosCommand('救命'); clearDraft(key); area.ta.value = ''; state.quoteRef = null; dropProblemRef(); } }),
      h('button', { class: 'sos-action', text: '先不要', onclick: () => { dialog.close(); dialog.remove(); } }));
    document.body.append(dialog); dialog.showModal(); return true;
  }
  if (command.kind !== 'sos' && !sosActive(sosSession)) return false;
  sendSosCommand(command.content); // 取消／安全平常仍是一般留言，不開求救畫面。
  clearDraft(key); area.ta.value = '';
  state.quoteRef = null; dropProblemRef();
  state.lastSentAt = Date.now(); state.pending = false;
  render();
  return true;
}

function closeSosScreen() {
  sosHidden = true; sosChoice = false;
  if (sosSession) sosSession = { ...sosSession, closed: true };
  persistSos(); renderSos();
}

function requestSosClose() {
  if (sosCloseNeedsChoice(sosSession)) { sosChoice = true; renderSos(); }
  else closeSosScreen();
}

function sosDialog() {
  const dialog = h('dialog', { id: 'sos-screen', class: 'sos-screen', 'aria-labelledby': 'sos-title', 'aria-describedby': 'sos-status' });
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); requestSosClose(); });
  const mailTo = sosMailTo(pcState(), ls);
  const mailto = 'mailto:' + mailTo + '?subject=' + encodeURIComponent(SOS_MAIL_SUBJECT) + '&body=' + encodeURIComponent(SOS_MAIL_BODY);
  dialog.append(
    h('div', { class: 'sos-header' },
      h('p', { id: 'sos-drill', class: 'sos-drill', hidden: true, text: '演練，不會通知任何人' }),
      h('h2', { id: 'sos-title', class: 'sos-title', tabindex: '-1', text: '真的危險：連按手機側鍵 5 下' }),
      h('p', { text: '真的危險請打 110、119' })),
    h('p', { id: 'sos-status', class: 'sos-status danger', role: 'status', 'aria-live': 'assertive', 'aria-atomic': 'true' }),
    h('p', { id: 'sos-control-status', class: 'sos-control-status', 'aria-live': 'polite' }),
    h('button', { id: 'sos-cancel', class: 'sos-action sos-cancel', type: 'button', text: '取消', onclick: () => sendSosCommand($('sos-cancel').textContent) }),
    h('div', { class: 'sos-phones' },
      h('a', { class: 'sos-action', href: 'tel:110', text: '打 110' }),
      h('a', { class: 'sos-action', href: 'tel:119', text: '打 119' }),
      h('a', { class: 'sos-action', href: mailto, text: '寫信給 Bir' }),
      h('a', { class: 'sos-action', href: 'tel:+886800085095', text: '外交部急難救助 +886 800 085 095' })),
    h('p', { class: 'sos-mail-hint', text: (mailTo ? '' : '尚未設定 Bir 信箱，請自行填收件人。') + '寫信會開啟郵件草稿，還要自己按寄出。國外請使用當地緊急電話。' }),
    h('p', { id: 'sos-storage', class: 'sos-storage', hidden: true, role: 'alert', text: '求救狀態無法存進手機；重新整理後可能無法恢復，請直接打電話。' }),
    h('button', { class: 'sos-action sos-close', type: 'button', text: '我沒事，關掉', onclick: requestSosClose }),
    h('div', { id: 'sos-choice', class: 'sos-choice', hidden: true, role: 'group', 'aria-label': '關閉前確認' },
      h('p', { text: '要送「取消」還是「安全」？收到電腦確認前，求救仍可能繼續。' }),
      h('button', { class: 'sos-action', type: 'button', text: '送出「取消」再關閉', onclick: () => { sendSosCommand('取消'); closeSosScreen(); } }),
      h('button', { class: 'sos-action', type: 'button', text: '送出「安全」再關閉', onclick: () => { sendSosCommand('安全'); closeSosScreen(); } }),
      h('button', { class: 'sos-action', type: 'button', text: '繼續看求救畫面', onclick: () => { sosChoice = false; renderSos(); $('sos-title')?.focus(); } })));
  return dialog;
}

function renderSos() {
  const previousReply = sosSession?.reply;
  if (sosSession) {
    sosSession = reconcileSos(sosSession, { status: readChatStatus(state.data?.chatStatusText), threads: chatThreads(), now: Date.now() });
    persistSos();
  }
  scheduleSosRender();
  if (sosHidden && sosSession?.reply !== previousReply && ['sent', 'failed', 'unknown', 'clear_failed', 'clear_unknown'].includes(sosSession?.reply?.state)) sosHidden = false;
  let bar = $('sos-bar');
  if (sosHidden && sosSession && sosCloseNeedsChoice(sosSession) && !state.locked) {
    if (!bar) { bar = h('button', { id: 'sos-bar', class: 'sos-bar', text: '求救尚未解除，點此查看', onclick: () => { sosHidden = false; renderSos(); } }); document.body.append(bar); }
  } else if (bar) bar.remove();
  let dialog = $('sos-screen');
  if (!sosSession || sosHidden || state.locked) {
    if (dialog) {
      dialog.close(); dialog.remove(); document.body.classList.remove('sos-open');
      if (sosReturnFocus?.isConnected) sosReturnFocus.focus();
    }
    return;
  }
  const request = sosSession.requests.find((r) => r.kind === 'sos');
  const item = state.ob.find((it) => it.id === request.id);
  const view = sosView(sosSession, { now: Date.now(), sendState: sosSendFailed ? 'failed' : item?.state || 'queued', offline: isOffline(), pcOnline: cloudLaptopOnline(cloud.snapshot) });
  if (!view) return;
  if (!dialog) {
    sosReturnFocus = document.activeElement;
    dialog = sosDialog(); document.body.append(dialog); dialog.showModal();
    document.body.classList.add('sos-open'); $('sos-title').focus();
  }
  const status = $('sos-status');
  if (status.textContent !== view.text) status.textContent = view.text;
  status.className = 'sos-status ' + view.tone;
  $('sos-drill').hidden = !view.drill;
  $('sos-storage').hidden = !sosStorageFailed;
  $('sos-cancel').hidden = !sosCloseNeedsChoice(sosSession);
  const word = ['sent', 'cancelled', 'clear_failed', 'clear_unknown'].includes(view.phase) ? '安全' : '取消'; // 信已經寄了就不是取消，是報平安
  if ($('sos-cancel').textContent !== word) $('sos-cancel').textContent = word;
  const last = sosSession.requests[sosSession.requests.length - 1];
  const text = last.kind !== 'sos' && sosCloseNeedsChoice(sosSession)
    ? '「' + (last.kind === 'cancel' ? '取消' : '安全') + '」尚未收到電腦確認，求救尚未解除。' : '';
  if ($('sos-control-status').textContent !== text) $('sos-control-status').textContent = text;
  const choice = $('sos-choice');
  const opening = choice.hidden && sosChoice;
  choice.hidden = !sosChoice;
  if (opening) choice.querySelector('button')?.focus();
}
// SOS_UI_END

// 電腦同步狀態（lib/status.js syncStatus）：離線＝瀏覽器說沒網路，或最近一次抓取因為網路失敗
function currentSync(p, now = new Date()) {
  const off = state.offline || (typeof navigator !== 'undefined' && navigator.onLine === false);
  return syncStatus({ commits: state.data.commits || [], live: p, now, offline: off, fetchedAt: state.data.fetchedAt, state: pcState(now.getTime()), queued: queuedCount(state.ob) });
}

// ---------- P71：工作狀態卡（首頁）與進行中列（聊天頁）。資料來源 lib/datasource.js，推導全在 lib/workstatus.js ----------
let wsMemo = { text: null, val: null };
const showAllWork = () => !!(workStatus() && workStatus().showAll); // 11-26 使用者 a-wke0yy：電腦端 show_all
// 12-22 首頁根治：剛讀到的工作狀態突然整份變空（上一份有好幾張交辦）→ 先用上一份、畫面寫清楚，最多留 10 分鐘（lib/workstatus.js holdSuddenEmpty）
let wsGoodText = '';
function workStatus() {
  const t0 = state.data && state.data.workStatusText;
  if (!t0) return null;
  const hold = holdSuddenEmpty(wsGoodText, t0, Date.now(), state.wsHeldSince);
  state.wsHeldSince = hold.heldSince;
  if (hold.text === t0) wsGoodText = t0;
  const t = hold.text;
  if (wsMemo.text !== t) {
    wsMemo = { text: t, val: readWorkStatus(t) };
    if (wsMemo.val) rememberLabels(wsMemo.val);
    setWorkDetail(wsMemo.val ? wsMemo.val.workDetail : 'index', !!(wsMemo.val && wsMemo.val.showAll));
    if (wsMemo.val && wsMemo.val.maskWords) setMaskWords(wsMemo.val.maskWords);
    Promise.resolve().then(() => enforceMinApp()).catch(() => {}); // 不擋 render，也不在解析途中重入 workStatus
  }
  return wsMemo.val;
}
// 引用目標是不是工作內容（引用工作內容的留言一定是工作留言，新舊版面都一樣）。m-＝對話串（work:true、被遮成工作、或自己排隊中的工作留言）、o-＝交辦、a-＝提問。查不到＝不是
function isWorkTargetId(id) {
  const s = String(id || '');
  if (!s) return false;
  const w = workStatus();
  if (/^o-/.test(s)) return !!(w && (w.orders || []).some((o) => o.id === s && (o.work || o.workTag)));
  if (/^a-/.test(s)) return !!(w && (w.asks || []).some((a) => a.id === s && (a.work || a.workTag)));
  const mine = state.ob.find((x) => x.id === s);
  if (mine && isWorkItem(mine)) return true;
  const t = chatThreads().find((x) => x.id === s);
  return !!t && isWorkThread(t);
}
// 檔案可用（讀得到、不超過 12 小時）才回傳；否則 null＝退回舊的 Live.md 狀態列
function usableWs() {
  const w = workStatus();
  return w && usable(w, nowMs()) ? w : null;
}

// P74 點推播跳到對應留言（m-，對話頁那一串）或交辦（o-，首頁看板那張卡）。資料還沒讀到就留著，之後每次重畫再找（最多 20 次）
const PUSH_REF_RE = /^(m-[a-z0-9]{8}|o-[a-z0-9]{6})$/;
function goPushRef(ref) {
  if (!PUSH_REF_RE.test(String(ref || ''))) return;
  state.pendingRef = ref; state.refTries = 0;
  const want = ref.startsWith('m-') ? 'chat' : 'home';
  if (state.locked) { state.wantTab = want; return; }
  if (state.tab !== want) setTab(want); else render();
}
function applyPendingRef() {
  const ref = state.pendingRef;
  const sel = ref.startsWith('m-') ? '[data-mid="' + ref + '"]' : '[data-card="' + ref + '"]'; // ref 已過 PUSH_REF_RE，不會是奇怪的選擇器
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (state.pendingRef !== ref) return;
    const el = document.querySelector(sel);
    if (!el) { if (++state.refTries >= 20) state.pendingRef = ''; return; }
    state.pendingRef = '';
    el.scrollIntoView({ block: 'center', behavior: scrollBehavior() });
    el.classList.add('kb-flash'); setTimeout(() => el.classList.remove('kb-flash'), 1600);
  }));
}
// 捲到那一串對話（from 已被 readWorkStatus 驗過是 m-編號格式，不會是奇怪的選擇器）
function scrollToThread(from) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const el = document.querySelector('[data-mid="' + from + '"]');
    if (el) el.scrollIntoView({ block: 'center', behavior: scrollBehavior() });
  }));
}
// 切到聊天頁，輸入框預填一句（不自動送出；已經在草稿裡就不重複加），有 from 的捲到那一串
function askPrefill(text, from) {
  if (!getDraft('chat').includes(text)) appendDraft('chat', text);
  setTab('chat');
  if (from) scrollToThread(from);
}
function seeThread(from) {
  setTab('chat');
  scrollToThread(from);
}
// 跳到問題頁那一題（沒有這題的卡片就只是切到問題頁）
function goQuestion(qid) {
  const tab = qtabFor(qid); // 已答的題落在「已答」
  state.qtab = tab;
  state.openQ = qid;
  setTab('todo');
  scrollToCard(qid);
}

// ---------- 狀態卡的展開：每一列、每個統計都是 button＋aria-expanded，展開狀態存在 state（render 整頁重畫也不會收起來） ----------
function wsToggle(key) {
  if (state.wsExp.has(key)) state.wsExp.delete(key);
  else state.wsExp.add(key);
  render();
}
const wsDomId = (key) => 'wsd-' + String(key).replace(/[^A-Za-z0-9_-]/g, '_');

// 展開後的詳情：一列一列「標籤：內容」，下面按鈕（到聊天問、題目類去回答、有對話的看對話）
function wsDetailPanel(key, d, opts = {}) {
  const dl = h('dl', { class: 'wi-dl' });
  for (const r of d.rows) dl.append(h('dt', { text: r.label }), h('dd', { text: r.value }));
  const go = (f) => () => { if (opts.before) opts.before(); f(); }; // o-6dnuav：聊天頁浮層裡按了要先收起浮層
  const acts = h('div', { class: 'wi-actions' }, h('button', { class: 'btn small', type: 'button', text: '到' + AGENT_NAME + '聊天問', onclick: go(() => askPrefill(d.ask, opts.from)) }));
  if (opts.qid) acts.append(h('button', { class: 'btn ghost small', type: 'button', text: '去回答', onclick: go(() => goQuestion(opts.qid)) }));
  if (opts.from) acts.append(h('button', { class: 'btn ghost small', type: 'button', text: '看對話 ›', onclick: go(() => seeThread(opts.from)) }));
  return h('div', { class: 'wi-detail', id: wsDomId(key) }, dl, acts);
}

// 一列可展開的項目：按鈕本身（aria-expanded）＋展開後的詳情
function wsRow(key, cls, kids, detailFn, said = null) {
  const open = state.wsExp.has(key);
  const btn = h('button', { class: 'wi expandable' + (cls ? ' ' + cls : ''), type: 'button', 'aria-expanded': open ? 'true' : 'false', 'aria-controls': open ? wsDomId(key) : null, onclick: () => wsToggle(key) },
    ...kids, h('span', { class: 'chev', 'aria-hidden': 'true', text: open ? '⌄' : '›' }));
  return h('div', { class: 'wi-wrap' }, btn, saidRow(said), open ? detailFn() : null);
}

// P72 F3：「你說：<原話前 30 字>（HH:MM）›」，點了到聊天頁那一串。找不到原話、工作類 → 不畫（saidFor 回 null）
function homeThreads() {
  return state.data ? chatThreads() : [];
}
function itemSaid(item, seen) {
  const w = usableWs();
  return jobSaid(item, { threads: homeThreads(), orders: w && w.orders ? w.orders : [], seen });
}
function saidRow(s) {
  if (!s) return null;
  const txt = '你說：' + s.text + (s.time ? '（' + s.time + '）' : '');
  if (!s.from) return h('div', { class: 'wi-said static', text: txt });
  return h('button', { class: 'wi-said', type: 'button', 'aria-label': txt + '，看這串對話', onclick: () => seeThread(s.from) },
    h('span', { class: 'wi-said-text', text: txt }), h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' }));
}

// 今天做完（或沒做完）的一列
function wsDoneRow(d, opts) {
  const kids = [
    h('span', { class: 'wi-dot ' + (d.ok ? 'done' : 'fail'), 'aria-hidden': 'true' }),
    h('span', { class: 'wi-main' }, h('span', { class: 'wi-name', text: d.name }), h('span', { class: 'wi-sub', text: [clockText(d.endedMs), d.code].filter(Boolean).join('・') }), d.result ? h('span', { class: 'wi-prog', text: d.result }) : null),
    h('span', { class: 'wi-note ' + (d.ok ? 'done' : 'fail'), text: d.ok ? '做完了' : '沒做完' }),
  ];
  const key = 'd:' + (d.id || d.name);
  return wsRow(key, d.ok ? '' : 'clickable', kids, () => wsDetailPanel(key, doneDetail(d, nowMs()), { from: d.from }), itemSaid(d, opts && opts.seen instanceof Set ? opts.seen : null));
}

// 狀態卡「點開」的細節（狀態不明、下一步、各種時間、健康狀態）；v71 卡與 v72 的電腦狀態一行共用
function wsOpenPanel(p, w, dv) {
  const sy = currentSync(p, new Date());
  const more = h('div', { class: 'wc-open' });
  if (dv.unknown.length) {
    more.append(h('div', { class: 'wc-sec', text: '狀態不明（太久沒結束）' }), ...dv.unknown.map((u) => h('div', { class: 'wc-done' }, h('span', { class: 'wc-dname', text: u.name }), u.sub ? h('span', { class: 'wi-sub', text: u.sub }) : null)));
  }
  if (dv.next) more.append(h('div', { class: 'wc-sec', text: '下一步' }), h('div', { class: 'wc-line3', text: dv.next }));
  more.append(h('div', { class: 'hint', text: '電腦最後推送 ' + (sy.pc ? sy.pc.time : '—') + '｜狀態檔 ' + clockText(w.generatedMs) + '｜手機同步 ' + (state.data.fetchedAt ? dayTime(state.data.fetchedAt, new Date()) : '—') }),
    h('button', { class: 'btn ghost small', type: 'button', text: '健康狀態 ›', onclick: () => setTab('health') }));
  return more;
}

// 聊天頁：膠囊下面一條細列「N 件在跑・最快 HH:MM 做完 ›」；沒工作在跑不顯示。
// o-6dnuav（11-12）：以前點開的清單畫在整串對話的最上面，聊天頁平常停在最底下，所以只看到畫面跳一下、看不到清單。
// 改成浮層掛在置頂那條正下方（不推動對話、自己捲動），每件：名稱、誰在做、已跑多久、預計完成、狀態；點一件展開詳情（可跳那則留言）；再點那條或「收合」收起。
const RUN_WORK_LABELS = new Set(['在做什麼', '開始', '最後消息', '預計完成', '目前狀況']); // 工作類詳情只留這幾欄
function closeRunPanel() { state.runOpen = false; }
function runPanelItem(e, now) {
  const { item, view } = e;
  const r = runPanelRow(item, view, now);
  const key = 'p:' + (item.id || item.name);
  const open = state.wsExp.has(key);
  const btn = h('button', { class: 'wi expandable runitem', type: 'button', 'aria-expanded': open ? 'true' : 'false', 'aria-controls': open ? wsDomId(key) : null, onclick: () => wsToggle(key) },
    h('span', { class: 'wi-dot ' + r.tone, 'aria-hidden': 'true' }),
    h('span', { class: 'wi-main' }, h('span', { class: 'wi-name', text: r.name }), r.meta ? h('span', { class: 'wi-sub', text: r.meta }) : null, r.step ? h('span', { class: 'wi-prog', text: r.step }) : null),
    r.note ? h('span', { class: 'wi-note ' + r.tone, text: r.note }) : null,
    h('span', { class: 'chev', 'aria-hidden': 'true', text: open ? '⌄' : '›' }));
  let detail = null;
  if (open) {
    const d = runDetail(item, view, now);
    const dd = r.work ? { rows: d.rows.filter((x) => RUN_WORK_LABELS.has(x.label)).map((x) => (x.label === '在做什麼' ? { ...x, value: '一件工作' } : x)), ask: '一件工作現在做到哪了？' } : d;
    detail = wsDetailPanel(key, dd, { from: r.from, before: closeRunPanel });
  }
  return h('div', { class: 'wi-wrap' }, btn, detail);
}
function chatRunRow() {
  const w = usableWs();
  const runIds = w ? kanbanModel(w).runJobs.map((j) => j.id) : []; // 12-22：跟首頁「在跑」同一份清單
  const line = w ? chatRunLine(w, nowMs(), runIds) : null;
  if (!line) return null;
  const now = nowMs();
  const open = state.runOpen;
  const bar = h('div', { class: 'runbar' + (open ? ' open' : '') }, h('button', { class: 'runline', type: 'button', 'aria-expanded': open ? 'true' : 'false', 'aria-controls': open ? 'runpanel' : null, onclick: () => { state.runOpen = !state.runOpen; render(); } },
    h('span', { class: 'wi-dot ' + dotClass(w, now), 'aria-hidden': 'true' }), h('span', { class: 'runtext', text: open ? line.replace(/ ›$/, ' ⌃') : line })));
  if (open) {
    const items = detailView(w, { now }).items.filter((x) => runIds.includes(x.item.id));
    bar.append(h('div', { class: 'runpanel', id: 'runpanel', role: 'region', 'aria-label': '在跑的工作' },
      h('div', { class: 'wc-sec', text: '在跑的工作（點一件看詳情）' }),
      h('div', { class: 'wc-items' }, ...items.map((e) => runPanelItem(e, now))),
      h('button', { class: 'runclose', type: 'button', text: '收合 ⌃', onclick: () => { closeRunPanel(); render(); } })));
  }
  return [bar];
}

// ---------- 首頁版面：11-28 使用者手機選「刪掉」v71／v72，只剩看板（five 只能用網址 ?layout=five 臨時開）。p72 的純函式看板還在用 ----------
const HOME_LAYOUT_KEY = 'agent.homelayout';
function curLayout() {
  if (demo && params.get('home')) return resolveLayout(params.get('home'));
  let raw = '';
  try { raw = ls.getItem(HOME_LAYOUT_KEY) || ''; } catch (e) { /* 讀不到就用預設 */ }
  return resolveLayout(raw); // 11-08 a-hbem8n：預設看板
}

// 提問、交辦的標籤快取（聊天泡泡「回答：…」「交辦：…」用；電腦端結案後就沒有了，所以記在手機）
const LABEL_KEY = 'agent.p72labels';
let p72LabelMap = null;
// 只存編號→前 20 字（lib/p72home.js LABEL_MAX）。開了 PIN 就不寫進 localStorage（其他敏感快取開 PIN 都是加密或不存），只放記憶體；
// 「清除這台手機的資料」會刪掉（lib/local.js KEYS.p72labels）並把記憶體設回 null
const labelsPersist = () => !(state.cfg && state.cfg.pin);
function p72Labels() {
  if (p72LabelMap) return p72LabelMap;
  p72LabelMap = {};
  if (labelsPersist()) { try { p72LabelMap = JSON.parse(ls.getItem(LABEL_KEY)) || {}; } catch (e) { p72LabelMap = {}; } }
  return p72LabelMap;
}
function rememberLabels(w) {
  const next = mergeLabels(p72Labels(), w);
  if (JSON.stringify(next) === JSON.stringify(p72LabelMap)) return;
  p72LabelMap = next;
  try { if (labelsPersist()) ls.setItem(LABEL_KEY, JSON.stringify(next)); else ls.removeItem(LABEL_KEY); } catch (e) { /* 存不了就只在這次有效 */ }
}

// ---------- 按錯復原（11-08 a-dh553q）：按下後先等幾秒（設定頁可調，預設 2 秒，關＝馬上送），底部提示條「已選：○○　復原」 ----------
const undoHold = createHold({ onChange: () => { state.obRev++; renderUndoBar(); render(); } }); // obRev++：卡片的「已選」狀態（p72Sends）要跟著變
const holdMs = () => (demo && params.get('hold') != null ? Math.max(0, Number(params.get('hold')) || 0) : readHoldS(ls)) * 1000;
// preview：只給卡片先顯示「已選」用（不進寫入紀錄）；send：時間到、切走、按別張卡時才呼叫，真的建寫入紀錄並送
// text：提示條整句（沒給就是「已選：<label>」）；題庫題點一下送出用「已答『題目短名』：A 標題」（11-20）
function holdSend(key, label, preview, send, text = '') {
  const r = undoHold.hold({ key, label: holdLabel(label), text, ms: holdMs(), item: preview, commit: send });
  if (r === 'held') { buzz(); hideToast(); }
}
const previewItem = (id, text) => { try { return createItem('chat', { content: replyContent(id, text) }, Date.now()); } catch (e) { return null; } };
function hideToast() { const t = $('toast'); if (t) { t.hidden = true; clearTimeout(toastTimer); toastSticky = false; } }
function renderUndoBar() {
  const bar = $('undobar');
  if (!bar) return;
  const p = undoHold.pending();
  if (!p) { bar.hidden = true; bar.classList.remove('paused'); return; }
  const txt = bar.querySelector('.ub-text'), prog = bar.querySelector('.ub-prog');
  const line = p.text || '已選：' + p.label;
  if (txt.textContent !== line) txt.textContent = line;
  bar.classList.toggle('paused', !!p.paused);
  if (!p.paused && bar.dataset.k !== String(p.startAt)) { // 每次重新計時（含放開後繼續）重跑倒數條
    bar.dataset.k = String(p.startAt);
    prog.style.animation = 'none'; void prog.offsetWidth; // 重設動畫
    prog.style.animation = 'ub-shrink ' + p.left + 'ms linear forwards';
    prog.style.transform = 'scaleX(' + (p.left / p.ms) + ')';
  }
  bar.hidden = false;
}
function setupUndoBar() {
  const bar = $('undobar');
  if (!bar) return;
  bar.querySelector('.ub-btn').addEventListener('click', () => {
    if (!undoHold.undo()) return;
    buzz();
    toast('已復原，沒有送出');
  });
  bar.addEventListener('pointerdown', () => undoHold.pause());
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) bar.addEventListener(ev, () => undoHold.resume());
  // 離開 App（切走、鎖螢幕、關掉）：當作已經決定，馬上送，免得答案卡在手機裡
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') undoHold.flush(); });
  window.addEventListener('pagehide', () => undoHold.flush());
}

// 本機送出紀錄 → 每個編號送過什麼（outbox 變了才重算）
let lsMemo = { rev: -1, val: new Map() };
function p72Sends() {
  if (lsMemo.rev !== state.obRev) {
    const p = undoHold.pending(); // 按錯復原等待中的那一筆也算（卡片先顯示「已選」），狀態標 held
    lsMemo = { rev: state.obRev, val: localSends(p && p.item ? [...state.ob, { ...p.item, state: 'held' }] : state.ob) };
  }
  return lsMemo.val;
}

// 送一則回送：走聊天送出管道（outbox chat，重送不重複），內容前綴 ↩a-／↩o-
// P74 json 模式：hubReply 讓它變成 answer／order_op 檔（不再寫 ↩…｜ 行）；hubOpt＝選項按鈕的序號（1 起算，手打答案沒有）
// 首頁驗收按通過：立刻回饋，卡片移到剛完成。名稱存進送出紀錄，電腦結案、清單沒有這件之後還顯示得出來
const UNDO_TEXT = '還原：按錯了，請放回待驗收';
function acceptOrder(o) { // 按錯復原：先等幾秒（lib/undohold.js），時間到才真的送
  holdSend(o.id, '通過，結案', previewItem(o.id, ORDER_TEXT.ok), () => acceptOrderNow(o));
}
function acceptOrderNow(o) {
  enqueue('chat', hubPayload({ content: replyContent(o.id, ORDER_TEXT.ok), hubReply: true, orderTitle: plainTitle(o.title) }));
  toast('✅ 已結案，放到「剛完成」；按錯可以按還原' + (isOffline() ? '｜沒網路，連上會自動送' : ''));
  render();
}
// 12-17 Q518 A：權限確認卡（電腦帶 sign.n）按選項時，先用這支手機的簽章金鑰簽，再照原路送。沒金鑰／簽不出來照樣送答案，電腦會當成拒絕
// 12-22：relay＝{ask: 按下當時畫在畫面上的那張卡, confirmed: 有沒有按第二次, pre: 按下時就開始簽的結果}。只簽那一份，不重新去讀最新資料（等復原的幾秒內卡片可能被換掉）
const relayPresign = (ask, text, hubOpt, confirmed) => presign({ ask, choice: ask.opts[hubOpt - 1] == null ? text : ask.opts[hubOpt - 1], opt: hubOpt, confirmed: confirmed === true, store: relayKeys });
function sendReply(id, text, okMsg, hubOpt, relay = null) {
  const ra = relay && relay.ask && relay.ask.sign && relay.ask.id === id && Number.isInteger(hubOpt) ? relay.ask : null; // 沒帶卡就照一般答案送（電腦那邊沒簽章就拒絕，不會放行）
  if (ra) {
    const finish = (r) => {
      if (r.err) toast(r.err.code === 'no_key' ? '⚠ 這支手機還沒產生權限簽章金鑰（設定 → 進階），電腦會當成拒絕' : '⚠ 簽章失敗，電腦會當成拒絕');
      sendReplyNow(id, text, okMsg, hubOpt, r.err ? null : r.psig);
    };
    const pre = relay.pre || relayPresign(ra, text, hubOpt, relay.confirmed);
    if (pre.done) finish(pre); // 已經簽好：當場寫進待送清單，鎖螢幕也來得及
    else pre.promise.then(finish);
    return;
  }
  sendReplyNow(id, text, okMsg, hubOpt, null);
}
function sendReplyNow(id, text, okMsg, hubOpt, psig) {
  const work = workChatState({ five: fiveOn(), pill: state.workPill, ctx: state.chatCtx }).on;
  enqueue('chat', hubPayload({ content: replyContent(id, text), hubReply: true, ...(Number.isInteger(hubOpt) ? { hubOpt } : {}), ...(psig ? { psig } : {}), ...(work ? { needs: 'local_login' } : {}) }));
  if (!/^a-/.test(String(id))) toast('✅ ' + (okMsg || '已送出') + ' ' + hhmm(Date.now()) + '｜' + (isOffline() ? '沒網路，連上會自動送' : '送出中')); // 11-20：決定卡答完的回饋寫在卡片上，不再跳飄浮提示
  render();
}
// 按鈕回送（選項、是／不是、選 X、還原）：先等幾秒才送，可以復原；時間到才走 sendReply。自己打字的回答直接 sendReply，不等
function pressReply(id, text, okMsg, hubOpt, label, holdText = '') {
  holdSend(id, label || text, previewItem(id, text), () => sendReply(id, text, okMsg, hubOpt), holdText);
}
// 12-22 權限確認卡：把按下當時畫的那張卡一起帶去簽（confirmed＝高風險按過第二次）
function pressRelay(a, word, i, confirmed) {
  const pre = a.sign ? relayPresign(a, word, i + 1, confirmed) : null; // 按下就先簽，不等倒數
  holdSend(a.id, word, previewItem(a.id, word), () => sendReply(a.id, word, '答案已送出', i + 1, { ask: a, confirmed, pre }), '已選：' + word);
}

// 選項按鈕（題庫題與決定卡共用）：標題粗＋下一行後果＋「建議」標籤。key 有就在左邊顯示代號（題庫題），決定卡沒有代號；rec＝建議的（實心藍、排第一顆）
function optBtn({ key = '', title, desc = '', rec = false, on = false, onclick, aria = '' }) {
  const b = h('button', { class: 'opt' + (rec ? ' rec' : '') + (on ? ' on' : ''), type: 'button', 'aria-pressed': on ? 'true' : 'false', onclick },
    key ? h('span', { class: 'okey', text: key }) : null,
    h('span', { class: 'olabel' },
      h('span', { class: 'otext', text: title }),
      rec ? h('span', { class: 'tag orec', text: '建議' }) : null,
      desc ? h('span', { class: 'odesc', text: desc }) : null));
  b.setAttribute('aria-label', aria || (key ? key + '：' : '') + title + (desc ? '，' + desc : '') + (rec ? '，建議' : ''));
  return b;
}

const p72Toggle = (key) => { if (state.p72.sets.has(key)) state.p72.sets.delete(key); else state.p72.sets.add(key); render(); };

// ① 提問卡一張
// 提問全文（11-08 m-3j7eyfwo）：短的照舊整段；長的字小一號、先收成 4 行，畫好後量一次，真的超出才出「展開全文／收起」
const askOpen = new Set();
function askQuestionEls(a) {
  if (!isLongAsk(a.q)) return [h('div', { class: 'pc-q', text: a.q })];
  const open = askOpen.has(a.id);
  const q = h('div', { class: 'pc-q long' + (open ? '' : ' clamp4'), text: a.q });
  const btn = h('button', { class: 'pc-more', type: 'button', hidden: !open, 'aria-expanded': open ? 'true' : 'false', text: open ? '收起' : '展開全文',
    onclick: () => {
      const now = !askOpen.has(a.id);
      if (now) askOpen.add(a.id); else askOpen.delete(a.id);
      q.classList.toggle('clamp4', !now);
      btn.textContent = now ? '收起' : '展開全文';
      btn.setAttribute('aria-expanded', now ? 'true' : 'false');
    } });
  if (!open && typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      if (!q.isConnected) return;
      if (q.scrollHeight > q.clientHeight + 2) btn.hidden = false;
      else q.classList.remove('clamp4'); // 4 行放得下：不收、不出按鈕
    });
  }
  return [q, btn];
}

function askCardEl(c, now) {
  const a = c.ask;
  const phase = c.phase;
  const card = h('section', { class: 'pcard ask ' + c.type + (phase.tone ? ' tone-' + phase.tone : ''), 'aria-label': '等你一句話' });
  if (c.type === 'job') {
    const e = c.job;
    card.append(h('div', { class: 'pc-who', text: '背景工作' + (e.sinceMs != null ? '・' + waitedText(e.sinceMs, now) : '') }),
      h('div', { class: 'pc-q', text: e.title }), h('div', { class: 'pc-note', text: clip20(e.reason, 60) }), // 標題一行、原因小字（原因常常很長，還夾檔案路徑）
      h('div', { class: 'pc-actions' }, h('button', { class: 'btn small', type: 'button', text: '到' + AGENT_NAME + '聊天問', onclick: () => askPrefill(e.ask, null) })));
    return card;
  }
  // 掛在交辦底下的提問：寫出是關於哪件交辦（工作類交辦不顯示名稱）
  const about = c.type === 'ask' && c.order && !c.order.work ? '・關於「' + clip20(c.order.title, 14) + '」' : '';
  const who = a.toText + (c.type === 'ask' ? ' 問' + about + (a.sinceMs != null ? '・' + waitedText(a.sinceMs, now) : '') : '');
  card.append(h('div', { class: 'pc-who' }, h('span', { text: who }), a.workTag ? h('span', { class: 'work-chip', text: '工作' }) : null));
  if (c.type === 'pc') {
    // 12-22 m-rln2uhp2：寫實際在等什麼、為什麼不能在手機按（原本只寫「手機答不了這種」）
    card.append(h('div', { class: 'pc-q', text: a.q }));
    if (a.say) card.append(h('div', { class: 'pc-bg', text: 'Claude 的說法：' + a.say }));
    if (a.reason) card.append(h('div', { class: 'pc-bg pc-reason' }, h('b', { text: '為什麼不能在這裡按：' }), h('span', { text: a.reason })));
    return card;
  }
  if (c.type === 'work') {
    card.append(h('div', { class: 'pc-q', text: a.q }));
    // 11-08 a-hw9nbo ②：真的工作題，電腦判定選項本身乾淨才會帶選項來；題目照舊遮，按鈕直接按（不顯示答案原文）
    if (a.opts && a.opts.length) {
      if (phase.key === 'open' || phase.key === 'work') {
        card.append(h('div', { class: 'pc-note', text: '細節在電腦；已經知道是哪件，可以直接按' }),
          h('div', { class: 'pc-opts', role: 'group', 'aria-label': '選項' }, ...a.opts.map((o, i) => h('button', { class: 'btn pc-opt ghost', type: 'button', onclick: () => pressReply(a.id, o, '答案已送出', i + 1) }, h('span', { text: o })))));
      } else card.append(h('div', { class: 'pc-phase ' + (phase.tone || ''), role: 'status', text: phase.text }));
    } else card.append(h('div', { class: 'pc-note', text: '這是工作的事，請到電腦處理' }));
    return card;
  }
  card.append(...askQuestionEls(a));
  if (a.bg) card.append(h('div', { class: 'pc-bg', text: a.bg })); // 11-20：前情顯示在題目下面（14px、不灰、不收）
  const said = c.order ? saidFor({ said: c.order.said, saidMs: c.order.saidMs, from: c.order.from, work: c.order.work }, homeThreads()) : null;
  if (said) card.append(saidRow(said));
  const editing = state.p72.edit === a.id;
  if (a.sign && (phase.key === 'open' || phase.key === 'failed')) {
    card.classList.add('relay');
    card.append(...relayAskEls(a));
    if (phase.key === 'failed') card.append(h('div', { class: 'pc-phase warn', role: 'status', text: phase.text }));
    return card;
  }
  if (phase.key === 'open' || editing) {
    card.append(...askOptionEls(a, editing ? phase.answer : '', editing));
    return card;
  }
  // 答完的卡（11-20 2.4）：題目／「✓ 你答了：…」／狀態＋「改答案」，留在原位
  const ans = String(phase.answer || '').replace(/^改答[：:]\s*/, '');
  if (ans) card.append(h('div', { class: 'pc-answer', text: '✓ 你答了：' + clip20(ans, 30) }));
  const canEdit = !a.sign && ['held', 'queued', 'sending', 'sent', 'received', 'stuck'].includes(phase.key) && a.opts.length > 0;
  card.append(h('div', { class: 'qa-foot' },
    h('span', { class: 'pc-phase ' + (phase.tone || ''), role: 'status', text: askStageText(phase) }),
    canEdit ? h('button', { class: 'btn ghost small', type: 'button', text: '改答案', onclick: () => { state.p72.edit = a.id; render(); } }) : null));
  if (phase.askHey) card.append(h('div', { class: 'pc-actions' }, h('button', { class: 'btn small', type: 'button', text: '問' + AGENT_NAME, onclick: () => askPrefill(phase.refused
    ? '「' + clip20(a.q) + '」我改答成「' + clip20(phase.tried) + '」，但沒被採用，幫我看現在還能不能改' : '我回答了「' + clip20(a.q) + '」，但對方好像還沒收到，幫我看一下', null) })));
  if (phase.key === 'failed' || phase.outboxHint) card.append(h('div', { class: 'pc-actions' }, h('button', { class: 'btn ghost small', type: 'button', text: '到送出紀錄 ›', onclick: () => { state.mfilter = 'failed'; setTab('mine'); } })));
  return card;
}
// 答完的四段狀態字（11-20）：已存手機 → 已送出，等電腦收 → 電腦收到了 → 已照做（有結果才有）。這裡只管決定卡階段，其他照 askPhase 的字
function askStageText(phase) {
  switch (phase.key) {
    case 'queued': return '已存手機' + (isOffline() ? '，連上自動送' : '');
    case 'received': return '電腦收到了';
    default: return phase.text;
  }
}
// 決定卡的選項＋建議理由＋不回的話＋自己寫（open 與「改答案」共用）。選項跟題庫題同一個元件（optBtn）：標題粗＋下一行後果＋建議標籤，建議的排第一顆
function askOptionEls(a, prev, edit) {
  const out = [];
  const recIdx = a.opts.length ? (a.rec != null ? a.rec : suggestedIndex(a)) : -1;
  const order = a.opts.map((_, i) => i);
  if (recIdx > 0) { order.splice(order.indexOf(recIdx), 1); order.unshift(recIdx); }
  const prevText = String(prev || '').replace(/^改答[：:]\s*/, '').trim();
  if (a.opts.length) {
    out.push(h('div', { class: 'opts askopts', role: 'group', 'aria-label': edit ? '改成哪一個' : '選項' }, ...order.map((i) => optBtn({
      title: a.opts[i], desc: (a.optNotes || [])[i] || '', rec: i === recIdx, on: edit && a.opts[i] === prevText,
      onclick: () => {
        if (edit) state.p72.edit = null;
        // P79 F3-01：前一筆還在復原倒數（沒送出）就等於第一次答，不加前綴；已經送過的才是改答
        const redo = edit && (a.answered === true || localSends(state.ob).has(a.id));
        pressReply(a.id, (redo ? '改答：' : '') + a.opts[i], '答案已送出', i + 1, a.opts[i], '已答『' + shortTitle(a.q, 10) + '』：' + a.opts[i]);
      },
    }))));
  }
  if (a.why || a.ifNo) {
    out.push(h('div', { class: 'qfacts' },
      a.why ? h('div', { class: 'qfact' }, h('b', { text: '建議：' }), h('span', { text: a.why })) : null,
      a.ifNo ? h('div', { class: 'qfact qifno' }, h('b', { text: '不回的話：' }), h('span', { text: a.ifNo })) : null));
  }
  if (edit) {
    out.push(h('button', { class: 'pc-link', type: 'button', text: '先不改', onclick: () => { state.p72.edit = null; render(); } }));
    return out;
  }
  const typing = state.p72.typing === a.id;
  if (!typing) out.push(h('button', { class: 'pc-link', type: 'button', text: '自己寫…', onclick: () => { state.p72.typing = a.id; render(); } }));
  else {
    const area = draftArea('ask-' + a.id, '寫你的答案', 2);
    out.push(area, h('div', { class: 'pc-actions' },
      h('button', { class: 'btn small', type: 'button', text: '送出', onclick: () => {
        const v = area.ta.value.trim();
        if (!v) { toast('請先寫點內容', true); return; }
        clearDraft('ask-' + a.id);
        state.p72.typing = null;
        sendReply(a.id, v, '答案已送出');
      } }),
      h('button', { class: 'btn ghost small', type: 'button', text: '先不寫', onclick: () => { state.p72.typing = null; render(); } })));
  }
  return out;
}
// 12-22 m-rln2uhp2：權限確認卡。內容全部來自 a.rd（簽章簽的就是它）；長的要先展開全文、高風險的要按第二次，內容不完整只能拒絕
const relaySeen = new Set(); // 展開過全文的卡（relayKey：內容一變就要重看）
let relayAsk2 = ''; // 正在等第二次確認的卡（relayKey）
let relayAsk2At = 0; // 跳出第二次確認的時間：0.7 秒內的點擊不算，免得連點兩下就穿過去
function relayAskEls(a) {
  const c = readRd(a.rd);
  const key = relayKey(a);
  const out = [];
  if (c) {
    out.push(h('dl', { class: 'relay-rows' }, ...relayRows(c).flatMap((r) => [h('dt', { text: r.label }), h('dd', { class: r.tone || '', text: r.text })])));
    const long = isLongFull(c);
    const open = !long || relaySeen.has(key);
    out.push(h('div', { class: 'relay-full-head', text: '完整內容（' + c.chars.toLocaleString('en-US') + ' 字' + (c.masked ? '，遮了 ' + c.masked + ' 處' : '') + '）' }));
    if (open) out.push(h('pre', { class: 'relay-full', tabindex: '0', text: c.full }));
    else out.push(h('button', { class: 'btn ghost small relay-open', type: 'button', text: '展開全文', onclick: () => { relaySeen.add(key); render(); } }));
  }
  const press = (word, confirmed) => {
    const i = a.opts.indexOf(word);
    if (i < 0) { toast('這張卡的選項不對，請到電腦按', true); return; }
    relayAsk2 = '';
    pressRelay(a, word, i, confirmed);
  };
  const gate = allowGate(a, { opened: relaySeen.has(key), confirmed: relayAsk2 === key });
  const deny = () => h('button', { class: 'btn ghost relay-deny', type: 'button', text: '拒絕', onclick: () => press('拒絕', false) });
  if (gate.need === 'rd' || gate.need === 'open') {
    out.push(h('div', { class: 'pc-phase warn', role: 'status', text: gate.text }), h('div', { class: 'relay-btns' }, deny()));
  } else if (gate.need === 'confirm') {
    out.push(h('div', { class: 'relay-btns' }, deny(), h('button', { class: 'btn relay-allow', type: 'button', text: '允許…', onclick: () => { relayAsk2 = key; relayAsk2At = Date.now(); render(); } })));
  } else if (c.hi) {
    out.push(h('div', { class: 'relay-confirm', role: 'alertdialog', 'aria-label': '再確認一次' },
      h('div', { class: 'relay-confirm-t', text: '再確認一次：' + c.act + '。' + c.undo + '。' }),
      h('div', { class: 'relay-btns' }, h('button', { class: 'btn ghost', type: 'button', text: '先不要', onclick: () => { relayAsk2 = ''; render(); } }),
        h('button', { class: 'btn danger relay-allow2', type: 'button', text: '確定允許', onclick: () => { if (Date.now() - relayAsk2At >= 700) press('允許', true); } }))));
  } else out.push(h('div', { class: 'relay-btns' }, deny(), h('button', { class: 'btn relay-allow', type: 'button', text: '允許', onclick: () => press('允許', false) })));
  if (a.ifNo) out.push(h('div', { class: 'pc-note', text: a.ifNo.replace(/^(?!不回的話)/, '不回的話：') }));
  return out;
}
const clip20 = (s, n = 20) => { const a = [...String(s || '')]; return a.length > n ? a.slice(0, n).join('') + '…' : a.join(''); };

// 交辦卡成品（11-08 m-x724w2lz）：檔名已發佈到手機（mobile/reviews/index.json）→ 藍色連結；沒發佈 →「只在電腦」；索引還沒讀到 → 只寫檔名（讀到後重畫）
function publishedDoc(pv) {
  if (!pv || pv.kind !== 'text' || !docs.index) return null;
  const name = String(pv.full || pv.text || '').split(/[\\/]/).filter(Boolean).pop() || '';
  return docs.index.has(name) ? name : null;
}
// 成品是不是檔名（最後一段有副檔名）：「線上版本 abc；設定可一鍵關」這種文字成品不標「只在電腦」（11-08 實測看到）
function looksLikeFile(pv) {
  const name = String(pv.full || pv.text || '').split(/[\\/]/).filter(Boolean).pop() || '';
  return /\.[A-Za-z0-9]{1,6}$/.test(name.trim());
}
function proofRow(pv, o, label) {
  const row = h('div', { class: 'oc-proof' }, h('span', { text: label }));
  if (pv.kind === 'review') row.append(h('button', { class: 'btn ghost small', type: 'button', text: '打開文件', onclick: () => openReview(pv.path, plainTitle(o.title)) }));
  else if (pv.kind === 'link') {
    // 11-10 大查核：成品是本 App 的 #doc= 網址時，原本只顯示被截斷的網址「birdiebir.github.io/agent-dashboard/app/…」，看不出是哪份文件；改顯示文件名稱（點了照樣在 App 內開）
    const doc = docFromHref(pv.href, location.href);
    row.append(doc ? h('a', { class: 'doclink', href: docHash(doc), text: doc }) : h('a', { href: pv.href, target: '_blank', rel: 'noopener noreferrer', text: pv.text }));
  }
  else {
    const doc = publishedDoc(pv);
    if (doc) row.append(h('a', { class: 'doclink', href: docHash(doc), text: doc }));
    else {
      row.append(h('span', { class: 'oc-path', title: pv.full, text: pv.text }));
      if (docs.index && looksLikeFile(pv)) row.append(h('span', { class: 'docpc', text: PC_LABEL })); // append(null) 會印出「null」；不是檔名的文字成品不標
    }
  }
  return row;
}

// ③ 交辦卡一張
function orderCardEl(c, now, { compact = false, decisions = [] } = {}) {
  const o = c.order;
  const card = h('section', { class: 'pcard order st-' + c.state + (c.stage.flag ? ' flag-' + c.stage.flag : ''), 'aria-label': '交辦：' + o.title });
  const stateText = c.state === 'received' && c.overlay && c.overlay.intent === 'yes' ? '收到' : o.stateText;
  card.append(h('div', { class: 'oc-head' }, h('h3', { class: 'oc-title', text: compact ? plainTitle(o.title) : o.title }), o.workTag ? h('span', { class: 'work-chip', text: '工作' }) : null, h('span', { class: 'oc-state' + (c.stage.flag ? ' flag' : ''), text: stateText })));
  if (c.stage.idx >= 0 && compact) { /* 首頁看板：欄位已經說明狀態，不再畫狀態條 */ }
  else if (c.stage.idx >= 0) {
    card.append(h('ol', { class: 'stbar', 'aria-label': '進度：' + STAGES.map((s, i) => (i === c.stage.idx ? '目前' : '') + s).join('、') },
      ...STAGES.map((s, i) => h('li', { class: i < c.stage.idx ? 'done' : i === c.stage.idx ? 'cur' : 'todo' }, h('span', { class: 'sb-mark', 'aria-hidden': 'true', text: i < c.stage.idx ? '✓' : i === c.stage.idx ? '●' : '○' }), h('span', { text: s })))));
    if (c.stage.flag) card.append(h('div', { class: 'oc-flag', text: c.stage.flag === 'user' ? '⚑ 等你' : '⚑ 等別人或時間' }));
  } else card.append(h('div', { class: 'oc-guess', text: '我猜這是你交辦的事？' }));
  const rows = compact ? noteRows(o.note) : null; // 首頁驗收（11-07 m-yzw2s8kx）：你要的／結果／怎麼驗／效益
  if (c.said && !rows) card.append(saidRow(c.said)); // append(null) 會印出「null」
  const optRow = rows ? rows.find((r) => r.label === '選項') : null; // 決定型：選項變按鈕，不當一行字
  const opts = noteOptionsOf(o.note); // 審查 #5：任何版面都畫選項按鈕，不會只剩「OK，結案」
  if (rows) {
    const lines = (c.said && c.said.text ? [{ label: '你要的', text: c.said.text }] : []).concat(rows.filter((r) => r !== optRow));
    card.append(linkDocsIn(h('div', { class: 'oc-note oc-lines' }, ...lines.map((r) => h('div', { class: 'oc-line' }, h('b', { text: r.label + '：' }), h('span', { text: r.text }))))));
  } else if (o.note) card.append(linkDocsIn(h('div', { class: 'oc-note', text: o.note })));
  const pv = proofView(o.proof);
  if (pv && compact && c.buttons === 'delivered') {
    // 驗收卡的成品一行（11-08 m-x724w2lz）：不再叫「給 Agent 的細節」（使用者看不懂、以為要看）；
    // 已發佈到手機的檔名是藍色連結、點了在 App 內讀，沒發佈的寫「只在電腦」
    card.append(proofRow(pv, o, pv.kind === 'text' && !looksLikeFile(pv) ? '成品：' : '完整文件：')); // 11-09 m-t7kg4fte：不是每件事都有文件，文字成品不叫「完整文件」
  } else if (pv && pv.kind === 'review') card.append(h('div', { class: 'oc-proof' }, h('button', { class: 'btn small', type: 'button', text: pv.text, onclick: () => openReview(pv.path, plainTitle(o.title)) })));
  else if (pv && compact && pv.kind === 'text' && !publishedDoc(pv)) card.append(h('div', { class: 'oc-proof path' }, h('span', { class: 'hint', text: rows ? '結論都寫在這張卡上，手機就能決定；完整文件在電腦。' : '成品在電腦上，手機打不開，要回電腦看。' })));
  else if (pv) card.append(proofRow(pv, o, '成品：'));
  if (c.overlay) {
    card.append(h('div', { class: 'pc-phase ' + (c.overlay.tone || ''), role: 'status', text: c.overlay.text }));
    if (c.overlay.askHey) card.append(h('div', { class: 'pc-actions' }, h('button', { class: 'btn small', type: 'button', text: '問' + AGENT_NAME, onclick: () => askPrefill('我對「' + o.title + '」按了回覆，但對方好像還沒收到，幫我看一下', null) })));
    if (c.overlay.intent === 'pick' && c.overlay.key !== 'failed') card.append(h('div', { class: 'pc-actions' }, h('button', { class: 'btn ghost small', type: 'button', text: '選錯了，還有問題…', onclick: () => startProblem(o) }))); // 審查 #2：選錯可以更正
    if (c.overlay.key === 'failed' || c.overlay.outboxHint) card.append(h('div', { class: 'pc-actions' }, h('button', { class: 'btn ghost small', type: 'button', text: '到送出紀錄 ›', onclick: () => { state.mfilter = 'failed'; setTab('mine'); } })));
  }
  // 驗收卡附決定項（11-08 x-wobdz9dn「報告裡有要我決定的事要自動出決定卡」）：選項按鈕直接畫在驗收卡上；沒答完先不能結案
  const waitPick = c.buttons === 'delivered' ? pendingDecisions(decisions) : 0;
  if (c.buttons === 'delivered' && decisions.length) {
    card.append(h('div', { class: 'oc-decide', role: 'group', 'aria-label': '要你決定' },
      h('div', { class: 'oc-decide-head', text: waitPick ? '要你決定（還有 ' + waitPick + ' 件）' : '要你決定（都選好了）' }),
      ...decisions.map((a) => askCardEl(a, now))));
  }
  if (c.buttons === 'delivered' && opts.length) {
    // 決定型驗收（11-07 m-njtajtm2）：點一個選項就送出「↩o-xxxxxx｜選A …」，電腦照選項處理；不同意都不是就按還有問題
    card.append(h('div', { class: 'oc-opts', role: 'group', 'aria-label': '選一個' }, ...opts.map((x) => h('button', { class: 'btn oc-opt', type: 'button', text: x, onclick: () => pressReply(o.id, '選' + x, '已送出：你選了「' + x + '」', undefined, '選' + x) }))));
    card.append(h('div', { class: 'pc-actions' }, h('button', { class: 'btn ghost', type: 'button', text: '都不是，還有問題…', onclick: () => startProblem(o) })));
  } else if (c.buttons === 'delivered') {
    card.append(h('div', { class: 'pc-actions' },
      waitPick ? h('button', { class: 'btn', type: 'button', disabled: true, 'aria-disabled': 'true', text: '先選上面 ' + waitPick + ' 件' })
        : h('button', { class: 'btn', type: 'button', text: '通過，結案', onclick: () => (compact ? acceptOrder(o) : pressReply(o.id, ORDER_TEXT.ok, '已送出通過', undefined, '通過，結案')) }),
      h('button', { class: 'btn ghost', type: 'button', text: '自己寫…（還有問題）', onclick: () => startProblem(o) })));
  } else if (c.buttons === 'candidate') {
    card.append(h('div', { class: 'pc-actions' },
      h('button', { class: 'btn', type: 'button', text: '是', onclick: () => pressReply(o.id, ORDER_TEXT.yes, '已送出：這是交辦', undefined, '是交辦') }),
      h('button', { class: 'btn ghost', type: 'button', text: '不是', onclick: () => pressReply(o.id, ORDER_TEXT.no, '已送出：這不是交辦', undefined, '不是交辦') })));
  } else if (c.buttons === 'work') card.append(h('div', { class: 'pc-note', text: '這是工作的事，請到電腦處理' }));
  return card;
}

// 驗收文件：點了才抓，內容只放記憶體、不寫進手機（跟報表頁一樣）
const review = { path: '', title: '', texts: {}, errs: {}, from: 'home' };
function openReview(path, title, doc = false, docName = '') {
  docs.current = doc ? docName : '';
  delete review.texts[path]; delete review.errs[path]; // 審查 #7：電腦重發同一檔名時要讀到新版，每次打開都重抓
  if (state.tab === 'home' && kanbanColumn) { const col = document.getElementById('kb-col-' + kanbanColumn); kanbanReturnTop = col ? { key: kanbanColumn, top: col.scrollTop } : null; } // 回來時捲回原本位置
  review.path = path; review.title = title; review.from = state.tab === 'review' ? review.from : state.tab; review.doc = doc; // 文件裡點另一份文件：回去仍回原本那頁
  setTab('review');
  window.scrollTo(0, 0);
}
async function loadReview(path) {
  if (!state.client || review.texts[path] != null || review.errs[path] === '…') return;
  review.errs[path] = '…';
  try {
    const r = await state.client.getFile(path);
    review.texts[path] = r.text || '';
    delete review.errs[path];
  } catch (e) {
    review.errs[path] = e instanceof GitHubError && e.status === 404 ? '手機這邊還讀不到這份，可能還沒傳完，等一下再試' : errMsg(e);
  }
  if (state.tab === 'review') render();
}
// 當前共識（11-07 o-u2kgwy）：每次打開都重抓，電腦重發後不用重開 App
function openConsensus() {
  delete review.texts[CONSENSUS_PATH]; delete review.errs[CONSENSUS_PATH];
  openReview(CONSENSUS_PATH, CONSENSUS_TITLE);
}
// 共識排版：頂端「最後更新」，每個 ## 節包成一塊，已定綠邊、待確認橘邊；內文 **待做** 這類粗體標成待辦色
function consensusBlock(text) {
  const { updated, body } = consensusParts(text);
  const box = h('div', { class: 'cs' });
  box.append(h('div', { class: 'cs-updated', text: updated ? '最後更新：' + updated : '最後更新：電腦沒寫時間' }));
  box.append(h('div', { class: 'cs-legend' }, h('span', { class: 'cs-chip done', text: '已定' }), h('span', { class: 'cs-chip pending', text: '待確認／還沒做' })));
  const md = mdBlock(body, 'md reportmd');
  let sec = null;
  for (const el of [...md.children]) {
    if (el.tagName === 'H2') {
      const kind = sectionKind(el.textContent);
      sec = h('section', { class: 'cs-sec' + (kind ? ' ' + kind : '') });
      if (kind) el.append(h('span', { class: 'cs-chip ' + kind, text: kind === 'done' ? '已定' : '待確認' }));
      md.insertBefore(sec, el);
    }
    if (sec) sec.append(el);
  }
  for (const b of md.querySelectorAll('strong')) if (/待確認|待做|待使用者|待你|尚未|還沒|未套用|未定|未查核|草稿/.test(b.textContent)) b.classList.add('cs-flag'); // 審查 #12：用完整詞，不誤標「期待」「未來」
  box.append(md);
  return box;
}
function viewReview() {
  const wrap = h('div');
  const path = review.path;
  const isCs = path === CONSENSUS_PATH;
  wrap.append(h('button', { class: 'btn ghost wide', type: 'button', text: isCs && !review.doc ? '‹ 回更多' : review.doc ? '‹ 回去' : '‹ 回去驗收', onclick: () => setTab(review.from || 'home') }));
  if (!path) { wrap.append(h('div', { class: 'empty', text: '沒有開啟的文件' })); return wrap; }
  if (!isCs) wrap.append(h('h3', { class: 'oc-title', text: review.title }));
  const t = review.texts[path], err = review.errs[path];
  if (t != null) wrap.append(isCs ? consensusBlock(t) : mdBlock(t, 'md reportmd'));
  else if (err && err !== '…') {
    wrap.append(h('div', { class: 'jstatus warn', text: '讀不到這份文件：' + err }));
    wrap.append(h('button', { class: 'btn wide', type: 'button', text: '再試一次', onclick: () => { delete review.errs[path]; loadReview(path); render(); } }));
  } else { loadReview(path); wrap.append(h('div', { class: 'empty', text: '讀取中…' })); }
  return wrap;
}

// 「還有問題…」：到聊天頁，輸入框預填「還有問題：」，送出時自動加 ↩o-編號｜ 前綴（引用列顯示「交辦：名稱」）
const PROBLEM_KEY = 'agent.p72problem';
// 防呆：o.work 為真的交辦目前畫面沒有「還有問題」入口（p72home.js buttons='work' 只顯示請到電腦處理），這裡帶 work/needs 是以後入口出現時的保險，不要刪
function startProblem(o) {
  state.quoteRef = { prefix: replyPrefix(o.id), label: '交辦：' + o.title, time: '', who: 'you', kind: 'order', work: !!o.work }; // 工作類交辦底下的「還有問題」自動帶 needs
  try { ls.setItem(PROBLEM_KEY, JSON.stringify({ prefix: state.quoteRef.prefix, label: state.quoteRef.label, work: state.quoteRef.work })); } catch (e) { /* 存不了就只在這次有效 */ }
  const pre = ORDER_TEXT.problem;
  const cur = getDraft('chat').trim();
  if (!cur) setDraft('chat', pre);
  else if (!cur.startsWith('還有問題')) setDraft('chat', pre + cur); // 草稿原本有字：放在「還有問題：」後面，不重複加
  setTab('chat');
}
// 重新整理或被系統回收後：草稿還在、前綴也要還原，不然送出去變成一般留言，電腦端不會當成「還有問題」
function restoreProblemRef() {
  let v = null;
  try { v = JSON.parse(ls.getItem(PROBLEM_KEY)); } catch (e) { v = null; }
  if (!v || !/^↩[ao]-[a-z0-9]{6}｜$/.test(String(v.prefix)) || typeof v.label !== 'string' || !getDraft('chat').trim()) { try { ls.removeItem(PROBLEM_KEY); } catch (e) { /* ignore */ } return; }
  state.quoteRef = { prefix: v.prefix, label: String(v.label).slice(0, 60), time: '', who: 'you', kind: 'order', work: v.work === true };
}
const dropProblemRef = () => { try { ls.removeItem(PROBLEM_KEY); } catch (e) { /* ignore */ } };

// 展開後的「收起」鈕：一次展開太長時，使用者要能收回去
const collapseBtn = (key, text) => h('button', { class: 'wc-more', type: 'button', 'aria-expanded': 'true', text: text || '收起 ‹', onclick: () => p72Toggle(key) });

// 今天做完的清單（④ 的「今天做完 N 件」展開）
function doneSection(w) {
  if (!state.wsSec.done || !w.done.length) return null;
  const seenDone = new Set();
  return h('div', { class: 'wc-items p72sec', id: 'ws-sec-done' }, h('div', { class: 'wc-sec', text: '今天的結果（點一下看詳情）' }), ...w.done.map((d) => wsDoneRow(d, { seen: seenDone })));
}

// ---------- P74 R1～R3：五欄版（預設關；設定頁「首頁版面」選「五欄新版（試用）」，或網址 ?layout=five 臨時開）----------
// 純函式在 lib/five.js、lib/notices.js；這裡只畫畫面。關著時這一段完全不會被呼叫到（fiveOn() 為 false）。
const fiveOn = () => ['five', 'kanban'].includes(params.get('layout')) || ['five', 'kanban'].includes(curLayout());
const kanbanOn = () => params.get('layout') === 'kanban' || (params.get('layout') !== 'five' && curLayout() === 'kanban');
const KANBAN_TABS = ['home', 'record', 'chat', 'todo', 'projects']; // 看板版：最右邊是專案（11-28 m-lznfywwt：工作／一般／常態三分頁；提醒改放右上角 ⋯，到期徽章在 ⋯ 上；原：使用者 11-07 m-6mh0wgnz：通知改成提醒，只放提醒事項）
const mainTabs = () => (kanbanOn() ? KANBAN_TABS : FIVE_TABS);
const lsGet = (k) => { try { return ls.getItem(k); } catch (e) { return null; } };

// 五欄版的 push 跳轉：原本「工作做完／卡住」帶工作編號去首頁；五欄版改去通知頁。通知頁在開關關著時不存在，改回嘿嘿
function routePushTab(tab, job) {
  if (tab === 'notices' && kanbanOn()) return 'home'; // 看板版沒有通知頁，工作進度都在首頁
  if (tab === 'home' && job && fiveOn() && !kanbanOn()) return 'notices';
  if (tab === 'notices' && !fiveOn()) return 'chat';
  return tab;
}

// 看過紀錄（agent.noticeSeen，只留 7 天）
let seenMap = null;
function noticeSeen() {
  if (!seenMap) seenMap = parseSeen(lsGet(SEEN_KEY), nowMs());
  return seenMap;
}
function markNoticeSeen(id) {
  seenMap = markSeen(noticeSeen(), id, nowMs());
  try { ls.setItem(SEEN_KEY, JSON.stringify(seenMap)); } catch (e) { /* 存不了就只在這次有效 */ }
}

function noticeModel() {
  return buildNotices({ ws: usableWs(), seen: noticeSeen(), now: nowMs() }) // 11-28：提醒搬到 Google Tasks，通知頁不再列提醒;
}

// 首頁與問答共用的「要你」資料；wantMore＝全部列出
function fiveModel(w, extra = {}) {
  const now = nowMs();
  const projects = state.data ? splitProjects(allProjects(state.data.project || '')) : { work: [], personal: [], routine: [] };
  return fiveHome(w, { now, sends: p72Sends(), threads: homeThreads(), jobWaits: waitList(w, { now, sources: ['job'] }), projectCount: projects.work.length + projects.personal.length, runMore: state.p72.sets.has('run5More'), ...extra });
}

// 看板和聊天室共用同一份提問與本機回答狀態，不新增讀取或送出管道。
function kanbanModel(w = usableWs()) {
  const board = buildBoard({ ws: w, tasks: taskInfo().tasks, projects: allProjects(state.data.project || ''), sends: p72Sends(), now: nowMs(), held: Number.isFinite(state.wsHeldSince) });
  return deskClearActive(w) ? deskClear(board, w.desk.more) : board;
}
function deskClearActive(w = usableWs()) {
  const now = nowMs();
  const remoteOn = w && w.remote && w.remote.on === true && (w.remote.untilMs == null || w.remote.untilMs > now);
  return !!(w && w.desk && w.desk.auto === true && deskClearOn(w.desk, remoteOn, now));
}
let kanbanColumn = null;
let kanbanReturnTop = null; // 11-10 大查核：從文件回到首頁時，那一欄捲回原本位置（{key, top}，用一次就清掉）
const kanbanOldOpen = new Set();
// 在跑卡上次畫的進度（m-acjp0g8a「我喜歡進度跳」）：輪詢到新進度時，條子從舊長度延伸到新長度、步數跳一下
const kanbanRunSeen = new Map();
function runBlock(c, r = c.run, key = c.key) {
  const prev = kanbanRunSeen.get(key);
  const sig = [r.step, r.steps, r.text, r.mode].join('|');
  const moved = !!prev && prev.sig !== sig;
  kanbanRunSeen.set(key, { sig, pct: r.pct });
  const fill = h('i');
  const bar = h('div', { class: 'kb-bar ' + r.mode, role: 'progressbar', 'aria-label': '工作進度：' + r.label, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': r.pct == null ? null : String(r.pct) }, fill);
  if (r.pct != null) {
    const from = moved && prev.pct != null && !reduceMotion() ? prev.pct : r.pct;
    fill.style.width = from + '%';
    if (from !== r.pct) requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = r.pct + '%'; }));
  }
  const head = h('div', { class: 'kb-runhead' }, h('span', { class: 'kb-step' + (moved ? ' bump' : ''), text: r.label }), r.text ? h('span', { class: 'kb-steptext', text: r.text }) : null);
  const foot = [r.who, r.ago, r.late].filter(Boolean).join('｜'); // 12-22：誰在做＋多久前更新
  // 12-22：交辦卡底下的每件工作先寫它自己的名稱（卡片標題是交辦的名字）
  return h('div', { class: 'kb-run' + (moved ? ' moved' : '') }, r.name ? h('div', { class: 'kb-sub kb-jobname', text: '▸ ' + r.name }) : null, head, bar, foot ? h('div', { class: 'kb-runfoot' + (r.late ? ' late' : ''), text: foot }) : null);
}

function viewHomeKanban(p, ws) {
  // 11-10 大查核：整頁重畫（60 秒輪詢、按重新整理、資料一變）會換掉整個看板，正在看的那一欄被捲回最上面；先記下舊的捲動位置
  const prevCol = kanbanColumn ? document.getElementById('kb-col-' + kanbanColumn) : null;
  const keepTop = prevCol && prevCol.isConnected && prevCol.scrollTop > 0 ? { key: kanbanColumn, top: prevCol.scrollTop } : null;
  const m = kanbanModel(ws);
  const wrap = h('div', { class: 'kanban-home' });
  const pushEl = pushBanner(); if (pushEl) wrap.append(pushEl); // 12-24 t-wcv2og：通知失效時最上面一整行（原本只接在五欄版，看板版看不到）
  const ob = ws ? orderBoard(ws.orders || [], { now: nowMs(), sends: p72Sends(), threads: homeThreads(), more: true, reviewMore: true }) : null;
  const orderCards = new Map(ob ? [...ob.cards, ...ob.review, ...ob.stale].map((c) => [c.order.id, c]) : []);
  if (!ws) wrap.append(h('div', { class: 'hint kb-status', text: '工作狀態暫時讀不到，先顯示任務與專案。' }));
  // 12-22 首頁根治：資料過時、或剛收到的資料突然全空被扣住 → 最上面明說，不讓舊畫面看起來像現在（文字在 lib/kanban.js buildBoard 算）
  if (m.warn) wrap.append(h('div', { class: 'hint kb-status kb-pc warn kb-datawarn', role: 'status', text: m.warn }));
  if (m.unknownCount) wrap.append(h('div', { class: 'hint kb-status', text: m.unknownCount + ' 個視窗狀態不明' }));
  const pcl = pcModeLine(workStatus(), nowMs(), currentPresence(p)); // 心跳判斷與聊天膠囊一起顯示：開著但沒開遠端時說明由雲端回
  // 12-01：拿掉手機接手開關後，電腦狀態獨立顯示，與舊 desk 狀態無關。
  const pcEl = pcl ? h('span', { class: 'kb-pc' + (pcl.tone ? ' ' + pcl.tone : ''), 'data-mode': pcl.key, text: pcl.text }) : null;
  // 11-10 大查核（體驗面）：看板首頁原本沒有任何「手機沒網路」的提示（右上角小提示在首頁刻意不顯示），斷網時看起來像即時資料
  if (state.data && isOffline()) { const sy = currentSync(p); if (sy && sy.key === 'offline') wrap.append(h('div', { class: 'hint kb-status kb-pc warn kb-offline', role: 'status', text: sy.text })); }
  if (pcEl) wrap.append(h('div', { class: 'hint kb-status' }, pcEl));
  if (m.desk) wrap.append(h('div', { class: 'hint kb-status kb-deskclear', role: 'status', text: deskClearLine(m.desk.moved, ws.desk.untilMs) }));
  const queue = fiveQueueLine(); if (queue) wrap.append(queue);
  if (ws && ws.ordersMore > 0) wrap.append(h('div', { class: 'hint kb-status kb-more', text: '另有 ' + ws.ordersMore + ' 件，在電腦上看' })); // P74 M2：交辦被數量上限切掉的件數
  const tabs = h('div', { class: 'kb-tabs', role: 'tablist', 'aria-label': '看板欄位' });
  const board = h('div', { class: 'kb-board', 'aria-label': '左右滑動看板' });
  const cols = [];
  const btns = [];
  const mark = (i) => {
    kanbanColumn = m.columns[i].key;
    btns.forEach((b, n) => { b.classList.toggle('on', n === i); b.setAttribute('aria-selected', n === i ? 'true' : 'false'); b.setAttribute('tabindex', n === i ? '0' : '-1'); });
  };
  const go = (i) => {
    board.scrollLeft = cols[i].offsetLeft - 12;
    mark(i);
  };
  // 11-20：等我欄的數字不算「已經答完、卡片還留在原位」的提問卡（它們收成三行，直到電腦端說答完）
  const tabCount = (col) => (col.key === 'waiting' ? col.cards.filter((c) => !(c.asks && c.asks.length && c.asks.every((x) => x.phase && !['open', 'failed', 'pc', 'work'].includes(x.phase.key)))).length : col.key === 'doing' && !m.desk ? m.runJobs.length : col.cards.length); // 12-22：在跑的數字＝真的在跑的工作件數（跟聊天頁同一份）
  m.columns.forEach((col, i) => {
    const btn = h('button', { class: 'kb-tab' + (col.key === 'waiting' ? ' me' : ''), type: 'button', role: 'tab', id: 'kb-tab-' + col.key,
      'aria-controls': 'kb-col-' + col.key, 'aria-label': col.label + '，' + tabCount(col) + ' 件', onclick: () => go(i),
      onkeydown: (e) => { const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (step) { e.preventDefault(); const next = (i + step + 5) % 5; go(next); btns[next].focus(); } } },
      h('b', { text: String(tabCount(col)) }), h('span', { text: col.label }));
    btns.push(btn); tabs.append(btn);
    const panel = h('section', { class: 'kb-col', id: 'kb-col-' + col.key, role: 'tabpanel', 'aria-labelledby': 'kb-tab-' + col.key });
    if (!col.cards.length && !col.old.length && !(col.stale && col.stale.length && col.key !== 'doing')) panel.append(h('div', { class: 'kb-empty', text: m.desk ? '你在電腦前，這欄先收起來（不是結案）。' : col.key === 'doing' ? (m.doingEmpty || '現在沒有工作在跑。') : col.key === 'todo' ? '現在沒有要你回電腦旁才能做的事。' : '這欄目前沒有項目。' }));
    const cardEl = (c) => {
      const oc = orderCards.get(c.key);
      if (oc && !c.accepted && (oc.state === 'delivered' || oc.state === 'candidate')) return h('article', { class: 'kb-card kb-order', 'data-card': c.key }, orderCardEl(oc, nowMs(), { compact: true, decisions: oc.state === 'delivered' ? c.asks : [] }));
      const card = h('article', { class: 'kb-card', 'data-card': c.key });
      card.append(h('div', { class: 'kb-meta' }, h('span', { class: 'kb-kind', text: c.type === 'question' ? '要定' : c.auto ? '自動偵測' : c.unstaffed ? '交辦' : '任務' }),
        c.workTag ? h('span', { class: 'work-chip', text: '工作' }) : null,
        c.pid ? h('button', { class: 'kb-pid', type: 'button', text: c.pid, 'aria-label': '看專案 ' + c.pid, onclick: () => openKanbanProject(c.pid) }) : null));
      if (!titleRepeatsAsk(c)) card.append(h('div', { class: 'kb-title', text: c.title })); // append(null) 會印出「null」
      if (c.sub) card.append(h('div', { class: 'kb-sub' + (col.key === 'waiting' && c.type !== 'question' ? ' stop' : ''), text: c.sub }));
      // 等電腦卡固定三行（m-wgw1mhv9）：要你做什麼／為什麼要在電腦前／預估多久；電腦沒寫的那行顯示「—」
      // 11-10 大查核：不再估時間（使用者「不用說要做多久，不太準」）。第三行有寫才畫：期限寫「期限」，舊卡的「約 N 分鐘」照舊標「預估」，其他當補充
      const pc3 = c.pc && c.pc.eta ? [[/^期限[：:]/.test(c.pc.eta) ? '期限' : /^不做會[：:]/.test(c.pc.eta) ? '不做會' : /^(?:約|大約|大概)\s*\d/.test(c.pc.eta) ? '預估' : '補充', c.pc.eta.replace(/^(?:期限|不做會)[：:]\s*/, '')]] : [];
      if (c.pc) card.append(linkDocsIn(h('dl', { class: 'kb-pcneed' }, ...[['要你做', c.pc.what], ['為什麼要在電腦前', c.pc.why], ...pc3]
        .flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { text: v || '—' })]))));
      if (c.runs && c.runs.length) for (const r of c.runs) card.append(runBlock(c, r, r.key));
      else if (c.run) card.append(runBlock(c));
      else if (c.progress != null) card.append(h('progress', { class: 'kb-progress', value: c.progress, max: 100, 'aria-label': '工作進度' }));
      if (col.key !== 'doing') for (const a of c.asks) card.append(askCardEl(a, nowMs())); // 11-09 m-wvjbuzoe：在跑只放任務，提問卡只在「等我」
      if (c.type === 'question') card.append(h('button', { class: 'pc-link', type: 'button', text: '到問答頁 ›', onclick: () => { state.qtab = 'open'; state.openQ = c.key.slice('question:'.length); setTab('todo'); } }));
      // 11-10 a-t3ql8u（使用者選「以後這類自動轉成可按的卡」）：Task.md 來的「結果待你看」卡在看板上原本沒有任何按鈕，永遠收不掉；補一顆（沿用任務頁「接受結果」的做法，只記在這支手機）
      if (c.taskKey && col.key === 'review' && !c.accepted) card.append(h('button', { class: 'btn small', type: 'button', text: '通過，結案', onclick: () => { state.accepted = addAccepted(ls, c.taskKey); toast('已結案'); render(); } }));
      if (c.undo) card.append(h('button', { class: 'btn ghost small', type: 'button', text: '還原', onclick: () => pressReply(c.key, ORDER_TEXT.problem + UNDO_TEXT, '已送出還原，電腦會放回待驗收', undefined, '還原（放回待驗收）') }));
      return card;
    };
    for (const c of col.cards.slice(0, KANBAN_COLUMN_MAX)) panel.append(cardEl(c));
    if (col.cards.length > KANBAN_COLUMN_MAX) panel.append(h('div', { class: 'kb-empty', text: '還有 ' + (col.cards.length - KANBAN_COLUMN_MAX) + ' 件沒列出，到「更多 → 專案」看。' }));
    if (col.old.length) {
      const old = h('details', { class: 'kb-old' }, h('summary', { text: col.key === 'done' ? '更早跑完的 ' + col.old.length + ' 件' : '很久沒有回報的 ' + col.old.length + ' 件' }), ...col.old.slice(0, KANBAN_COLUMN_MAX).map(cardEl));
      old.open = kanbanOldOpen.has(col.key);
      old.addEventListener('toggle', () => { if (old.open) kanbanOldOpen.add(col.key); else kanbanOldOpen.delete(col.key); });
      panel.append(old);
    }
    if (col.unstaffed && col.unstaffed.length) { // 12-24 o-j61wqj：標進行中但還沒有人在做的交辦，收成一行，點開看卡在哪（不算進「在跑」的數字）
      const ud = h('details', { class: 'kb-old kb-unstaffed' }, h('summary', { text: '現在沒有人在做的 ' + col.unstaffed.length + ' 件 ›' }), ...col.unstaffed.slice(0, KANBAN_COLUMN_MAX).map(cardEl));
      ud.open = kanbanOldOpen.has('unstaffed');
      ud.addEventListener('toggle', () => { if (ud.open) kanbanOldOpen.add('unstaffed'); else kanbanOldOpen.delete('unstaffed'); });
      panel.append(ud);
    }
    if (col.stale && col.stale.length && col.key !== 'doing') { // 11-09 m-tzhrb4fr：在跑只放真的在跑的，閒置交辦不摺在這欄｜P74 M3：電腦端說閒置的交辦，欄底摺起來，點開才看
      const sd = h('details', { class: 'kb-old kb-stale' }, h('summary', { text: (col.stale.some((c) => c.maybeStale) ? '可能過時或 ' : '') + m.staleDays + ' 天以上沒動 ' + col.stale.length + ' 件 ›' }), ...col.stale.slice(0, KANBAN_COLUMN_MAX).map(cardEl));
      sd.open = kanbanOldOpen.has('stale:' + col.key);
      sd.addEventListener('toggle', () => { if (sd.open) kanbanOldOpen.add('stale:' + col.key); else kanbanOldOpen.delete('stale:' + col.key); });
      panel.append(sd);
    }
    // 11-09 m-tzhrb4fr：「擱著（超過 2 小時沒有進度）」「另外 N 個 Claude 視窗開著」「排隊中」三段不畫了：在跑只留真的在跑的任務。
    // 資料還在 kanbanModel（m.idle／m.windows／m.queue）給電腦端與測試用；超時的由電腦端提醒派工的 session（work_status overdue_note）
    cols.push(panel); board.append(panel);
  });
  board.addEventListener('scroll', () => {
    let nearest = 0, distance = Infinity;
    cols.forEach((c, i) => { const d = Math.abs(c.offsetLeft - 12 - board.scrollLeft); if (d < distance) { distance = d; nearest = i; } });
    mark(nearest);
  }, { passive: true });
  const attn = attentionStrip(); if (attn) wrap.append(attn); // 11-20：欄位列上方的「要你處理 N｜決定｜今日必答｜待驗收」＋最急
  wrap.append(tabs, board);
  // 11-28 減雜訊：額度從三行表格縮成一行（5 小時・本週・讀取時間｜雲端 API），太窄時自動折成兩行
  // 11-29 使用者手機選「做」：這一行可以點，點了開完整額度表（openQuotaSheet）
  const openQ = () => { state.qSheet = true; render(); };
  const quota = h('section', { class: 'kb-quota kb-qone', role: 'button', tabindex: '0', 'aria-haspopup': 'dialog', 'aria-label': '額度，點開看完整額度表', onclick: openQ, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openQ(); } } }, h('span', { class: 'kb-qk', text: '額度' }));
  for (const r of quotaTable([{ name: 'AI Agent', q: fiveQuotaA(p) }], nowMs())) {
    quota.append(h('span', { class: 'kb-qa' + (r.stale ? ' stale' : ''), 'aria-label': r.name + ' 5 小時 ' + r.h5.text + '，本週 ' + r.d7.text + (r.at ? '，' + r.at + ' 讀取' : '') },
      h('span', { class: r.h5.tone, text: '5h ' + r.h5.text }), h('span', { class: 'kb-qdot', text: '・' }), h('span', { class: r.d7.tone, text: '週 ' + r.d7.text }),
      r.at ? h('small', { class: 'kb-qat', text: r.at }) : null));
  }
  quota.append(hostUsageRow());
  quota.classList.add('kb-qtap');
  quota.append(h('span', { class: 'kb-qmore', 'aria-hidden': 'true', text: '›' }));
  const qpl = quotaPlanEl(); if (qpl) quota.prepend(qpl); // 12-17：額度計畫那一行看板版（預設版面）也要有（12-09 只接在五欄版）；放額度上面，免得被底欄中間的嘿嘿鈕蓋住
  wrap.append(quota);
  if (state.qSheet) wrap.append(quotaSheetEl(p));
  const selected = m.columns.findIndex((c) => c.key === (kanbanColumn || m.initialColumn));
  mark(selected);
  const back = [keepTop, kanbanReturnTop].find((x) => x && state.tab === 'home' && m.columns[selected] && x.key === m.columns[selected].key) || null;
  // 回到首頁常會接連重畫兩次（讀文件索引、輪詢），所以等這一版真的掛上畫面、捲好了才清掉 kanbanReturnTop
  requestAnimationFrame(() => { if (board.isConnected) { go(selected); if (back) cols[selected].scrollTop = back.top; if (state.tab === 'home') kanbanReturnTop = null; } });
  return wrap;
}
function openKanbanProject(pid) {
  const pr = allProjects(state.data.project || '').find((p) => p.pid === pid);
  if (pr) openProject(pr); else setTab('projects');
}
function kanbanChatAsks() {
  const asks = kanbanModel().chatAsks;
  return asks.length ? h('section', { class: 'kb-chat-asks', 'aria-label': '工作停住，等你回答' },
    h('div', { class: 'kb-sub stop', text: '工作停住，等你回答。' }), ...asks.map((a) => askCardEl(a, nowMs()))) : null;
}
// Questions.md 還沒答的題（含剛送出、還留在畫面上的）。問答頁固定三段：有期限（近的在前）→ 今日必答 → 其他（有空再答）。
// 11-20 問答一次到位：不再有「另有 N 件其他題目」收起來的題，今日必答與有期限一律全部列出（舊的過濾函式拿掉）。
// 擱置區的題不算待答、不進數字，另收在最下面。數字口徑看 attentionModel（lib/attention.js），這裡只管畫面要列哪些卡
const byDue = (a, b) => (dueOf(a) || '99999999').localeCompare(dueOf(b) || '99999999') || a.order - b.order;
function todoOpenSplit() {
  if (!state.data) return { due: [], today: [], others: [], backlog: [] };
  const open = currentCards().filter((c) => qtabOf(cst(c), { kept: state.keepQ.has(c.qid) }) === 'open');
  const live = open.filter((c) => !c.backlog);
  const due = live.filter(hasDue).sort(byDue);
  const dueIds = new Set(due.map((c) => c.qid));
  return {
    due,
    today: live.filter((c) => !dueIds.has(c.qid) && c.today),
    others: live.filter((c) => !dueIds.has(c.qid) && !c.today),
    backlog: open.filter((c) => c.backlog),
  };
}

// 單一數字口徑（lib/attention.js）：題庫題、決定卡、驗收卡一起算。按下去還在 3 秒復原等待中的也先當成已送出（數字馬上減）
function attentionModel() {
  if (deskClearActive()) return attention({});
  if (!state.data) return attention({});
  const now = nowMs();
  const w = usableWs();
  const asks = [];
  const orders = [];
  if (w) {
    if (kanbanOn()) {
      const m = kanbanModel(w);
      const ob = orderBoard(w.orders || [], { now, sends: p72Sends(), threads: [], more: true, reviewMore: true });
      const oc = new Map([...ob.cards, ...ob.review].map((c) => [c.order.id, c]));
      for (const col of m.columns) {
        if (col.key === 'doing' || col.key === 'done') continue; // 提問卡只畫在等我與待驗收（在跑只放任務）
        for (const c of col.cards) {
          asks.push(...(c.asks || []));
          const x = oc.get(c.key);
          if (x && !c.accepted && (x.buttons === 'delivered' || x.buttons === 'candidate')) orders.push({ id: x.order.id, buttons: x.buttons, title: plainTitle(x.order.title) });
        }
      }
    } else {
      const m = fiveModel(w, { wantMore: true });
      for (const x of m.wants.shown) {
        if (x.type === 'ask') asks.push(x.card);
        else if (x.type === 'order') orders.push({ id: x.card.order.id, buttons: x.card.buttons, title: plainTitle(x.card.order.title) });
      }
      for (const c of m.pending.cards) if (c.order.state === 'candidate') orders.push({ id: c.order.id, buttons: c.buttons, title: plainTitle(c.order.title) });
    }
  }
  const hp = undoHold.pending();
  const heldId = hp ? String(hp.key).replace(/^q:/, '') : '';
  return attention({ cards: currentCards(), stateOf: cst, asks, orders, sent: heldId ? [heldId] : [], now });
}
// 底欄問答徽章＝題庫題（今日必答＋有期限）；首頁處理摘要仍用 attention.total。
function questionBadgeCount() {
  return attentionModel().questions;
}
function decisionCount() {
  return attentionModel().total;
}

// 首頁欄位列上方的「要你處理」摘要列（11-20）：一行總數＋各段（可點），第二行「最急」。總數 0 不顯示
function attentionStrip() {
  let att;
  try { att = attentionModel(); } catch (e) { return null; }
  if (!att.total) return null;
  const goQuestions = (qid) => { state.qtab = 'open'; if (qid) state.openQ = qid; setTab('todo'); if (qid) scrollToCard(qid); };
  const goColumn = (key) => { kanbanColumn = key; setTab('home'); };
  const go = {
    ask: () => goColumn('waiting'),
    today: () => goQuestions(''),
    deadline: () => goQuestions(''),
    review: () => goColumn('review'),
  };
  const seg = attentionSegments(att);
  // 每一段連著後面的「｜」包成一組不換行：折行時行尾留分隔線，不會有一條線孤零零在行首
  const items = [h('b', { class: 'attn-total', text: '要你處理 ' + att.total }), ...seg.map((x) => h('button', { class: 'attn-seg', type: 'button', text: x.text, onclick: go[x.key] }))];
  const row = h('div', { class: 'attn-row' }, ...items.map((el, i) => h('span', { class: 'attn-item' }, el, i < items.length - 1 ? h('span', { class: 'attn-sep', 'aria-hidden': 'true', text: '｜' }) : null)));
  const strip = h('section', { class: 'attn', 'aria-label': '要你處理' }, row);
  const u = att.urgent;
  if (u) {
    const onUrgent = u.kind === 'question' ? () => goQuestions(u.id) : () => goColumn(u.where || 'waiting');
    strip.append(h('button', { class: 'attn-urgent', type: 'button', text: urgentLine(att), onclick: onUrgent }));
  }
  return strip;
}

// ---------- 底欄 ----------
const tabLastBtn = () => $('tabs').lastElementChild; // 最右邊那顆：關著＝任務、五欄版＝通知
const tabOrig = { ico: null, lbl: '', qlbl: '' };
function bdg(cls, n) {
  const t = badgeText(n);
  return t ? h('span', { class: 'bdg ' + cls, text: t, 'aria-hidden': 'true' }) : null;
}
function paintFiveTabs(five) {
  const last = tabLastBtn();
  const qbtn = document.querySelector('#tabs button[data-tab="todo"]');
  if (!last || !qbtn) return;
  const ico = last.querySelector('.ico');
  const lbl = last.querySelector('.lbl');
  const qlbl = qbtn.querySelector('.lbl');
  for (const old of document.querySelectorAll('#tabs .bdg')) old.remove();
  if (!five) {
    if (last.dataset.tab === 'notices' || last.dataset.tab === 'reminders' || last.dataset.tab === 'more' || last.dataset.tab === 'projects') { // 關掉開關：換回任務
      last.dataset.tab = 'tasks';
      if (tabOrig.ico) ico.replaceChildren(tabOrig.ico.cloneNode(true));
      lbl.firstChild.textContent = tabOrig.lbl;
      last.setAttribute('aria-label', '任務');
      if (tabOrig.qlbl) qlbl.firstChild.textContent = tabOrig.qlbl;
    }
    return;
  }
  if (last.dataset.tab === 'tasks') {
    tabOrig.ico = ico.firstElementChild ? ico.firstElementChild.cloneNode(true) : null;
    tabOrig.lbl = lbl.firstChild.textContent; // 只取文字節點（旁邊可能有舊版的橘色數字）
    tabOrig.qlbl = qlbl.firstChild.textContent;
    const bell = icon(document, kanbanOn() ? 'folder' : 'bell');
    if (bell) ico.replaceChildren(bell);
  }
  const kb = kanbanOn(); // 看板版最右邊是更多（提醒在裡面，徽章照舊算提醒到期數），五欄舊版仍是通知
  const lastName = kb ? '專案' : '通知';
  last.dataset.tab = kb ? 'projects' : 'notices';
  lbl.firstChild.textContent = lastName;
  qlbl.firstChild.textContent = '問答';
  for (const old of qlbl.querySelectorAll('.count')) old.remove(); // 五欄版的數字在圖示上，不再是文字旁的橘色
  for (const old of lbl.querySelectorAll('.count')) old.remove();
  let nq = 0; let nn = 0;
  if (state.data && !state.locked) { try { nq = questionBadgeCount(); if (!kb) nn = noticeModel().unread; } catch (e) { /* 數字算不出來就不顯示 */ } }
  qbtn.setAttribute('aria-label', nq ? '問答，' + nq + ' 題要你回答' : '問答');
  last.setAttribute('aria-label', nn ? lastName + '，' + nn + ' 則未讀' : lastName);
  const bq = bdg('q', nq); if (bq) qbtn.querySelector('.ico').append(bq);
  const bn = bdg('n', nn); if (bn) ico.append(bn);
  // m-ola0f1nt：嘿嘿分頁顯示沒看過的回覆數（真的出現在畫面上才算看過，進聊天頁不會直接歸零）
  let nc = 0;
  try { nc = unseenReplies().length; } catch (e) { nc = 0; }
  const cbtn = document.querySelector('#tabs button.center');
  const bc = bdg('c', nc);
  if (cbtn && bc) cbtn.querySelector('.cico').append(bc);
  if (cbtn) cbtn.setAttribute('aria-label', '開啟' + AGENT_NAME + (nc ? '，' + nc + ' 則新回覆' : ''));
}

// ---------- 首頁 viewHomeV75 ----------
function fiveTopLine(p, w, now) {
  const cv = cardView(w, { now });
  const text = cv.frozen || cv.lamp === 'orange' ? cv.headline : (cv.remoteOn ? '在線' : '沒開遠端') + '・' + cv.ageLabel;
  const bad = cv.lamp === 'orange';
  // 雲端橫幅、推播橫幅、「N 件沒送出」不再各佔一行：有事才在右側出現一顆小點，點了展開
  const alerts = [cloudBanner(), pushBanner(), mineLine()].filter(Boolean);
  const open = state.stOpen;
  const u = hostUsageOf();
  const ql = [quotaLine(fiveQuotaA(p), nowMs(), quotaAName()), { label: u.label, text: u.label + ' ' + u.amount, stale: u.old, parts: [{ text: u.amount + (u.reset ? '・' + u.reset : '') }], readText: u.readText }].filter(Boolean);
  const row = h('div', { class: 'v75top' },
    h('button', { class: 'v75st' + (bad ? ' bad' : ''), type: 'button', 'aria-expanded': open ? 'true' : 'false', onclick: () => { state.stOpen = !state.stOpen; render(); } },
      h('span', { class: 'wc-lamp ' + cv.lamp, 'aria-hidden': 'true' }), h('span', { text })),
    alerts.length ? h('button', { class: 'v75alert', type: 'button', 'aria-label': '有 ' + alerts.length + ' 則提醒，點了展開', onclick: () => { state.stOpen = !state.stOpen; render(); } }, h('span', { 'aria-hidden': 'true', text: '●' })) : null,
    ql.length ? h('button', { class: 'v75q', type: 'button', 'aria-expanded': state.qOpen ? 'true' : 'false', 'aria-label': '額度，點開看讀取時間', onclick: () => { state.qOpen = !state.qOpen; render(); } },
      ...ql.flatMap((x, i) => [i ? h('span', { class: 'v75qsep', 'aria-hidden': 'true', text: '｜' }) : null, h('span', { class: 'v75qv' + (x.stale ? ' stale' : ''), text: x.text })].filter(Boolean))) : null);
  const box = h('div', { class: 'v75topwrap' }, row);
  const qpl = quotaPlanEl(); if (qpl) box.append(qpl);
  if (state.qOpen && ql.length) {
    box.append(h('div', { class: 'v75panel v75qpanel' },
      ...ql.map((x) => h('div', { class: 'v75qrow' + (x.stale ? ' stale' : '') }, h('b', { text: x.label }), h('span', { text: x.parts.map((y) => y.text).join('　') }), h('span', { class: 'v75sub', text: (x.readText || '沒有讀取時間') + (x.stale ? '　過時' : '') }))),
      h('button', { class: 'btn ghost small', type: 'button', text: '健康狀態 ›', onclick: () => setTab('health') })));
  }
  if (open) box.append(h('div', { class: 'v75panel' }, ...alerts, wsOpenPanel(p, w, (() => { const dv = detailView(w, { now }); return { ...dv, unknown: dv.unknown.filter((u) => !u.compat) }; })(), cv)));
  return box;
}

function fiveSecHead(title, n, right) {
  return h('div', { class: 'v75head' }, h('h2', {}, h('span', { text: title }), n != null ? h('small', { text: ' ' + n }) : null), right || null);
}

function fiveRunRow(r, now) {
  if (r.auto) return h('div', { class: 'v75runwrap' }, h('div', { class: 'v75run static' }, h('span', { class: 'v75r1' }, h('b', { text: r.name })), h('span', { class: 'v75r2', text: r.nowText })));
  const key = 'r:' + (r.item.id || r.item.name);
  const open = state.wsExp.has(key);
  const sub = [r.who, r.elapsed, r.etaText].filter(Boolean).join('・');
  const btn = h('button', { class: 'v75run' + (r.orange ? ' orange' : ''), type: 'button', 'aria-expanded': open ? 'true' : 'false', onclick: () => wsToggle(key) },
    h('span', { class: 'v75r1' }, h('b', { text: r.name }), h('span', { class: 'v75sub', text: sub + (open ? ' ⌄' : ' ›') })),
    r.nowText ? h('span', { class: 'v75r2', text: r.nowText }) : null);
  return h('div', { class: 'v75runwrap' }, btn, open ? wsDetailPanel(key, runDetail(r.item, r.view, now), { from: r.item.from }) : null);
}
function fiveListRow(it, sub) {
  return h('div', { class: 'v75li' }, h('b', { text: it.name || it.title }), sub ? h('span', { class: 'v75sub', text: sub }) : null);
}

// 五欄首頁的「你寫的」一行：失敗、等加密通道、等送出分開算；點了到對話頁（排隊、失敗的留言在那裡可以再試或刪除）
function fiveQueueLine() {
  const c = outboxCounts(state.ob);
  const work = workQueuedCount(state.ob);
  const plain = c.queued - work;
  const bits = [];
  if (c.failed) bits.push('⚠ ' + c.failed + ' 件沒送出');
  if (work) bits.push('🔒 等加密通道 ' + work + ' 件');
  if (plain > 0) bits.push('⏳ 等送出 ' + plain + ' 件');
  if (!bits.length) return null;
  const hasChat = state.ob.some((x) => x.kind === 'chat' && (x.state === 'queued' || x.state === 'failed'));
  return h('button', { class: 'mineline v75queue' + (c.failed ? ' bad' : ''), type: 'button', onclick: () => { if (c.failed && !hasChat) state.mfilter = 'failed'; setTab(hasChat ? 'chat' : 'mine'); } },
    h('span', { text: bits.join('　') }), h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' }));
}

function viewHomeV75(p, ws, rem) {
  void rem;
  const now = nowMs();
  const m = fiveModel(ws);
  const wrap = h('div', { class: 'homepage v75' });
  wrap.append(fiveTopLine(p, ws, now));
  const ql = fiveQueueLine(); if (ql) wrap.append(ql); // 排隊、失敗的件數（五欄首頁把底部膠囊藏起來了，這裡補上）
  const attn = attentionStrip(); if (attn) wrap.append(attn);
  // 要你：沒有就整格收掉
  if (m.wants.total) {
    const sec = h('section', { class: 'v75sec', 'aria-label': '要你' }, fiveSecHead('要你', m.wants.total));
    sec.append(...m.wants.shown.map((x) => (x.type === 'ask' ? askCardEl(x.card, now) : orderCardEl(x.card, now))));
    if (m.wants.hidden) sec.append(h('button', { class: 'wc-more', type: 'button', text: '還有 ' + m.wants.hidden + ' 件要你 ›', onclick: () => { state.qtab = 'open'; setTab('todo'); } }));
    wrap.append(sec);
  }
  // 在跑
  const run = h('section', { class: 'v75sec', 'aria-label': '在跑' }, fiveSecHead('在跑', m.run.total || null));
  if (!m.run.total) run.append(h('div', { class: 'v75empty', text: '沒有在跑的工作' }));
  else {
    run.append(...m.run.rows.map((r) => fiveRunRow(r, now)));
    if (m.run.hidden) run.append(h('button', { class: 'wc-more', type: 'button', text: '還有 ' + m.run.hidden + ' 件在跑 ›', onclick: () => p72Toggle('run5More') }));
    else if (state.p72.sets.has('run5More') && m.run.total > RUN_MAX_FIVE) run.append(collapseBtn('run5More'));
  }
  wrap.append(run);
  // 剛做完
  const dopen = !!state.wsSec.done;
  const done = h('section', { class: 'v75sec', 'aria-label': '剛做完' }, fiveSecHead('剛做完', null,
    m.done.total ? h('button', { class: 'v75more', type: 'button', 'aria-expanded': dopen ? 'true' : 'false', text: '今天 ' + m.done.total + (dopen ? ' ⌄' : ' ›'), onclick: () => { state.wsSec.done = !state.wsSec.done; render(); } }) : null));
  if (!m.done.total) done.append(h('div', { class: 'v75empty', text: '今天還沒做完任何事' }));
  else if (!dopen) { // 展開「今天 N」後，下面有完整清單（同一份詳情面板），上面這幾列就不重複畫，免得同一個 DOM id 出現兩次
    for (const r of m.done.rows) {
      const key = 'd:' + (r.d.id || r.d.name);
      const open = state.wsExp.has(key);
      done.append(h('div', { class: 'v75runwrap' },
        h('button', { class: 'v75done', type: 'button', 'aria-expanded': open ? 'true' : 'false', onclick: () => wsToggle(key) },
          h('span', { text: (r.ok ? '✓ ' : '✗ ') + r.time + ' ' + r.d.name }), h('span', { class: 'v75sub', 'aria-hidden': 'true', text: open ? '⌄' : '›' })),
        open ? wsDetailPanel(key, doneDetail(r.d, now), { from: r.d.from }) : null));
    }
  }
  wrap.append(done);
  const dsec = doneSection(ws);
  if (dsec) wrap.append(dsec);
  // 入口列
  if (m.links.length) {
    const lists = { parked: m.parked, schedules: m.schedules, unstarted: m.unstarted.map((x) => ({ name: x.order.title, said: x.said })), mine: m.mine, minestale: m.mineStale };
    const sub = { parked: (it) => [it.who, it.parkReason, it.reason].filter(Boolean).join('・'), schedules: (it) => [it.who, it.etaMs != null ? '預計 ' + clockText(it.etaMs) : ''].filter(Boolean).join('・'), unstarted: (u) => (u.said ? '你說：' + u.said.text : ''), minestale: (it) => [it.who, it.idleDays != null ? it.idleDays + ' 天沒動' : ''].filter(Boolean).join('・'), mine: (it) => [it.who, it.etaMs != null ? '預計 ' + clockText(it.etaMs) : ''].filter(Boolean).join('・') };
    const go = { projects: () => setTab('projects') };
    const bar = h('div', { class: 'v75links', role: 'group', 'aria-label': '其他入口' }, ...m.links.map((l) => {
      const exp = !go[l.key];
      const open = exp && state.p72.sets.has('f:' + l.key);
      return h('button', { class: 'v75lnk' + (l.strong ? ' key' : ''), type: 'button', 'aria-expanded': exp ? (open ? 'true' : 'false') : null, text: open ? l.text.replace(/ ›$/, ' ⌄') : l.text, onclick: () => (exp ? p72Toggle('f:' + l.key) : go[l.key]()) });
    }));
    wrap.append(bar);
    for (const k of ['mine', 'minestale', 'parked', 'schedules', 'unstarted']) {
      if (!state.p72.sets.has('f:' + k) || !lists[k].length) continue;
      wrap.append(h('div', { class: 'v75list' }, ...lists[k].map((it) => fiveListRow(it, sub[k](it)))));
    }
    if (state.p72.sets.has('f:pending') && m.pending.total) wrap.append(h('div', { class: 'v75pend' }, ...m.pending.cards.map((c) => orderCardEl(c, now))));
  }
  return wrap;
}

// ---------- 問答 viewTodoV75：擋著工作 → 待驗收 → 有期限 → 今日必答 → 其他（有空再答） ----------
// 11-20 問答一次到位 2.1：待答固定三段，有期限（近的在前）與今日必答全部攤開；其他收成兩行一列、依分類分段、點列就地展開（一次只開一題）
function todoHeader(att, cards) {
  const must = cards.filter((c) => !c.backlog && !c.ghost && c.source !== 'dup' && (c.today || hasDue(c)));
  const answered = must.filter((c) => cst(c) !== 'open').length;
  const left = att.today + att.deadline;
  let text = '';
  if (left > 0) text = '今日 ' + must.length + ' 題・已答 ' + answered;
  else if (must.length) text = att.others ? '今天的答完了，其他 ' + att.others + ' 題有空再答' : COPY.allAnswered;
  else if (att.others) text = '今天沒有必答題，其他 ' + att.others + ' 題有空再答';
  if (!text) return null;
  const box = h('div', { class: 'qhead-prog', role: 'status' }, h('b', { text }));
  if (left > 0 && must.length) {
    const fill = h('i');
    fill.style.width = Math.round(answered / must.length * 100) + '%';
    box.append(h('div', { class: 'qprog', 'aria-hidden': 'true' }, fill));
  }
  return box;
}
// 已處理的結題項（Agent 做了什麼）：題目／你答了…／Agent 做了：…（沒有 result 的舊資料只有前兩行）
function resolvedCard(q) {
  const ans = String(q.answer || '').replace(/\s+/g, ' ').trim();
  return h('div', { class: 'q qcard qans qres', id: 'q-' + q.id },
    h('div', { class: 'qa-title' }, h('span', { class: 'qid', text: q.id }), h('span', { text: ' ' + q.title })),
    h('div', { class: 'qa-ans', text: ansLine(summarize(ans, 24)) + (q.answered ? '（' + q.answered + '）' : '') }),
    q.result ? h('div', { class: 'qa-result', text: 'Agent 做了：' + q.result }) : null);
}
function viewTodoV75(p) {
  const cards = currentCards(p);
  const tabOf = (c) => qtabOf(cst(c), { kept: state.keepQ.has(c.qid) });
  const w = usableWs();
  // 看板版：驗收、候選、擋工作的提問都在首頁看板，問答頁只放題目（使用者 11-07 m-c2og1cdu）
  const m = w && !kanbanOn() ? fiveModel(w, { wantMore: true }) : null;
  const askItems = m ? m.wants.shown.filter((x) => x.type === 'ask') : [];
  const orderItems = m ? m.wants.shown.filter((x) => x.type === 'order') : [];
  const candItems = m ? m.pending.cards.filter((c) => c.order.state === 'candidate') : []; // 我猜這是你交辦的事？（是／不是）
  const staleItems = m ? m.stale : [];
  const sp = todoOpenSplit();
  const att = attentionModel();
  // 「待答 N」只算未送出的題庫題（今日必答＋有期限＋其他）；決定卡、候選與待驗收各自列在獨立區塊。
  const nOpen = att.today + att.deadline + att.others;
  const pc = pcState();
  const resolved = recentResolved(pc ? pc.questions : [], new Set(cards.map((c) => c.qid)), isoOf(new Date(nowMs())));
  const waitCards = cards.filter((c) => tabOf(c) === 'done');
  const nDone = waitCards.length + resolved.length;
  const wrap = h('div', { class: 'todopage v75todo' });
  qlinks = { proj: projectsByQid(allProjects(state.data.project || ''), cards), tasks: taskInfo().tasks };
  if (state.openQ === undefined) state.openQ = null;
  const tabs = h('div', { class: 'chips tabbar qtabs', role: 'group', 'aria-label': '待答或已答' });
  for (const [k, label] of [['open', '待答 ' + nOpen], ['done', '已答 ' + nDone]]) {
    tabs.append(h('button', { class: 'chip' + (state.qtab === k ? ' active' : ''), type: 'button', text: label, 'aria-pressed': state.qtab === k ? 'true' : 'false', onclick: () => { state.qtab = k; state.keepQ.clear(); render(); } }));
  }
  wrap.append(h('div', { class: 'chipwrap' }, tabs));
  const now = nowMs();
  if (state.qtab === 'done') {
    if (!waitCards.length && !resolved.length) wrap.append(h('div', { class: 'empty', text: '還沒有已答的題目' }));
    if (waitCards.length) {
      const at = (c) => { const r = [...state.sent].reverse().find((x) => x.qid === c.qid); return r ? r.at : 0; };
      wrap.append(h('div', { class: 'group-title', text: '等電腦處理（' + waitCards.length + '）' }));
      for (const c of [...waitCards].sort((a, b) => at(b) - at(a))) wrap.append(questionCard(c, cst(c)));
    }
    if (resolved.length) {
      wrap.append(h('div', { class: 'group-title', text: '已處理，最近 7 天（' + resolved.length + '）' }));
      for (const q of resolved) wrap.append(resolvedCard(q));
    }
    return wrap;
  }
  const head = todoHeader(att, cards); if (head) wrap.append(head);
  if (askItems.length) { wrap.append(h('div', { class: 'group-title', text: '擋著工作（' + askItems.length + '）' })); for (const x of askItems) wrap.append(askCardEl(x.card, now)); }
  if (orderItems.length) { wrap.append(h('div', { class: 'group-title', text: '待驗收（' + orderItems.length + '）' })); for (const x of orderItems) wrap.append(orderCardEl(x.card, now)); }
  if (candItems.length) { wrap.append(h('div', { class: 'group-title', text: '待確認（' + candItems.length + '）' })); for (const c of candItems) wrap.append(orderCardEl(c, now)); }
  const openOf = (list) => list.filter((c) => cst(c) === 'open').length;
  if (sp.due.length) { wrap.append(h('div', { class: 'group-title', text: '有期限（' + openOf(sp.due) + '）' })); for (const c of sp.due) wrap.append(questionCard(c, cst(c))); }
  if (sp.today.length) { wrap.append(h('div', { class: 'group-title', text: '今日必答（' + openOf(sp.today) + '）' })); for (const c of sp.today) wrap.append(questionCard(c, cst(c))); }
  if (sp.others.length) {
    wrap.append(h('div', { class: 'group-title', text: '其他 ' + openOf(sp.others) + ' 題，有空再答' }));
    const by = new Map();
    for (const c of sp.others) { const k = categoryOf(c); if (!by.has(k)) by.set(k, []); by.get(k).push(c); }
    for (const [k, list] of by) {
      wrap.append(h('div', { class: 'group-title sub', text: k + '（' + openOf(list) + '）' }));
      for (const c of list) {
        const st = cst(c);
        wrap.append(st === 'open' && state.openQ !== c.qid ? otherRow(c) : questionCard(c, st, st === 'open' ? { collapse: () => { state.openQ = null; render(); } } : {}));
      }
    }
  }
  if (sp.backlog.length) wrap.append(backlogFold(sp.backlog, 'qbacklog')); // 擱置區的題：不算待答、不進數字，收在最下面
  if (staleItems.length) { // 7 天以上沒驗收：不算待答、不佔首頁名額，收在最下面
    const open = state.p72.sets.has('stale5');
    wrap.append(h('button', { class: 'wc-more stale', type: 'button', 'aria-expanded': open ? 'true' : 'false', text: '7 天以上沒驗收 ' + staleItems.length + ' 件 ' + (open ? '⌄' : '›'), onclick: () => p72Toggle('stale5') }));
    if (open) for (const c of staleItems) wrap.append(orderCardEl(c, now));
  }
  if (!askItems.length && !orderItems.length && !candItems.length && !sp.due.length && !sp.today.length && !sp.others.length && !sp.backlog.length && !staleItems.length) wrap.append(h('div', { class: 'empty', text: COPY.qAllDone }));
  return wrap;
}

// ---------- 通知 viewNotices ----------
const NOTICE_KIND = { stuck: ['卡住', 'k-bad'], stale: ['過時', 'k-bad'], done: ['完成', 'k-ok'], remind: ['提醒', 'k-rem'] }; // 要跟 lib/notices.js 產生的 kind 一一對上（test/p74five3.test.js 鎖住）
function openNotice(n) {
  markNoticeSeen(n.id);
  const t = n.target || {};
  if (t.type === 'todo') { state.qtab = 'open'; setTab('todo'); return; }
  if (t.type === 'job') {
    const w = usableWs();
    const jt = w ? jobTarget(w, t.id) : null; // 找不到（問題已解決、檔案換了）就只回首頁
    if (jt) {
      state.wsExp.add(jt.key);
      if (jt.sec === 'done') state.wsSec.done = true;
      if (jt.sec === 'run') state.p72.sets.add('run5More');
      requestAnimationFrame(() => requestAnimationFrame(() => { const el = document.getElementById(wsDomId(jt.key)); if (el) el.scrollIntoView({ block: 'center', behavior: scrollBehavior() }); }));
    }
    setTab('home');
    return;
  }
  render();
}
function viewNotices() {
  const wrap = h('div', { class: 'noticepage' });
  wrap.append(h('div', { class: 'v75nhead' }, h('b', { text: '通知' })));
  const nm = noticeModel();
  if (!nm.items.length) { wrap.append(h('div', { class: 'empty', text: '目前沒有新通知' })); return wrap; }
  const todayIso = isoOf(new Date(nowMs()));
  const groups = [['今天', nm.items.filter((x) => isoOf(new Date(x.at)) === todayIso)], ['更早', nm.items.filter((x) => isoOf(new Date(x.at)) !== todayIso)]];
  for (const [label, list] of groups) {
    if (!list.length) continue;
    wrap.append(h('div', { class: 'sec v75nsec', text: label }));
    for (const n of list) {
      const [kindText, kindCls] = NOTICE_KIND[n.kind];
      const time = '　' + clockText(n.at);
      const body = h('div', { class: 'bd' }, h('span', { class: 'bdt', text: n.title + time }));
      const mark = h('i', { class: n.unread ? 'unread' : 'read', 'aria-label': n.unread ? '未讀' : null });
      const tag = h('span', { class: 'kind ' + kindCls, text: kindText });
      body.append(h('span', { class: 'go', text: n.kind === 'stuck' || n.kind === 'stale' ? '看這件工作 ›' : n.target.type === 'todo' ? '去驗收 ›' : '看結果 ›' }));
      wrap.append(h('button', { class: 'n nbtn' + (n.unread ? ' unreadrow' : ''), type: 'button', onclick: () => openNotice(n) }, mark, tag, body));
    }
  }
  return wrap;
}

// ---------- 嘿嘿：快捷鍵與「有 N 件要你決定」 ----------
function quickChipRow(ta, wk) {
  const chips = loadChips(lsGet(CHIPS_KEY));
  // 工作膠囊：開著＝這一則走加密留言；送出後維持開著（使用者自己關）；工作專案追問時自動開、關不掉
  const pill = h('button', { class: 'chip qchip workpill' + (wk && wk.on ? ' on' : ''), type: 'button', text: wk && wk.locked ? '🖥️ 交給電腦（工作鎖定）' : '🖥️ 交給電腦', 'aria-pressed': wk && wk.on ? 'true' : 'false', disabled: wk && wk.locked ? true : null,
    'aria-label': wk && wk.locked ? '交給電腦，工作專案追問時固定開著' : '直接交給電腦：不給雲端試，內容只走加密通道（工作留言也用這個）',
    onclick: () => { setWorkMode(!state.workPill); if (state.workPill) { cloud.mode = 'thinking'; if (!cloudSource()) toast('雲端還沒開，交給電腦的留言要等加密通道打開才送得出（可以先寫、先排隊）', true); } render(); scrollBottom(); } });
  return h('div', { class: 'quickchips', role: 'group', 'aria-label': '快捷鍵' }, pill, ...chips.map((t) => h('button', {
    class: 'chip qchip', type: 'button', text: t,
    onclick: () => { const v = applyChip(ta.value, t); ta.value = v; setDraft('chat', v); ta.focus(); }, // 只填進輸入框，不直接送
  })));
}
function workButton(wk) {
  // 11-19 使用者決定：原本的「工」改成 🖥️「直接交給電腦」。旗標照舊（needs=local_login、work）：不帶主機信封、內容不上雲，
  // 工作留言的保護不變、舊「工」留言電腦端照舊認得；電腦排程收件回一句「收到，交給電腦」並開【回電腦】卡（hub.py handoff_cards）
  return h('button', { class: 'work-toggle' + (wk.on ? ' on' : ''), type: 'button', text: '🖥️', title: '直接交給電腦',
    'aria-label': wk.locked ? '交給電腦已鎖定（工作內容）。' : '直接交給電腦：不給雲端試，內容只走加密通道（工作留言也用這個）。', 'aria-pressed': wk.on ? 'true' : 'false', disabled: wk.locked ? true : null,
    onclick: () => { setWorkMode(!state.workPill); if (state.workPill) cloud.mode = 'thinking'; render(); } });
}
// 11-09 a-cim4g3：橫幅改「N 件卡住等你」，只算擋住任務的決定卡（看板「等我」欄還沒答的 ask），知識庫題不算；點了到首頁「等我」欄。
// 底欄問答徽章只算題庫題；舊版面的「有 N 件要你決定」橫幅保留處理總數。
function blockingAskCount() {
  const wait = kanbanModel().columns.find((c) => c.key === 'waiting');
  return wait ? wait.cards.reduce((n, c) => n + (c.asks || []).filter((x) => x && (x.type === 'ask' || x.type === 'work') && x.phase && ['open', 'failed'].includes(x.phase.key)).length, 0) : 0;
}
function decideBar() {
  let n = 0;
  const kb = kanbanOn();
  try { n = state.data ? (kb ? blockingAskCount() : decisionCount()) : 0; } catch (e) { n = 0; }
  if (!n) return null;
  if (kb) return h('button', { class: 'decidebar', type: 'button', text: n + ' 件卡住等你 ›', onclick: () => { kanbanColumn = 'waiting'; setTab('home'); } });
  return h('button', { class: 'decidebar', type: 'button', text: '有 ' + n + ' 件要你決定 ›', onclick: () => { state.qtab = 'open'; setTab('todo'); } });
}

// ---------- 設定：嘿嘿快捷鍵（只有五欄版開著才出現） ----------
function quickChipsCard() {
  const cur = loadChips(lsGet(CHIPS_KEY));
  const inputs = [0, 1, 2].map((i) => h('input', { type: 'text', value: cur[i] || '', maxlength: String(CHIP_MAX), autocomplete: 'off', 'aria-label': '快捷鍵 ' + (i + 1) }));
  return h('section', { class: 'card' }, h('h2', { text: '嘿嘿快捷鍵' }),
    h('div', { class: 'hint', text: '輸入框上方最多三顆，每顆最多 ' + CHIP_MAX + ' 字。點了只會填進輸入框，不會直接送出。留空的不顯示；全部清空會回到預設。' }),
    ...inputs,
    h('div', { class: 'actions' },
      h('button', { class: 'btn small', type: 'button', text: '儲存', onclick: () => {
        const v = saveChips(inputs.map((x) => x.value));
        try { if (v == null) ls.removeItem(CHIPS_KEY); else ls.setItem(CHIPS_KEY, v); } catch (e) { toast('存不了', true); return; }
        toast('已儲存');
        render();
      } }),
      h('button', { class: 'btn ghost small', type: 'button', text: '回到預設', onclick: () => { try { ls.removeItem(CHIPS_KEY); } catch (e) { /* ignore */ } render(); } })));
}

function viewHome(p) {
  const ws = usableWs();
  if (!kanbanOn() && ws) return viewHomeV75(p, ws, getReminders()); // ?layout=five 臨時開的五欄版
  return viewHomeKanban(p, ws); // 11-28：v71 狀態卡、v72 交辦與提問兩個舊版面已刪
}

// 草稿框：內容存在這台手機（lib/drafts.js，agent.draft.*），切分頁、關掉 App 都還在；送出成功才清。
// opts.initial：沒有草稿時textarea 的預設內容（日記帶入目前已送出的內容）；opts.base：內容跟 base 一樣就不算草稿
// 11-28 紀錄頁壓緊：輸入框預設矮（rows），打字超過就自動長高，不用拉右下角
function autoGrow(ta) {
  const fit = () => { if (!ta.isConnected) return; ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; };
  ta.addEventListener('input', fit);
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fit);
}
function draftArea(key, placeholder, rows, opts = {}) {
  const ta = h('textarea', { placeholder, rows: rows || 3 });
  ta.value = (hasDraft(key) && !(opts.noClear && !getDraft(key).trim())) ? getDraft(key) : (opts.initial || ''); // opts.noClear：空白草稿不當成「清空」，照樣預填已寫過的答案（日記）； 草稿是空字串＝使用者清空，不能再填回舊答案
  const note = h('div', { class: 'draft-hint', text: '草稿已存在這台手機' });
  note.hidden = !getDraft(key).trim();
  ta.addEventListener('input', () => {
    if (opts.base != null && ta.value.trim() === String(opts.base).trim()) clearDraft(key);
    else if (opts.base != null) setEdit(key, ta.value);
    else setDraft(key, ta.value);
    note.hidden = !getDraft(key).trim();
  });
  ta.addEventListener('blur', () => { if (state.pending) setTimeout(render, 0); });
  if (opts.grow) autoGrow(ta);
  const wrap = h('div', { class: 'draftbox' }, ta, note, opts.work ? h('div', { class: 'hint', text: WORK_HINT }) : null);
  wrap.ta = ta;
  return wrap;
}

// ---------- 2. 待我（Questions.md 全部題目＋Live.md「等你」，依題號去重） ----------
// 一次 render 只解析一次：Live.md／Questions.md 沒換、送出紀錄沒變，就重用上次的解析結果（換內容時 state.data.x 引用會變，自動失效）
let dMemo = { live: null, questions: null, sentKey: '', val: null, id: 0 };
const sentKeyOf = () => state.sent.length + ':' + state.sent.filter((r) => r.received).length + ':' + state.obRev;
// 還沒送成功的回答（排隊中、送出中、失敗）：題號 → outbox 項目（同一題取最後一筆）。這些卡片不算待答
let pmMemo = { rev: -1, val: new Map() };
function pendMap() {
  if (pmMemo.rev === state.obRev) return pmMemo.val;
  const m = new Map();
  for (const it of [...state.ob].sort((a, b) => a.createdAt - b.createdAt)) if (it.kind === 'answer' && it.state !== 'sent' && it.payload && it.payload.qid) m.set(it.payload.qid, it);
  pmMemo = { rev: state.obRev, val: m };
  return m;
}
const cst = (c) => cardState(c, state.sent, Date.now(), pendMap());
const opn = (cards) => openCards(cards, state.sent, pendMap());
function derive() {
  const d = state.data;
  if (dMemo.val && dMemo.live === d.live && dMemo.questions === d.questions && dMemo.sentKey === sentKeyOf() && dMemo.pcText === (d.stateText || '')) return dMemo.val;
  const p = parseLive(d.live);
  const pcs = pcState();
  const cards = applyStillYours(buildCards(d.questions || '', p.waiting), pcs ? pcs.questions : [], pcs ? pcs.applyingStuckDays : null);
  const before = state.sent.filter((r) => r.received).length;
  reconcileIfLoaded(state.sent, cards, d.questions, d.live); // Questions.md 讀不到時不標成「已收到」
  if (state.sent.filter((r) => r.received).length !== before) saveSent(ls, state.sent);
  const open = opn(cards);
  dMemo = { live: d.live, questions: d.questions, sentKey: sentKeyOf(), pcText: d.stateText || '', val: { p, cards, open }, id: dMemo.id + 1 };
  return dMemo.val;
}

function currentCards() { return derive().cards; }

// 提醒資料（首頁「重要提醒」與「提醒事項」頁共用）：定期提醒用電腦端 state.json 的 routines（看板規則算的下次日期），
// 一次性提醒用 Task.md 未打勾的 [remind]（看板的日期判斷）。state.json 沒有 routines（舊檔、讀不到）→ routines 為 null，只用提醒表的名稱分流
function reminderData(now = new Date()) {
  const todayIso = isoOf(now);
  const tasks = withDoneOverlay(taskInfo().tasks); // 手機剛按完成的先當成已打勾
  const pc = pcState(now.getTime());
  const raw = pc && pc.routines ? pc.routines : null;
  const routines = raw ? routineView(raw, tasks, todayIso) : null;
  const settings = parseRemindSettings(state.data.task || '');
  const reminds = oneTimeReminders(tasks, todayIso, routinePrefixes(raw, settings));
  return { todayIso, tasks, routines, reminds, settings, staleNote: raw ? routinesStaleNote(pc.generatedMs, now.getTime()) : null, raw };
}

// 重要提醒（首頁）：以分鐘為單位重算（跨 17:45、跨日會自動更新）
let rMemo = { sig: '', val: null };
function getReminders() {
  if (!state.data) return { rows: [], count: 0, importantQids: [], backlog: 0 };
  const now = new Date();
  const dv = derive();
  const { tasks } = taskInfo();
  const sig = [dMemo.id, state.data.task, state.data.stateText, JSON.stringify(state.tnum), state.accepted.size, state.obRev, Math.floor(now.getTime() / 60000)].join('\x01'); // obRev：手機按了完成，首頁提醒要馬上少一件
  if (rMemo.sig === sig) return rMemo.val;
  const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yr = readJournal(state.data.task || '', y.getMonth() + 1, y.getDate());
  const js = journalStatus(state.data.task || '', now);
  const journal = { today: js, yesterday: { found: yr.found, checked: yr.checked, filled: yr.filled, month: y.getMonth() + 1, day: y.getDate() } };
  const rd = reminderData(now);
  const val = buildReminders({ openCards: dv.open, tasks: rd.tasks, journal, now, routines: rd.routines, reminds: rd.reminds });
  rMemo = { sig, val };
  return val;
}

function pendingCount() {
  if (!state.data) return 0;
  return derive().open.length;
}

const deadlineChip = (d) => (hasDeadline(d) ? '期限 ' + (d.length > 22 ? d.slice(0, 22) + '…' : d) : '');

// 期限標籤：有日期寫「期限 MM-DD」，3 天內（含今天、逾期）改成橘底「還有 N 天（MM-DD）」；只有文字期限照舊顯示
function dueTag(c) {
  const ymd = dueOf(c);
  const info = ymd ? dueInfo(ymd, nowMs()) : null;
  if (info && info.soon) return h('span', { class: 'tag due-soon', text: info.text + '（' + mmdd(ymd) + '）' });
  if (ymd) return h('span', { class: 'tag warn', text: '期限 ' + mmdd(ymd) });
  if (hasDeadline(c.deadline)) return h('span', { class: 'tag warn', text: deadlineChip(c.deadline) });
  return c.liveKind === 'deadline' ? h('span', { class: 'tag warn', text: '有期限' }) : null;
}

const optTitle = (o) => optShort(o.label).replace(/\s*[（(](?:強烈)?建議[）)]\s*/g, '').trim();
// 只認解析端標的 rec（lib/questions.js isRecMark）：以前標籤裡出現「建議」兩字就算，「B：不照 Codex 建議做」會被排第一、掛建議（P79 F3-03）
const optIsRec = (o) => !!o.rec;
const recAllSet = new Set(); // 按過「全部照建議」而且還沒改動選項的題號：送出時加註「（照建議）」
const sameKeys = (a, b) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|');

// holdSend 的 commit：記下按下去當下的補充草稿，時間到才 sendAnswer(…, { held: true })（不收鍵盤、不捲動、改過的草稿不清；P79 F3-04）
function heldAnswer(c, answer) {
  const draft = getDraft('ans:' + c.qid);
  return () => sendAnswer(c, answer, undefined, { held: true, draft });
}
// 單選題點一下：3 秒復原條（文字帶題目短名），時間到才真的送。送出的是代號，跟以前選了再按「送出答案」一樣
function instantAnswer(c, o) {
  if (state.busy) return;
  const text = '已答『' + shortTitle(c.title, 10) + '』：' + o.key + ' ' + optTitle(o);
  holdSend('q:' + c.qid, o.key, { kind: 'qhold', qid: c.qid, keys: [o.key] }, heldAnswer(c, o.key), text);
}
// 照建議（列上的小鈕、多小題都有建議時）：送實際代號加註「（照建議）」，一樣有復原條
function sendRecommended(c, keys) {
  if (state.busy || !keys.length) return;
  const names = keys.map((k) => { const o = c.options.find((x) => x.key === k); return o ? k + ' ' + optTitle(o) : k; }).join('、');
  holdSend('q:' + c.qid, keys[0], { kind: 'qhold', qid: c.qid, keys }, heldAnswer(c, keys.join('、') + '（照建議）'), '已答『' + shortTitle(c.title, 10) + '』：' + names + '（照建議）');
}
// 改答案：單一代號「改答：B 標題」，多個代號「改答：A1、B2」（電腦端以最後一個「改答：」為準）
function redoAnswer(c, letters) {
  if (letters.length === 1) { const o = c.options.find((x) => x.key === letters[0]); return '改答：' + letters[0] + (o ? ' ' + optTitle(o) : ''); }
  return '改答：' + letters.join('、');
}

// 選項按鈕。opts.instant：單選題，點一下就送（3 秒復原）；沒有就是「選取」（多小題每組單選、可複選的題）。
// 分組只看小題標題（lib/questions.js parseOptionGroups）；建議的選項排第一顆、實心藍
function optionButtons(c, opts = {}) {
  const sel = state.sel[c.qid] || (state.sel[c.qid] = new Set());
  // 沒有分組資訊（舊資料）就整題當一組
  const groups = c.groups && c.groups.length ? c.groups : [{ name: '', multi: c.multi, keys: c.options.map((o) => o.key) }];
  const instant = !!opts.instant;
  const rkSet = new Set(c.options.length ? recommendedKeys(groups.map((g) => ({ ...g, options: c.options.filter((o) => g.keys.includes(o.key)) })), c.suggestKey) : []);
  const hp = undoHold.pending();
  const heldKeys = instant && hp && hp.key === 'q:' + c.qid && hp.item && hp.item.keys ? hp.item.keys : []; // 按下去、3 秒內還能復原的那個
  const wrap = h('div', { class: 'optgroups' });
  const btns = [];
  const boxes = [];
  const paint = () => {
    for (const { b, o } of btns) {
      const on = sel.has(o.key) || heldKeys.includes(o.key);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.firstChild.textContent = (on ? '✓ ' : '') + o.key;
    }
  };
  groups.forEach((g, gi) => {
    const box = h('div', { class: 'opts', role: 'group', 'aria-label': (g.name ? g.name + '：' : '') + (g.multi ? '選項（可複選）' : '選項（單選）') });
    const gopts = c.options.filter((o) => g.keys.includes(o.key));
    // 複驗 M1：選項本身沒標（建議）、只在「建議：B。…」寫代號的舊題，收合列寫「建議：B」，展開後也要標 B（跟列用同一個來源 recommendedKeys）
    const isRec = (o) => optIsRec(o) || rkSet.has(o.key);
    for (const o of [...gopts.filter(isRec), ...gopts.filter((x) => !isRec(x))]) {
      const b = optBtn({
        key: o.key, title: optTitle(o), desc: optDesc(o.label), rec: isRec(o),
        onclick: () => {
          if (state.busy) return;
          if (instant) { instantAnswer(c, o); return; }
          recAllSet.delete(c.qid);
          if (g.multi) { if (sel.has(o.key)) sel.delete(o.key); else sel.add(o.key); } else if (sel.has(o.key)) sel.delete(o.key); else { for (const k of g.keys) sel.delete(k); sel.add(o.key); }
          box.classList.remove('missing');
          paint();
          if (opts.onChange) opts.onChange();
        },
      });
      btns.push({ b, o });
      box.append(b);
    }
    boxes.push({ box, g });
    if (groups.length > 1 || g.name) wrap.append(h('div', { class: 'ogroup-name', text: g.name || '第 ' + (gi + 1) + ' 組' + (g.multi ? '（可複選）' : '') }));
    wrap.append(box);
  });
  paint();
  wrap.repaint = paint;
  // 第一個還沒選的小題：捲過去並標紅框（送出鈕灰的時候按了會用到）
  wrap.firstMissing = () => {
    const x = boxes.find(({ g }) => !g.keys.some((k) => sel.has(k)));
    if (x) { x.box.classList.add('missing'); if (x.box.scrollIntoView) x.box.scrollIntoView({ block: 'center', behavior: scrollBehavior() }); }
    return !!x;
  };
  return wrap;
}

// 待我頁用：題號 → 相關專案／任務（viewTodo 每次重算）
let qlinks = { proj: new Map(), tasks: [] };

// 題目的作答區（問題頁的展開卡用）。11-20 問答一次到位 2.3／2.5：
//  前情、逐項在最上面；單選題點選項就送（沒有「送出答案」「照建議」鈕）；多小題每組單選＋「全部照建議」先選好＋進度送出鈕；
//  沒有選項的題內文直接攤開、輸入框 2 行、沒字時送出鈕灰的；舊的動手題換成「做完了」「還沒，先留著」
function answerForm(c, st, opts = {}) {
  const out = [];
  const facts = answerFacts(opts.body !== false ? bodyForDisplay(c.body, c.options) : []);
  const hasOpts = c.options.length > 0;
  const groups = c.groups && c.groups.length ? c.groups : [{ name: '', multi: c.multi, keys: c.options.map((o) => o.key), options: c.options }];
  const instant = hasOpts && groups.length === 1 && !groups[0].multi && st === 'open';
  const sel = state.sel[c.qid] || (state.sel[c.qid] = new Set());
  if (facts.context) out.push(h('div', { class: 'qctx', text: facts.context }));
  if (facts.items.length) {
    out.push(h('ol', { class: 'qitems', 'aria-label': '這次要改的項目' }, ...facts.items.map((it) => h('li', {}, h('b', { text: it.what }), it.side ? h('span', { class: 'qside', text: it.side }) : null))));
  }
  if (!hasOpts && c.choice) out.push(h('div', { class: 'hint choicemiss', text: '選項格式讀不到，請直接打字' })); // 題庫標了「題型：選擇」但 App 解析不到選項
  const rk = hasOpts ? recommendedKeys(groups.map((g) => ({ ...g, options: c.options.filter((o) => g.keys.includes(o.key)) })), c.suggestKey) : [];
  const submitBtn = h('button', { class: 'btn wide', type: 'button', text: '送出' });
  const area = draftArea('ans:' + c.qid, hasOpts ? '補充說明（選填）' : '寫下你的答案', hasOpts ? 2 : 2);
  let picker = null;
  const refreshSubmit = () => {
    let off; let label;
    if (!hasOpts) { off = !area.ta.value.trim(); label = off ? '先寫點內容' : '送出答案'; } else if (groups.length > 1) {
      const picked = groups.filter((g) => g.keys.some((k) => sel.has(k))).length;
      off = picked < groups.length;
      label = off ? '送出（已選 ' + picked + '／' + groups.length + '）・還差 ' + (groups.length - picked) + ' 題' : '送出（已選 ' + groups.length + '／' + groups.length + '）';
    } else {
      const n = c.options.filter((o) => sel.has(o.key)).length;
      off = n === 0; label = off ? '先選一個' : '送出（已選 ' + n + '）';
    }
    submitBtn.classList.toggle('is-off', off);
    submitBtn.setAttribute('aria-disabled', off ? 'true' : 'false');
    submitBtn.textContent = label;
  };
  if (hasOpts) {
    if (groups.length > 1 || groups[0].multi) {
      if (groups.length === 1) out.push(h('div', { class: 'hint', text: '可複選，選好再按送出' }));
      if (rk.length) out.push(h('button', { class: 'btn ghost wide qrecall', type: 'button', text: '全部照建議（' + rk.join('・') + '）',
        onclick: () => { sel.clear(); for (const k of rk) sel.add(k); recAllSet.add(c.qid); for (const bx of document.querySelectorAll('#q-' + c.qid + ' .opts.missing')) bx.classList.remove('missing'); picker.repaint(); refreshSubmit(); } }));
    }
    picker = optionButtons(c, { instant, onChange: refreshSubmit });
    out.push(picker);
  }
  // 建議（理由）與不回的話：直接顯示在選項下面，作答不用打開背景。建議只寫代號而且選項上已經有「建議」標籤：不再多一行
  const reason = suggestReason(facts.suggest);
  // 複驗 M1：有理由就整句顯示（「B。比較省事。」），不要只剩「比較省事。」讓人猜是哪個；只有代號而且選項已標建議才省略
  const sugLine = reason ? facts.suggest : (facts.suggest && !(hasOpts && c.options.some(optIsRec)) ? facts.suggest : '');
  const factsEl = (sugLine || facts.noReply) ? h('div', { class: 'qfacts' },
    sugLine ? h('div', { class: 'qfact' }, h('b', { text: '建議：' }), h('span', { text: sugLine })) : null,
    facts.noReply ? h('div', { class: 'qfact' }, h('b', { text: '不回的話：' }), h('span', { text: facts.noReply })) : null) : null;
  if (!hasOpts && facts.rest.length) out.push(mdBlock(facts.rest.join('\n'), 'more md qbody')); // 沒有選項：內文要看了才知道要答什麼，直接攤開
  if (factsEl) out.push(factsEl);
  const submit = () => {
    if (state.busy) return;
    if (hasOpts) {
      if (groups.some((g) => !g.keys.some((k) => sel.has(k)))) { if (picker) picker.firstMissing(); return; }
      const letters = c.options.filter((o) => sel.has(o.key)).map((o) => o.key);
      const text = area.ta.value;
      let ans = composeAnswer(letters, text, c.options.map((o) => o.key));
      if (recAllSet.has(c.qid) && !text.trim() && sameKeys(letters, rk)) ans += '（照建議）';
      sendAnswer(c, ans);
      return;
    }
    const t = area.ta.value.trim();
    if (t) sendAnswer(c, t);
  };
  submitBtn.addEventListener('click', submit);
  if (!hasOpts && c.doing) {
    // 舊的動手題：「做完了」「還沒，先留著」兩顆＋選填一行備註，走既有 doingPayload
    out.push(h('div', { class: 'hint', text: '做完再按「做完了」；備註可以不寫' }), area,
      h('div', { class: 'actions doing2' },
        h('button', { class: 'btn', type: 'button', text: '做完了', onclick: () => { if (!state.busy) sendDoStatus(c, '已完成', area.ta.value); } }),
        h('button', { class: 'btn ghost', type: 'button', text: '還沒，先留著', onclick: () => { if (!state.busy) sendDoStatus(c, '還沒做', area.ta.value); } })));
  } else if (!hasOpts) {
    area.ta.addEventListener('input', refreshSubmit);
    refreshSubmit();
    out.push(area, h('div', { class: 'actions' }, submitBtn));
  } else if (!instant) {
    // 多小題／可複選：補充說明先收成小按鈕（有草稿就直接打開），再放進度送出鈕
    let addNote = null;
    if (!getDraft('ans:' + c.qid).trim() && !state.expanded.has('qnote:' + c.qid)) {
      area.hidden = true;
      addNote = h('button', { class: 'btn ghost qaddnote', type: 'button', text: '＋補充說明', onclick: () => { state.expanded.add('qnote:' + c.qid); area.hidden = false; addNote.hidden = true; area.ta.focus(); } });
    }
    refreshSubmit();
    out.push(addNote, area, h('div', { class: 'actions' }, submitBtn));
  }
  // 背景（題目內文＋選項說明）預設收起，放在最後；開或關記在 state.expanded（qbg:<題號>）。有選項的題才收；沒有選項的內文已經攤開在上面
  const shown = hasOpts ? facts.rest : [];
  const extra = (opts.extra || []).filter(Boolean);
  if (shown.length || extra.length) {
    const k = 'qbg:' + c.qid;
    const det = h('details', { class: 'qbg' }, h('summary', { text: '背景' }));
    if (state.expanded.has(k)) det.open = true;
    det.addEventListener('toggle', () => { if (det.open) state.expanded.add(k); else state.expanded.delete(k); });
    if (extra.length) det.append(...extra);
    if (shown.length) det.append(mdBlock(shown.join('\n'), 'more md'));
    out.push(det);
  }
  return out.filter(Boolean);
}

// 答案文字裡最後一個答案：有「改答：」就取最後一個，沒有就整段併成一行
function latestAnswer(text) {
  const ls = String(text || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const redo = [...ls].reverse().find((l) => /^改答[：:]/.test(l));
  return redo || ls.join(' ');
}
// 摘要「A 標題」→「A：標題」（✓ 你答了 A：先問協理）；沒有代號的自由文字原樣
const ansWithColon = (sm) => String(sm || '').replace(/^([A-H][1-9]?)\s+(?=\S)/, '$1：');
// 「你答了 A：標題」；自由文字「你答了：文字」；摘要是空的（答案已被電腦收走、手機上看不到內容）→「答案已交給電腦」
const ansLine = (sm) => { const t = String(sm || '').trim(); if (!t) return '答案已交給電腦'; return /^[A-H][1-9]?(?:\s|、|$)/.test(t) ? '你答了 ' + ansWithColon(t) : '你答了：' + t; };
// 電腦端結題後帶回來的「Agent 做了什麼」（mobile/state.json questions[].result）
function resultOf(qid) {
  const pc = pcState();
  const q = pc ? pc.questions.find((x) => x.id === qid && x.result) : null;
  return q ? q.result : '';
}

// 答完的卡（題庫題）：題目／「✓ 你答了 A：標題」／狀態＋「改答案」，留在原位。狀態只用四段字：已存手機 → 已送出，等電腦收 → 電腦收到了 → 已照做
function answeredCard(c, st, rec) {
  const pend = pendMap().get(c.qid);
  const sm = pend && pend.payload ? pend.payload.summary || answerSummary(c, pend.payload.answer) : rec ? rec.summary : answerSummary(c, latestAnswer(c.answer));
  const res = st === 'pc' || st === 'received' ? resultOf(c.qid) : '';
  const status = res ? '已照做：' + res
    : st === 'queued' ? '已存手機' + (isOffline() ? '（沒網路，連上自動送）' : '')
      : st === 'sent' ? '已送出，等電腦收'
        : applyingText(c) || '電腦收到了';
  const box = h('div', { class: 'q qcard qans' + (res ? ' did' : ''), id: 'q-' + c.qid });
  const k = 'qedit:' + c.qid;
  const open = state.expanded.has(k);
  box.append(h('div', { class: 'qa-title' }, h('span', { class: 'qid', text: c.qid }), h('span', { text: ' ' + c.title })),
    h('div', { class: 'qa-ans', text: '✓ ' + ansLine(sm) }),
    h('div', { class: 'qa-foot' },
      h('span', { class: 'qstate-text' + (res ? ' did' : ''), role: 'status', text: status }),
      h('button', { class: 'btn ghost small', type: 'button', 'aria-expanded': open ? 'true' : 'false', text: open ? '先不改' : '改答案',
        onclick: () => {
          if (open) state.expanded.delete(k);
          else { state.expanded.add(k); state.sel[c.qid] = new Set(answerKeys(latestAnswer(c.answer) || (rec ? rec.summary : ''))); }
          render();
        } })));
  if (open) box.append(editPanel(c, latestAnswer(c.answer) || (rec ? rec.summary : '')));
  return box;
}

// 改答案面板：帶回原選擇（打勾），「改成這個答案」送「改答：B 標題」；下面一格「補充條件（選填）」單獨送
function editPanel(c, latest) {
  const box = h('div', { class: 'qedit' });
  const sel = state.sel[c.qid] || (state.sel[c.qid] = new Set());
  const prev = answerKeys(latest);
  const groups = c.groups && c.groups.length ? c.groups : [{ name: '', multi: c.multi, keys: c.options.map((o) => o.key) }];
  if (c.options.length) {
    const redo = h('button', { class: 'btn wide', type: 'button', text: '改成這個答案' });
    const refresh = () => {
      const full = groups.every((g) => g.keys.some((k) => sel.has(k)));
      const letters = c.options.filter((o) => sel.has(o.key)).map((o) => o.key);
      const off = !full || sameKeys(letters, prev);
      redo.classList.toggle('is-off', off);
      redo.setAttribute('aria-disabled', off ? 'true' : 'false');
    };
    redo.addEventListener('click', () => {
      if (state.busy) return;
      const letters = c.options.filter((o) => sel.has(o.key)).map((o) => o.key);
      if (!groups.every((g) => g.keys.some((k) => sel.has(k))) || sameKeys(letters, prev)) return;
      const ans = redoAnswer(c, letters);
      holdSend('q:' + c.qid, letters[0], { kind: 'qhold', qid: c.qid, keys: letters }, heldAnswer(c, ans), '已改答『' + shortTitle(c.title, 10) + '』：' + ansWithColon(answerSummary(c, ans)));
    });
    box.append(h('div', { class: 'hint', text: '改成哪一個' }), optionButtons(c, { instant: false, onChange: refresh }), redo);
    refresh();
  }
  const area = draftArea('ans:' + c.qid, '補充條件（選填）', 2);
  box.append(area, h('div', { class: 'actions' }, h('button', { class: 'btn ghost', type: 'button', text: '送出補充', onclick: () => {
    const t = area.ta.value.trim();
    if (!t) { toast('先寫點內容', true); return; }
    if (!state.busy) sendAnswer(c, t);
  } })));
  return box;
}

// 「其他（有空再答）」的兩行一列：題號＋題目（2 行截斷）＋「建議：A 短字」，右邊「照建議」小鈕（一下送出＋復原）；點列就地展開，一次只開一題
function suggestShort(c, rk) {
  const clip = (s) => { const a = [...s]; return a.length > 24 ? a.slice(0, 23).join('') + '…' : s; };
  if (rk.length) return clip(rk.map((k) => { const o = c.options.find((x) => x.key === k); return o ? k + ' ' + optTitle(o) : k; }).join('、'));
  const f = answerFacts(bodyForDisplay(c.body, c.options));
  return f.suggest ? clip(f.suggest) : '';
}
function otherRow(c) {
  const rk = c.options.length ? recommendedKeys(c.groups, c.suggestKey) : [];
  const sug = suggestShort(c, rk);
  const row = h('div', { class: 'qrow', id: 'q-' + c.qid });
  row.append(h('button', { class: 'qrow-main', type: 'button', 'aria-expanded': 'false', 'aria-label': c.qid + ' ' + c.title + (sug ? '，建議：' + sug : '') + '，點開作答', onclick: () => { state.openQ = c.qid; render(); } },
    h('span', { class: 'qrow-t' }, h('span', { class: 'qid', text: c.qid }), inlineHtml(c.title, 'qrow-title')),
    sug ? h('span', { class: 'qrow-sug', text: '建議：' + sug }) : null));
  if (rk.length) row.append(h('button', { class: 'btn ghost small qrow-rec', type: 'button', text: '照建議', 'aria-label': '照建議答 ' + c.qid, onclick: () => sendRecommended(c, rk) }));
  return row;
}

function questionCard(c, st, o = {}) {
  // 11-20：待答、沒擱置的題直接攤開（題目＋前情＋選項＋建議＋不回的話），不用先點卡片；已答的收成三行（answeredCard）；擱置、排隊失敗的照舊
  const inline = st === 'open' && !c.backlog && c.source !== 'dup';
  const open = inline || state.openQ === c.qid;
  const rec = [...state.sent].reverse().find((r) => r.qid === c.qid);
  if (['queued', 'sent', 'received', 'pc'].includes(st) && c.source !== 'dup') return answeredCard(c, st, rec);
  const dated = !!dueOf(c);
  const box = h('div', { class: 'q qcard' + (dated || c.liveKind === 'deadline' ? ' deadline' : '') + (st !== 'open' ? ' done' : '') + (st === 'ghost' ? ' ghost' : ''), id: 'q-' + c.qid });
  const expandable = st !== 'queued' && st !== 'failed' && st !== 'ghost' && c.source !== 'dup';
  const meta = h('div', { class: 'qmeta' },
    h('span', { class: 'qid', text: c.qid }),
    dueTag(c),
    c.today ? h('span', { class: 'tag today', text: '今日' }) : null,
    c.backlog ? h('span', { class: 'tag', text: '擱置' }) : null,
    o.collapse ? h('button', { class: 'qcollapse', type: 'button', text: '收起 ‹', onclick: o.collapse }) : null);
  const title = inlineHtml(c.title, open ? 'qtitle' : 'qtitle clamp2'); // P70 M3b：收合時標題最多 2 行
  if (expandable && !inline) {
    const hint = st === 'open' ? (c.options.length ? '點一下選擇或作答' : '點一下作答') : '點一下看';
    box.append(h('button', {
      class: 'qhead', type: 'button', 'aria-expanded': open ? 'true' : 'false',
      onclick: () => { state.openQ = open ? null : c.qid; render(); },
    }, meta, title, open ? null : h('div', { class: 'qtap', text: hint })));
  } else box.append(h('div', { class: 'qhead static' }, meta, title));
  // P70 UX：相關專案／任務晶片、「卡住」、「Live.md 等你」不擺在選項上方，改放進作答區的「背景」details（只在展開時算）
  const rp = open ? qlinks.proj.get(c.qid) || [] : [];
  const rt = open ? tasksOfQuestion(qlinks.tasks, c.qid) : [];
  const bgExtra = [];
  if (rp.length || rt.length) {
    bgExtra.push(h('div', { class: 'relchips' },
      ...rp.map((pr) => h('button', { class: 'tag chiplink', type: 'button', text: pr.pid + ' · ' + pr.name, onclick: () => openProject(pr) })),
      ...rt.map((t) => h('button', { class: 'tag chiplink', type: 'button', text: tlabel(t.tnum) + ' · ' + t.title, onclick: () => openTask(t.key) }))));
  }
  if (open && c.blocker) bgExtra.push(h('div', { class: 'qblock', text: '卡住：' + c.blocker }));
  if (open && c.live.length && c.source === 'questions') bgExtra.push(h('div', { class: 'hint', text: 'Live.md 等你：' + c.live.map((l) => l.label).join('、') }));
  if (st === 'queued' || st === 'failed') {
    box.append(obCardState(pendMap().get(c.qid)));
    return box; // 已經存手機了（或失敗了）：不再放回答按鈕，要改要刪到「我寫過的」
  }
  if (st === 'open' && c.stillYours) {
    box.append(h('div', { class: 'qstate stillyours', text: '⏳ 電腦已收到，還有你要做的' }));
  } else if (st === 'ghost') {
    box.append(h('div', { class: 'qstate ghost', text: '電腦那邊可能已處理（題目檔裡已經沒有這題）' }));
    return box; // 沒有回答按鈕
  }
  if (c.source === 'dup') {
    box.append(h('div', { class: 'qblock', text: '⚠ 這題在題目檔重複，沒辦法從手機回答，請到電腦確認' }));
    return box; // 一定送不出去，不放回答按鈕（QC 建議 6）
  }
  if (!open) return box;
  box.append(...answerForm(c, st, { extra: bgExtra }));
  return box;
}

// 問題頁：這張卡在目前的分頁（待答／已答）嗎；viewTodo 與送出後找下一題共用，順序才會跟畫面一致
const inTodoTab = (c) => qtabOf(cst(c), { kept: state.keepQ.has(c.qid) }) === state.qtab;
// 手機其他頁跳到問題頁時，題目已答落「已答」、沒答落「待答」
function qtabFor(qid) {
  const c = currentCards().find((x) => x.qid === qid);
  return c && qtabOf(cst(c)) === 'done' ? 'done' : 'open';
}

function viewTodo(p) {
  const cards = currentCards(p); // P70 M3b：動手題當一般題目顯示
  const tabOf = (c) => qtabOf(cst(c), { kept: state.keepQ.has(c.qid) });
  const nOpen = cards.filter((c) => tabOf(c) === 'open').length;
  const nDone = cards.filter((c) => tabOf(c) === 'done').length;
  const list = cards.filter(inTodoTab);
  const groups = splitGroups(list);
  if (state.openQ === undefined) { const first = state.qtab === 'open' ? groups.flatMap((g) => g.cards).find((c) => !c.backlog && cst(c) === 'open') : null; state.openQ = first ? first.qid : null; }
  const wrap = h('div');
  qlinks = { proj: projectsByQid(allProjects(state.data.project || ''), cards), tasks: taskInfo().tasks };
  const tabs = h('div', { class: 'chips tabbar qtabs', role: 'group', 'aria-label': '待答或已答' });
  for (const [k, label] of [['open', '待答 ' + nOpen], ['done', '已答 ' + nDone]]) {
    tabs.append(h('button', {
      class: 'chip' + (state.qtab === k ? ' active' : ''), type: 'button', text: label, 'aria-pressed': state.qtab === k ? 'true' : 'false',
      onclick: () => { state.qtab = k; state.keepQ.clear(); render(); }, // P70 UX：切換分頁就不再保留剛送出的精簡卡
    }));
  }
  wrap.append(h('div', { class: 'chipwrap' }, tabs));
  if (!list.length) wrap.append(h('div', { class: 'empty', text: state.qtab === 'open' ? COPY.qAllDone : '還沒有已答的題目' }));
  for (const g of groups) {
    wrap.append(h('div', { class: 'group-title', text: g.label }));
    for (const c of g.cards) if (!c.backlog) wrap.append(questionCard(c, cst(c)));
    const bl = g.cards.filter((c) => c.backlog);
    if (bl.length) wrap.append(backlogFold(bl, 'qbacklog:' + g.key)); // 12-05：舊版面的擱置題也收起來，跟看板版一致
  }
  return wrap;
}

// 擱置題收合區（12-05 建議 4）：預設收起，只顯示「擱置（N）」一行；點開才看得到每題（要「重啟 QXX」從這裡進）。
// 展開狀態只記在這次開著的 App（state.expanded），重開又是收起的
function backlogFold(cards, key) {
  const det = h('details', { class: 'qbg' }, h('summary', { text: '擱置（' + cards.length + '，不用答）' }));
  if (state.expanded.has(key)) det.open = true;
  det.addEventListener('toggle', () => { if (det.open) state.expanded.add(key); else state.expanded.delete(key); });
  for (const c of cards) det.append(questionCard(c, cst(c)));
  return det;
}

async function guarded(fn) {
  if (state.busy) return undefined;
  state.busy = true;
  setBusy(true);
  try { return await fn(); } catch (e) { toast(errMsg(e), true); if (e.partial && !demo) refresh(true); return undefined; } finally { state.busy = false; setBusy(false); }
}

// 送出中：整頁按鈕與輸入框變灰，防止重複送出
function setBusy(on) {
  for (const b of $('view').querySelectorAll('button, textarea, input, select')) b.disabled = on;
  document.body.classList.toggle('busy', on);
}

function scrollToCard(qid) {
  requestAnimationFrame(() => {
    const el = qid && document.getElementById('q-' + qid);
    if (el) el.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
  });
}

// 送出一題的答案：先存手機（寫入紀錄），卡片留在原位收成三行（✓ 你答了…／狀態），再背景送；捲到下一題還沒答的。
// 11-20：成功不再跳飄浮提示（回饋寫在卡片上）。payload 可省略（動手題用 doingPayload 自己組）
// opts.held：3 秒復原後才送（heldAnswer）。這段時間使用者可能已經在別張卡打字、往下滑（P79 F3-04）：
// 不收鍵盤（render 遇到輸入中會自己延後）、不捲動；補充草稿只在跟按下去那時一樣才清，之後改過的留著
function sendAnswer(c, answer, payload, opts = {}) {
  const held = !!opts.held;
  enqueue('answer', payload || answerPayload(c, answer));
  state.keepQ.add(c.qid); // P70 UX：剛送出的題在「待答」多留在原位，直到切換分頁或電腦已收到
  if (!held || getDraft('ans:' + c.qid) === opts.draft) clearDraft('ans:' + c.qid);
  state.sel[c.qid] = new Set();
  recAllSet.delete(c.qid);
  state.expanded.delete('qedit:' + c.qid);
  if (!held) blurActive();
  const p = parseLive(state.data.live);
  const cards = currentCards(p);
  qlinks = { proj: projectsByQid(allProjects(state.data.project || ''), cards), tasks: taskInfo().tasks };
  // 下一題：照畫面上的順序（有期限 → 今日必答 → 其他）往下找；剛答的這題先當起點
  const sp = todoOpenSplit();
  const seq = [...sp.due, ...sp.today, ...sp.others];
  const idx = seq.findIndex((x) => x.qid === c.qid);
  const next = [...seq.slice(idx + 1), ...seq.slice(0, Math.max(idx, 0))].find((x) => cst(x) === 'open') || null;
  if (state.openQ === c.qid) state.openQ = null; // 「其他」裡展開的那題答完就收成三行
  state.pending = false;
  render();
  if (!held) scrollToCard(next ? next.qid : null);
  return true;
}
// 舊的動手題：「做完了」「還沒，先留著」＋選填備註，走既有 doingPayload（答案欄寫一行「動手狀態：…」）
function sendDoStatus(c, st, note) {
  const existing = String(c.answer || '').split(/\n/).filter(Boolean);
  const pl = doingPayload(c, st, note, new Date(), existing);
  return sendAnswer(c, pl.answer, pl);
}

// ---------- 任務頁（新增任務＋依狀態分組） ----------
const TF_RESET = { open: false, mode: 'auto', pid: '', deadline: '', type: 'agent' };

function taskFormCard() {
  const tf = state.tf;
  if (!tf.open) {
    return h('section', { class: 'card slim' }, h('button', { class: 'btn wide', type: 'button', text: '＋新增任務', onclick: () => { state.tf = { ...TF_RESET, open: true }; render(); } }));
  }
  const popts = projectOptions(allProjects(state.data.project || ''), state.recentP, tf.pid);
  const choices = popts.choices;
  const area = draftArea('taskv3', '要 Agent 做什麼？', 4, { work: true });
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': '專案' });
  const sel = h('select', { 'aria-label': '選擇專案' });
  const addGroup = (label, items) => {
    if (!items.length) return;
    sel.append(h('optgroup', { label }, ...items.map((c) => h('option', { value: c.pid, text: c.pid + ' ' + c.name }))));
  };
  if (popts.extra) sel.append(h('optgroup', { label: '不在進行中清單' }, h('option', { value: popts.extra.pid, text: popts.extra.pid + (popts.extra.name ? ' ' + popts.extra.name : '') + '（' + popts.extra.note + '）' })));
  addGroup('最近用過', choices.filter((c) => c.recent));
  addGroup('進行中', choices.filter((c) => !c.recent));
  sel.append(h('optgroup', { label: '其他' }, h('option', { value: 'none', text: '不屬於任何專案' })));
  sel.value = popts.value;
  const paintSeg = () => {
    seg.replaceChildren(
      h('button', { class: 'chip' + (tf.mode === 'auto' ? ' active' : ''), type: 'button', 'aria-pressed': tf.mode === 'auto' ? 'true' : 'false', text: '● 自動', onclick: () => { tf.mode = 'auto'; paintSeg(); } }),
      h('button', { class: 'chip' + (tf.mode === 'pick' ? ' active' : ''), type: 'button', 'aria-pressed': tf.mode === 'pick' ? 'true' : 'false', text: '○ 選擇', onclick: () => { tf.mode = 'pick'; tf.pid = sel.value; paintSeg(); } }));
    sel.hidden = tf.mode !== 'pick';
    autoHint.hidden = tf.mode !== 'auto';
  };
  const autoHint = h('div', { class: 'hint', text: '由 Agent 判斷屬於哪個專案、獨立任務，或建議升格成專案' });
  sel.addEventListener('change', () => { tf.pid = sel.value; });
  const date = h('input', { type: 'date', 'aria-label': '期限（選填）' });
  date.value = tf.deadline || '';
  date.addEventListener('change', () => { tf.deadline = date.value; });
  const type = h('select', { 'aria-label': '類型' }, h('option', { value: 'agent', text: '交給 Agent' }));
  type.value = tf.type;
  type.addEventListener('change', () => { tf.type = type.value; });
  paintSeg();
  const submit = () => {
    const content = area.ta.value.trim();
    if (!content) { toast('請先寫點內容', true); return; }
    const project = tf.mode === 'auto' ? 'auto' : sel.value;
    if (!project) { toast('請選一個專案，或改選「自動」／「不屬於任何專案」', true); return; } // 不要默默寫成不屬於任何專案
    enqueue('task', { tag: tf.type, content, project, deadline: tf.deadline, where: '手機 App 任務頁' });
    blurActive();
    clearDraft('taskv3');
    if (/^P\d+$/.test(project)) state.recentP = pushRecentP(ls, project);
    state.tf = { ...TF_RESET };
    toast('✅ 已存手機 ' + hhmm(Date.now()) + '｜' + (isOffline() ? '沒網路，連上會自動送' : '送出中'));
    state.pending = false;
    render();
    window.scrollTo(0, 0);
  };
  return h('section', { class: 'card' }, h('h2', { text: '＋新增任務' }),
    h('label', { text: '任務' }), area,
    h('label', { text: '專案' }), seg, autoHint, sel,
    h('label', { text: '期限（選填）' }), date,
    h('details', { class: 'guide' }, h('summary', { text: '進階' }), h('label', { text: '類型' }), type),
    h('div', { class: 'actions' },
      h('button', { class: 'btn wide', type: 'button', text: '送出', onclick: submit }),
      h('button', { class: 'btn ghost', type: 'button', text: '取消', onclick: () => { state.tf = { ...TF_RESET }; render(); } })));
}

function stateTag(t) {
  const cls = t.state === 'waiting' || t.state === 'resumable' ? 'warn' : t.state === 'review' ? 'review' : t.state === 'failed' ? 'bad' : '';
  return h('span', { class: 'tag tstate ' + cls, text: t.stateLabel }); // P66：狀態用文字顏色表示，不再在前面加 emoji（STATE_ICON 留給專案頁的一行摘要）
}

// tags：給了就取代狀態標籤（提醒分頁用日期標籤，每張都寫「提醒：你要做」沒有資訊量）
function taskCard(t, pmap, cards, tags = null, shortTitle = '') {
  const open = state.expanded.has('task:' + t.key);
  const box = h('div', { class: 'q taskcard st-' + t.state, id: 't-' + t.key });
  const head = h('button', {
    class: 'thead', type: 'button', 'aria-expanded': open ? 'true' : 'false',
    onclick: () => { if (open) state.expanded.delete('task:' + t.key); else state.expanded.add('task:' + t.key); render(); },
  }, h('div', { class: 'ttitle' }, h('span', { class: 'qid', text: tlabel(t.tnum) }), h('span', { class: open ? 'tname' : shortTitle ? 'tname clamp1l' : 'tname clamp2', text: open || !shortTitle ? t.title : shortTitle })));
  if (t.projects.length) {
    head.append(h('div', { class: 'tproj', text: t.projects.map((pid) => pid + (pmap.get(pid) ? ' · ' + pmap.get(pid).name : '')).join('、') + (t.projectInferred ? '（推測）' : '') }));
  }
  head.append(h('div', { class: 'tstatebox' }, ...(tags || [stateTag(t)])));
  const mo = t.mid ? state.ob.find((x) => x.id === t.mid) : null;
  if (mo) head.append(h('div', { class: 'hint', text: '手機寫入｜' + hhmm(mo.createdAt) + ' 存手機，' + (mo.sentAt ? hhmm(mo.sentAt) + ' 送出' : '還沒送出') }));
  if (state.promoteReq[t.key] && t.state === 'waiting' && !promoteStale(state.promoteReq[t.key])) head.append(h('div', { class: 'hint promoted-hint', text: '⬆️ 已送出升格請求 ' + hhmm(state.promoteReq[t.key]) + '，等主 Agent 開專案' }));
  box.append(head);
  if (!open) return box;
  box.append(taskDetail(t, cards));
  return box;
}

// 任務卡點開後的細節（內文、結果、期限、相關題目、回覆／升格／驗收操作）；提醒瘦身卡（remindCard）共用
function taskDetail(t, cards) {
  const d = h('div', { class: 'detail tdetail' });
  if (t.bodyMd) d.append(mdBlock(t.bodyMd, 'md'));
  if (t.result) d.append(h('div', { class: 'pline' }, h('b', { text: '結果' }), h('span', { text: t.result })));
  if (t.deadline) d.append(h('div', { class: 'pline' }, h('b', { text: '期限' }), h('span', { text: t.deadline })));
  const known = new Set(cards.map((c) => c.qid));
  for (const q of t.qids.filter((x) => known.has(x))) {
    d.append(h('button', { class: 'btn ghost wide relq', type: 'button', onclick: () => { state.qtab = qtabFor(q); state.openQ = q; setTab('todo'); scrollToCard(q); } }, h('span', { class: 'qid', text: q }), h('span', { class: 'clamp1', text: (cards.find((c) => c.qid === q) || {}).title })));
  }
  const acts = h('div', { class: 'quick' });
  const ctx = { kind: 'task', id: tlabel(t.tnum), label: t.title, pid: t.projects[0] || '' };
  if (t.state === 'waiting' || t.state === 'resumable') {
    acts.append(h('button', { class: 'btn', type: 'button', text: '回覆這件事', onclick: () => startChat(ctx) }));
    if (t.state === 'waiting' && wantsPromote(t)) {
      const at = state.promoteReq[t.key];
      const po = obPending('promote', t.key); // 升格請求還在手機上（排隊中、送出中、失敗）
      const pk = obPending('keep', t.key);
      const openForm = () => { state.promoteReq = removePromoteReq(ls, t.key); state.pf = { key: t.key, ...promoteDefaults(t) }; render(); };
      if (po) {
        acts.append(h('div', { class: 'promoted-note ob-' + po.state, role: 'status', text: '⬆️ 升格請求 ' + obChip(po) + (po.state === 'failed' ? '：' + po.err : '') }));
        if (po.state !== 'sending') acts.append(obActions(po));
      } else if (at && promoteStale(at)) {
        // 超過 24 小時還在等我：改成可以再送一次（按了重新展開表單）
        acts.append(h('button', { class: 'btn ghost promoted-stale', type: 'button', text: '⬆️ 已送出 ' + mmddhhmm(at) + '，還沒處理？再送一次', onclick: openForm }));
      } else if (at) acts.append(h('div', { class: 'promoted-note', role: 'status', text: '⬆️ 已送出升格請求 ' + hhmm(at) + '，等主 Agent 開專案' }));
      else if (state.pf && state.pf.key === t.key) acts.append(promoteForm(t));
      else acts.append(h('button', { class: 'btn ghost', type: 'button', text: '升格專案', onclick: openForm }));
      if (pk) {
        acts.append(h('div', { class: 'promoted-note ob-' + pk.state, role: 'status', text: '↩️ 維持任務 ' + obChip(pk) + (pk.state === 'failed' ? '：' + pk.err : '') }));
        if (pk.state !== 'sending') acts.append(obActions(pk));
      } else if (!at && !po) acts.append(h('button', { class: 'btn ghost', type: 'button', text: '維持任務', onclick: () => sendKeep(t) }));
    }
  }
  if (t.state === 'review') {
    acts.append(
      h('button', { class: 'btn', type: 'button', text: '接受結果', onclick: () => { state.accepted = addAccepted(ls, t.key); toast('已標記完成（只存在這支手機）'); render(); } }),
      h('button', { class: 'btn ghost', type: 'button', text: '需要修改', onclick: () => startChat(ctx, '需要修改：') }),
      h('button', { class: 'btn ghost', type: 'button', text: '後續任務', onclick: () => openTaskForm({ content: '接續 ' + tlabel(t.tnum) + '：', pid: t.projects[0] || '' }) }));
  }
  if (acts.children.length) d.append(acts);
  return d;
}

// 手機上按了完成、還沒失敗的提醒：畫面先當成已打勾（不用等電腦或重抓），失敗的會回來並顯示原因
function withDoneOverlay(tasks) {
  const keys = new Set(state.ob.filter((x) => x.kind === 'done' && x.state !== 'failed' && x.payload).map((x) => x.payload.key));
  return keys.size ? tasks.map((t) => (keys.has(t.key) && !t.checked ? { ...t, checked: true } : t)) : tasks;
}

// 升格成專案（Q210 A）：先展開小表單（名稱、理由都預填、可改），按「送出升格請求」才寫一行固定格式到 Live.md 對話
function promoteForm(t) {
  const pf = state.pf;
  const name = h('input', { type: 'text', value: pf.name, maxlength: '60', autocomplete: 'off', 'aria-label': '專案名稱' });
  name.addEventListener('input', () => { pf.name = name.value; });
  const reason = h('textarea', { rows: 2, placeholder: '理由（選填）', 'aria-label': '理由' });
  reason.value = pf.reason;
  reason.addEventListener('input', () => { pf.reason = reason.value; });
  return h('div', { class: 'promoteform' },
    h('label', { text: '專案名稱' }), name,
    h('label', { text: '理由' }), reason,
    h('div', { class: 'hint', text: '原任務會保留；主 Agent 開好專案後，會在原任務結果寫「已升格 → PXX」。' + WORK_HINT }),
    h('div', { class: 'quick' },
      h('button', { class: 'btn', type: 'button', text: '送出升格請求', onclick: () => sendPromote(t) }),
      h('button', { class: 'btn ghost', type: 'button', text: '取消', onclick: () => { state.pf = null; render(); } })));
}

function sendPromote(t) {
  const pf = state.pf;
  if (!pf || pf.key !== t.key) return;
  if (!pf.name.trim()) { toast('請先填專案名稱', true); return; }
  // 不再寫進對話區：改成 Task.md 該任務底下的一個子行「升格請求：名稱｜理由（時間 手機）」
  enqueue('promote', { title: t.title, key: t.key, tnum: t.tnum, name: pf.name, reason: pf.reason });
  state.pf = null;
  blurActive();
  toast('✅ 已存手機：升格請求 ' + hhmm(Date.now()));
  state.pending = false;
  render();
}

// 維持任務：Task.md 該任務底下加一個子行「維持任務（時間 手機）」，不進對話區
function sendKeep(t) {
  enqueue('keep', { title: t.title, key: t.key, tnum: t.tnum });
  blurActive();
  toast('✅ 已存手機：維持任務 ' + hhmm(Date.now()));
  state.pending = false;
  render();
}

const COLLAPSED_TASK_GROUPS = ['recent', 'overdue', 'older']; // 預設收合的組（過期提醒在「提醒」分頁，最近完成、更早完成在「交辦 Agent」分頁）

// 任務頁：頂端兩個分頁（交辦 Agent／提醒），一次只顯示一個分頁的內容（P70 M3b：拿掉「我要動手」）。
// 使用者沒選過就走預設（提醒分頁有定期提醒或近期提醒就停在「提醒」，沒有停在「交辦 Agent」）；選過就記在 state.ttab（這次開著 App 期間）。
function viewTasks(p) {
  const { tasks } = taskInfo();
  const cards = currentCards(p); // 任務卡的「相關題目」按鈕連到問題頁
  const pmap = new Map(allProjects(state.data.project || '').filter((x) => x.pid && !x.closed).map((x) => [x.pid, x]));
  const pendTasks = pendingOf('task'); // 剛寫的（排隊中、送出中、失敗，或剛送出）：馬上出現，不用等重抓
  const groups = groupTasks(tasks, new Date()).filter((g) => g.items.length);
  const nAgent = groups.filter((g) => ACTIVE_GROUPS.includes(g.key)).reduce((n, g) => n + g.items.length, 0) + pendTasks.length;
  const wrap = h('div'); // 11-28：提醒分頁拿掉（提醒搬到 Google Tasks），任務頁只剩交辦 Agent
  const renderGroup = (g, collapsible) => {
    const label = g.label + ' ' + g.items.length;
    if (collapsible) {
      const k = 'tg:' + g.key;
      const det = h('details', { class: 'card tgroup' }, h('summary', { text: label + (g.key === 'overdue' ? '（日期已過，預設收起）' : '（預設收起）') }));
      if (state.expanded.has(k)) det.open = true;
      det.addEventListener('toggle', () => { if (det.open) state.expanded.add(k); else state.expanded.delete(k); });
      for (const t of g.items) det.append(taskCard(t, pmap, cards));
      wrap.append(det);
    } else {
      wrap.append(h('div', { class: 'group-title', id: 'tg-' + g.key, text: label }));
      for (const t of g.items) wrap.append(taskCard(t, pmap, cards));
    }
  };
  wrap.append(taskFormCard());
  if (pendTasks.length) {
    wrap.append(h('div', { class: 'group-title', id: 'tg-pending', text: '剛寫的 ' + pendTasks.length }));
    for (const it of pendTasks) wrap.append(pendingCard(it));
  }
  if (!tasks.length && !pendTasks.length) wrap.append(h('div', { class: 'empty', text: COPY.tasksEmpty }));
  for (const g of groups.filter((x) => taskTabOfGroup(x.key) === 'agent')) renderGroup(g, COLLAPSED_TASK_GROUPS.includes(g.key));
  return wrap;
}

// ---------- 紀錄頁：日記（三題）＋筆記 ----------
const JSTATE = {
  none: '今天還沒寫',
  template: '今天還沒寫（Agent 已準備好模板）',
  partial: '已提交，但三題還沒填完',
  filled: '已提交，等 Agent 收錄',
  collected: '已收錄 ✅',
  done: 'Agent 已處理',
  pending: 'Agent 標了「待確認」，原文留在 Task.md',
};

// 紀錄中心（v5 M3）：日記、筆記照舊；健身、電影、動漫在 lib/records_ui.js
const rui = createRecordsUI({
  h, state, toast, render, enqueueRecord, isOffline, hhmm, savedWord: () => savedWord(), blurActive, setTab: (t) => setTab(t),
  getDraft, setDraft, hasDraft, setEdit, clearDraft,
  getOb: () => state.ob,
  getRecords: () => (state.data && state.data.records) || null,
  now: () => new Date(),
});

// 紀錄頁：頂端五個分頁（日記、筆記、健身、電影、動漫），一次只顯示一個。
// state.rtab 就是目前分頁（舊的 'home' 或不認得的值回到日記）；其他頁的深連結直接設 state.rtab 再 setTab('record') 就會落在對的分頁。
// 11-28 使用者看了總覽後改口：「總覽拿掉…原本的頁面的排版問題，不要可以往下太多，盡量一個頁面可以顯示所有訊息」→ 不加總覽，五個分頁各自壓緊（.recpage 樣式）
function viewRecord() {
  const cur = resolveRecTab(state.rtab);
  state.rtab = cur;
  const wrap = h('div', { class: 'recpage rp-' + cur });
  wrap.append(tabBar(h, {
    items: REC_TABS, current: cur, label: '紀錄類型',
    onPick: (k) => {
      blurActive(); // iOS 點按鈕不會讓輸入框失焦，不先 blur 的話 render 會被當成輸入中而延後
      if (k === state.rtab) rui.backToList(k); // 再點一次目前的分頁＝從詳情或表單回到清單
      state.rtab = k; render(); window.scrollTo(0, 0);
    },
  }));
  if (cur === 'fitness' || cur === 'movie' || cur === 'anime') wrap.append(rui.viewModule(cur));
  else wrap.append(cur === 'note' ? notePane() : journalPane());
  return wrap;
}

// 狀態列：草稿 → 已提交（三題 x/3）→ 等 Agent 收錄 → 已收進知識庫
function journalSteps(r, dirty) {
  let at = 0;
  if (dirty) at = 0;
  else if (r.state === 'collected' || r.state === 'done') at = 3;
  else if (r.state === 'filled') at = 2;
  else if (r.state === 'partial') at = 1;
  // P74 介面改進 A（11-07）：改成步驟條，走過的打勾、目前這格亮、後面灰，下面一句話講現在在哪一步
  const names = ['草稿', '已提交', '等收錄', '已收進'];
  const nf = Number(r.filled) || 0;
  const now = [dirty ? '還沒送出，改完記得按送出' : nf < 3 ? '草稿，還差 ' + (3 - nf) + ' 題' : '草稿', '已提交，三題填了 ' + nf + ' 題', '已提交，等 Agent 收進知識庫', '已收進知識庫'][at];
  return h('div', { class: 'jstepwrap' },
    h('ol', { class: 'jsteps', 'aria-label': '日記進度' }, ...names.map((n, i) => h('li', { class: 'jstep' + (i === at ? ' on' : i < at ? ' past' : ''), 'aria-current': i === at ? 'step' : null },
      h('span', { class: 'jdot', 'aria-hidden': 'true', text: i < at ? '✓' : String(i + 1) }), h('span', { class: 'jname', text: n })))),
    h('div', { class: 'jnow', text: '現在：' + now }));
}

// 還沒送成功的日記修改（同一天）疊在檔案答案上：回傳 {answers, items: Map 題序 → outbox 項目}
function journalOverlay(fileAnswers, dk) {
  const answers = fileAnswers.slice();
  const items = new Map();
  for (const it of state.ob.filter((x) => x.kind === 'journal' && x.state !== 'sent' && x.payload && x.payload.dk === dk).sort((a, b) => a.createdAt - b.createdAt)) {
    for (let i = 0; i < 3; i++) {
      if (String((it.payload.answers || [])[i] || '').trim() && pointStatus((it.payload.base || [])[i], (it.payload.answers || [])[i]) === 'dirty') { answers[i] = it.payload.answers[i]; items.set(i, it); }
    }
  }
  return { answers, items };
}

function journalPane() {
  const now = new Date();
  const taskText = state.data.task || '';
  const days = journalDays(taskText, now);
  if (!days.find((d) => d.key === state.jday)) state.jday = 'today';
  const day = days.find((d) => d.key === state.jday);
  const r = readJournal(taskText, day.month, day.day);
  const dk = String(day.month).padStart(2, '0') + String(day.day).padStart(2, '0');
  const ov = journalOverlay(r.answers, dk); // 還在排隊的修改疊在檔案內容上，送出後馬上看得到
  const eff = ov.answers;
  const wrap = h('div');
  if (days.length > 1) {
    const chips = h('div', { class: 'chips tabbar', role: 'group', 'aria-label': '日期' });
    for (const d of days) chips.append(h('button', { class: 'chip' + (d.key === state.jday ? ' active' : ''), type: 'button', text: d.short || d.label, 'aria-pressed': d.key === state.jday ? 'true' : 'false', onclick: () => { state.jday = d.key; render(); } }));
    wrap.append(h('div', { class: 'chipwrap' }, chips));
    if (day.note) wrap.append(h('div', { class: 'hint', text: day.label })); // 分頁只放短標籤，狀態（還沒被收錄／還沒填完）寫在分頁下面一行
  }
  const dow = new Date(now.getFullYear(), day.month - 1, day.day).getDay();
  const dirtyAny = [0, 1, 2].some((i) => getDraft('jv:' + dk + ':' + (i + 1)).trim() && pointStatus(eff[i], getDraft('jv:' + dk + ':' + (i + 1))) === 'dirty');
  const head = h('section', { class: 'card jhead' },
    h('h2', { text: (day.key === 'today' ? '今天 ' : '昨天 ') + mdLabel(new Date(now.getFullYear(), day.month - 1, day.day)) + '（週' + WEEKDAYS[dow] + '）' }),
    h('div', { class: 'jstatus ' + r.state, text: (r.found ? JSTATE[r.state] : '還沒寫') }),
    journalSteps(r, dirtyAny));
  if (r.state === 'collected' && r.result) head.append(h('div', { class: 'hint', text: r.result }));
  wrap.append(head);

  if (r.checked) {
    // 已收錄：三題唯讀
    const card = h('section', { class: 'card' });
    JOURNAL_QUESTIONS.forEach((q, i) => {
      card.append(h('label', { text: (i + 1) + '. ' + q }), h('div', { class: 'cur-answer' + (r.answers[i] ? '' : ' empty-ans'), text: r.answers[i] || '（沒填）' }));
    });
    card.append(h('div', { class: 'hint', text: '已收進知識庫，不能再從這裡改；要補充請到「' + AGENT_NAME + '」頁說。' }));
    wrap.append(card);
  } else {
    const tas = [];
    const stat = [];
    const card = h('section', { class: 'card' });
    JOURNAL_QUESTIONS.forEach((q, i) => {
      const key = 'jv:' + dk + ':' + (i + 1);
      const area = draftArea(key, q, 2, { initial: eff[i], base: eff[i], work: i === 0, noClear: true, grow: true });
      const st = h('div', { class: 'pstat' });
      const paint = () => {
        const s = pointStatus(eff[i], area.ta.value);
        const at = state.jsent[dk + ':' + (i + 1)];
        const qi = ov.items.get(i); // 這一題還在手機上的那筆寫入
        st.className = 'pstat s-' + s;
        st.textContent = s === 'dirty' ? '✏️ 有修改未送出'
          : s === 'sent' ? (qi ? (qi.state === 'failed' ? '❌ 沒送出：' + qi.err : qi.state === 'sending' ? '⏳ 送出中…' : '⏳ ' + savedWord() + (at ? ' ' + hhmm(at) : '') + '｜排隊中') : '✅ 已送出' + (at ? ' ' + hhmm(at) : ''))
            : ''; // P74 介面改進第 10 項：沒填就不寫「未填」，空框本身就看得出來
      };
      area.ta.addEventListener('input', paint);
      paint();
      tas.push(area);
      stat.push(st);
      card.append(h('label', { text: (i + 1) + '. ' + q }), area, st);
    });
    // 11-28 說明字收進 ⓘ：點了才展開（不用捲就看得到「儲存」）
    const jinfo = h('div', { class: 'hint jinfo', text: '只送出有改的題目，會取代那一題原本的內容；沒改的題不動；留白的題不會刪掉原本寫過的答案。' });
    jinfo.hidden = true;
    const infoBtn = h('button', { class: 'btn ghost jinfobtn', type: 'button', text: 'ⓘ', 'aria-label': '儲存說明', 'aria-expanded': 'false',
      onclick: () => { jinfo.hidden = !jinfo.hidden; infoBtn.setAttribute('aria-expanded', jinfo.hidden ? 'false' : 'true'); } });
    card.append(h('div', { class: 'actions jsave' }, h('button', {
      class: 'btn wide', type: 'button', text: '儲存',
      onclick: () => {
        const answers = tas.map((a) => a.ta.value);
        const same = answers.every((a, i) => !a.trim() || pointStatus(eff[i], a) !== 'dirty');
        if (same) { toast('沒有修改，不會寫入'); return; }
        sendJournal(day, dk, answers, eff);
      },
    }), infoBtn), jinfo);
    wrap.append(card);
  }
  if (r.free.length) {
    const fc = h('section', { class: 'card' }, h('h2', { text: '先前的自由書寫（唯讀）' }));
    for (const f of r.free) fc.append(h('div', { class: 'cur-answer' }, h('div', { class: 'hint', text: '手機 ' + f.when }), h('div', { class: 'prewrap', text: f.text })));
    wrap.append(fc);
  }
  return wrap;
}

function sendJournal(day, dk, answers, base) {
  const dirty = [0, 1, 2].filter((i) => String(answers[i] || '').trim() && pointStatus(base[i], answers[i]) === 'dirty'); // 空白不送（不會清掉已寫的答案）
  if (!dirty.length) { toast('沒有修改，不會寫入'); return; }
  const now = Date.now();
  // base＝畫面上目前的內容（含還在排隊的修改）：重送、連續修改都靠它比對，不會誤判成電腦那邊也改過
  enqueue('journal', { day: { month: day.month, day: day.day }, dk, answers: answers.map(String), base: base.map(String) });
  for (const i of dirty) { state.jsent[dk + ':' + (i + 1)] = now; clearDraft('jv:' + dk + ':' + (i + 1)); }
  toast('✅ 日記已存手機 ' + hhmm(now) + '，' + (isOffline() ? '連上網路會自動送' : '送出中'));
  blurActive();
  state.pending = false;
  render();
  window.scrollTo(0, 0);
}

// 11-28 紀錄頁壓緊：表單平常收成一顆「＋ 新增筆記」（有草稿就直接打開，不會藏起來）；清單一列一筆，點一下展開全文、來源、網址
const noteOpenSet = new Set(); // 展開中的筆記（用內容當 key，重畫後維持展開）
function notePane() {
  const wrap = h('div');
  const hasNoteDraft = ['note', 'note:source', 'note:url'].some((k) => String(getDraft(k) || '').trim());
  if (state.noteForm || hasNoteDraft) {
    const content = draftArea('note', '想記下來的內容（會請 Agent 收進知識庫）', 3, { work: true, grow: true });
    const source = h('input', { type: 'text', placeholder: '例如：LINE 社群', autocomplete: 'off', 'aria-label': '來源（選填）' });
    source.value = getDraft('note:source');
    source.addEventListener('input', () => setDraft('note:source', source.value));
    const url = h('input', { type: 'text', placeholder: '網址（只存成文字，不會變成連結）', autocomplete: 'off', autocapitalize: 'off', 'aria-label': '網址（選填）' });
    url.value = getDraft('note:url');
    url.addEventListener('input', () => setDraft('note:url', url.value));
    const fold = hasNoteDraft ? null : h('button', { class: 'btn ghost small', type: 'button', text: '收起', onclick: () => { blurActive(); state.noteForm = false; render(); } });
    wrap.append(h('section', { class: 'card nform' }, h('div', { class: 'nformhead' }, h('h2', { text: '📝 新增筆記' }), fold),
      h('label', { text: '內容' }), content,
      h('div', { class: 'nmetaf' },
        h('div', {}, h('label', { text: '來源（選填）' }), source),
        h('div', {}, h('label', { text: '網址（選填）' }), url)),
      h('div', { class: 'actions' }, h('button', {
        class: 'btn wide', type: 'button', text: '送出筆記',
        onclick: () => {
          const v = content.ta.value.trim();
          if (!v) { toast('請先寫點內容', true); return; }
          enqueue('note', { content: v, source: source.value, url: url.value });
          blurActive();
          clearDraft('note'); clearDraft('note:source'); clearDraft('note:url');
          state.noteForm = false;
          toast('✅ 已存手機 ' + hhmm(Date.now()) + '｜' + (isOffline() ? '沒網路，連上會自動送' : '送出中，等 Agent 收進知識庫'));
          state.pending = false;
          render();
        },
      }))));
  } else {
    wrap.append(h('button', { class: 'btn wide nnew', type: 'button', id: 'note-new', text: '＋ 新增筆記', onclick: () => {
      blurActive(); state.noteForm = true; render();
      const ta = document.querySelector('.nform textarea'); if (ta) ta.focus();
    } }));
  }
  const { notes } = taskInfo();
  const lc = h('div');
  const pendNotes = pendingOf('note');
  lc.append(h('div', { class: 'group-title', text: '筆記清單 ' + (notes.length + pendNotes.length) }));
  for (const it of pendNotes) lc.append(pendingCard(it));
  if (!notes.length && !pendNotes.length) lc.append(h('div', { class: 'empty', text: COPY.notesEmpty }));
  for (const n of notes) {
    const key = n.content;
    const open = noteOpenSet.has(key);
    const icon = n.state === 'done' ? '✅' : n.state === 'confirm' ? '🙋' : '⏳';
    const short = n.state === 'done' ? '已收錄' : n.state === 'confirm' ? '要你確認' : '等收錄';
    const first = String(n.content || '').split('\n')[0];
    const box = h('div', { class: 'ntrow st-note-' + n.state + (open ? ' open' : '') });
    const more = h('div', { class: 'ntmore' },
      h('div', { class: 'hint' + (n.state === 'confirm' ? ' warnline' : ''), text: icon + ' ' + n.stateLabel }),
      h('div', { class: 'prewrap notebody', text: n.content }),
      n.source ? h('div', { class: 'hint', text: '來源：' + n.source }) : null,
      n.url ? h('div', { class: 'hint', text: '網址：' + n.url }) : null);
    more.hidden = !open;
    const btn = h('button', { class: 'ntmain', type: 'button', 'aria-expanded': open ? 'true' : 'false', 'aria-label': short + '：' + first,
      onclick: () => {
        const now = !box.classList.contains('open');
        box.classList.toggle('open', now); more.hidden = !now; btn.setAttribute('aria-expanded', now ? 'true' : 'false');
        if (now) noteOpenSet.add(key); else noteOpenSet.delete(key);
      } },
      h('span', { class: 'nticon', 'aria-hidden': 'true', text: icon }),
      h('span', { class: 'nttext', text: first }),
      h('span', { class: 'ntmeta' + (n.state === 'confirm' ? ' warn' : ''), text: short + (n.source ? '・' + n.source : '') }));
    box.append(btn, more);
    lc.append(box);
  }
  wrap.append(lc);
  return wrap;
}

// ---------- 3. 對話頁（中央按鈕）：全頁對話，你的話與 Agent 的 ↳ 回覆配成一串，照時間排 ----------
const LP_HINT_KEY = 'agent.lphint';
let chatAllThreads = []; // 引用氣泡用編號查原文（見 lib/quote.js）
// P74 介面改進 B：聊天頁分批畫
const CHAT_PAGE = 30;
const chatShowAll = () => { try { return localStorage.getItem('agent.chatall') === '1'; } catch (e) { return false; } };
let chatMoreObs = null;
// 只有使用者自己往上捲時才自動載入（剛打開頁面、程式捲到底都不算）：記最近一次往上捲的時間
let chatLastY = 0, chatUpAt = 0;
addEventListener('scroll', () => { if (state.tab === 'chat' && scrollY < chatLastY - 2) chatUpAt = Date.now(); chatLastY = scrollY; }, { passive: true });
function chatLoadMore() {
  const before = document.documentElement.scrollHeight, y = scrollY;
  state.chatShow = (state.chatShow || CHAT_PAGE) + CHAT_PAGE;
  render();
  window.scrollTo(0, y + (document.documentElement.scrollHeight - before)); // 停在原本在看的那則，不跳到最上面
}
function chatMoreButton(hiddenN) {
  const btn = h('button', { class: 'btn ghost small chatmore', type: 'button', text: '再往前看 ' + Math.min(CHAT_PAGE, hiddenN) + ' 串（還有 ' + hiddenN + ' 串）', onclick: chatLoadMore });
  // 往上捲到按鈕出現在畫面裡就自動載入（只在使用者自己往上捲時；剛打開頁面、程式捲到底都不會觸發）
  if (chatMoreObs) chatMoreObs.disconnect();
  if ('IntersectionObserver' in self) {
    chatMoreObs = new IntersectionObserver((ents) => {
      if (ents.some((e) => e.isIntersecting) && state.tab === 'chat' && Date.now() - chatUpAt < 1500) { chatMoreObs.disconnect(); chatLoadMore(); }
    });
    requestAnimationFrame(() => { if (btn.isConnected) chatMoreObs.observe(btn); });
  }
  return h('div', { class: 'histload' }, btn);
}

function viewChat(p, preservedArea = null) {
  const wrap = h('div', { class: 'chatpage' });
  const cb = cloudBanner(); if (cb) wrap.append(cb);
  const list = h('div', { class: 'chatlist' });
  const now = new Date();
  const all = chatThreads(now);
  chatAllThreads = all;
  unseenReplies(now); // 第一次用先建基準（現有回覆當看過），再畫泡泡
  const pending = pendingOf('chat').reverse();
  if (pending.length) chatAllThreads = all.concat(pending.filter((it) => it.state !== 'failed').map(pendingThread));
  // 只顯示最近 3 天的串（以每串第一行的 MM-DD 判斷，沒日期的算舊的），其餘收進「更早的對話（N）」
  const { recent: threads, older } = splitRecentThreads(all, new Date());
  // P62 M3b：泡泡下方的狀態小字、處理中指示、遠端狀態列都靠這三個（狀態檔、遠端開關、outbox 對應）
  const cs = readChatStatus(state.data.chatStatusText);
  const remoteOn = remoteOnFrom(cs, remoteActive(p, now));
  const pairs = pairThreads(state.ob.filter((x) => x.kind === 'chat' || x.kind === 'chat_image'), all);
  const failed = hubView() ? hubFailures(hubView(), state.data.chatStatusText) : null; // P74 S6：電腦標 failed 的留言
  const cctx = { pairs, cs, remoteOn, threads: all, now: now.getTime(), failed, current: currentPresence(p), snapshot: cloud.snapshot, online: navigator.onLine !== false };
  const tdates = threadDates(all, now); // 日期分隔線：每串的日期（沒寫日期的沿用前一串）
  if (!threads.length && !older.length) list.append(h('div', { class: 'empty', text: COPY.chatEmpty }));
  // P74：view 放不下的較早對話（view.history 不是 null）：最上面一顆按鈕，按了才讀 signal/hub/history.json
  const hv = hubView();
  if (hv && hv.history && !state.hubHist.loaded) {
    list.append(h('div', { class: 'histload' },
      h('button', { class: 'btn ghost small', type: 'button', disabled: state.hubHist.loading, text: state.hubHist.loading ? '載入中…' : '載入更早的對話（' + hv.history.count + ' 則）', onclick: () => loadHubHistory(false) }), // 不能直接傳函式：點擊事件會被當成 silent
      state.hubHist.err ? h('div', { class: 'hint bad', text: state.hubHist.err }) : null));
  }
  if (older.length) {
    const det = h('details', { class: 'card tgroup olderchat' }, h('summary', { text: '更早的對話（' + older.length + '）' }));
    if (state.expanded.has('chat:older')) det.open = true;
    // P74 介面改進 B：收起時不畫裡面的泡泡（打開才畫），聊天頁少一大截元件
    det.addEventListener('toggle', () => { const was = state.expanded.has('chat:older'); if (det.open) state.expanded.add('chat:older'); else state.expanded.delete('chat:older'); if (det.open !== was) render(); });
    if (det.open) {
      const olabels = separatorPlan(older.map((t) => tdates.get(t)), now);
      older.forEach((t, i) => { if (olabels[i]) det.append(h('div', { class: 'datesep', text: olabels[i] })); for (const node of chatBubbles(t, false, null)) det.append(node); });
    }
    list.append(det);
  }
  // 只在最新一串（有 Agent 回覆的）最後一則回覆後面加一列小按鈕（Q213＝A）；不會自動建立任何東西
  const recent = new Set(threads.filter((t) => t.replies.length).slice(-1));
  const area = preservedArea || chatArea(p, remoteOn);
  const rows = [];
  // P74 介面改進 B（11-07）：最近的串先畫最後 CHAT_PAGE 串，往上捲到頂或按按鈕再多畫 CHAT_PAGE 串；
  // 回退：手機 localStorage agent.chatall=1 就整串照舊全畫（不用重新部署）
  const shownN = chatShowAll() ? threads.length : Math.min(threads.length, state.chatShow || CHAT_PAGE);
  const hiddenN = threads.length - shownN;
  if (hiddenN > 0) list.append(chatMoreButton(hiddenN));
  // 驗收回覆、手打的回答不會變成對話串，照時間插回去，不然送出後就看不到自己打的字（11-07 m-nsw4e238）
  const echoSince = state.hubRangeStart != null ? state.hubRangeStart : now.getTime() - 86400000; // 比對話視窗舊的不補，不然會堆在最上面
  const echoes = replyEchoes(state.ob, { now: now.getTime(), shownIds: new Set([...pairs.values()].map((x) => x.id)) }).filter((e) => e.at >= echoSince);
  const extras = echoes.map((echo) => ({ id: echo.id, at: echo.at, echo }));
  for (const item of pending) if (item.state === 'sent') extras.push({ id: item.id, at: item.createdAt, item });
  const timeline = chatTimeline(threads, extras, (t) => threadAtMs(t, tdates.get(t)));
  const slabels = separatorPlan(timeline.map(({ thread, extra }) => thread ? tdates.get(thread) : new Date(extra.at)), now);
  const start = hiddenN > 0 ? timeline.findIndex((row) => row.thread === threads[hiddenN]) : 0;
  for (let ti = start; ti < timeline.length; ti++) {
    const { thread: t, extra } = timeline[ti];
    if (slabels[ti]) list.append(h('div', { class: 'datesep', text: slabels[ti] }));
    if (extra) {
      list.append(extra.echo ? echoBubble(extra.echo) : pendingBubble(extra.item));
      continue;
    }
    for (const node of chatBubbles(t, recent.has(t), area, cctx)) list.append(node);
    const it = pairs.get(t);
    const phase = fastReplyForThread(fp.replies, t) ? 'replied' : it ? msgPhase(it, cs, all, remoteOn, cctx.now).phase : t.replies.length || cs?.msgs?.[t.id]?.state === 'replied' ? 'replied' : '';
    const label = failed?.has(t.id) ? '' : messageStatus(it, { ...cctx, thread: t, phase });
    rows.push({ thread: t, phase: label === MESSAGE_TEXT.processing ? 'processing' : label.startsWith('⚠️') ? 'stalled' : phase === 'replied' ? 'replied' : 'waiting', label });
  }
  const ty = typingState(rows); // A2：只畫一顆處理中指示（最新一則你的留言還沒回覆時）
  if (ty) {
    const stalled = ty.phase === 'stalled';
    list.append(h('div', { class: 'bubble agent typing' + (stalled ? ' stalled' : ''), 'aria-live': 'polite' },
      stalled ? null : h('span', { class: 'tdots', 'aria-hidden': 'true' }, h('span'), h('span'), h('span')),
      h('span', { text: ty.label })));
  }
  for (const it of pending) if (it.state !== 'sent') list.append(pendingBubble(it));
  if (loadingHintOn()) list.append(h('div', { class: 'reply-loading hint', role: 'status', text: '有新回覆，載入中…' }));
  if (kanbanOn()) {
    const asks = kanbanChatAsks(); if (asks) list.append(asks);
  }
  const hints = unseenHintRows(threads[threads.length - 1] || null); if (hints) list.append(hints);
  const runRow = chatRunRow();
  if (runRow) wrap.append(...runRow);
  wrap.append(list);
  if (!preservedArea) wrap.append(area.bar);
  state.chatReplyCount = countReplies(all) + threads.filter((t) => fastReplyForThread(fp.replies, t)).length; // A7（快路徑回覆也算一則）：render() 用來偵測有沒有新回覆
  return wrap;
}

// 一串對話變成泡泡。升格請求、維持任務這類系統訊息摺成一行小字，不打斷聊天
// ctx（A1）：{pairs, cs, remoteOn, threads, now}；舊對話傳 null＝不加狀態小字
function chatBubbles(t, withActions, area, ctx = null) {
  const out = [];
  if (!t.orphan) {
    const sys = systemLine(t.text);
    if (sys) out.push(h('div', { class: 'sysline', text: [t.time, sys].filter(Boolean).join('｜') }));
    else {
      const b = h('div', Object.assign({ class: 'bubble you' }, t.id ? { 'data-mid': t.id } : {}));
      if (fiveOn()) b.setAttribute('data-bubble-key', 'u:' + (t.id || replyKey(t, -1)));
      b.append(...msgBody(t.text, chatAllThreads));
      const imageItem = state.ob?.find((it) => it.kind === 'chat_image' && it.id === t.id);
      if (imageItem) b.prepend(uploadBubble(imageItem));
      if (t.extra.length) b.append(mdBlock(t.extra.join('\n'), 'md'));
      msgPress(b, t, -1);
      out.push(b);
      // LINE 式：狀態與時間併成氣泡外側下方一行（靠右）
      const bs = ctx ? bubbleStatus(ctx.pairs.get(t), ctx.cs, ctx.threads, ctx.remoteOn, ctx.now, { ...ctx, thread: t }) : null;
      const mt = youMetaText({ time: t.time, note: t.note, status: ctx?.failed?.has(t.id) ? '' : bs ? bs.label : ctx && !ctx.pairs.get(t) && !t.replies.length ? messageStatus(null, { ...ctx, thread: t, phase: ctx.cs?.msgs?.[t.id]?.state === 'replied' ? 'replied' : '' }) : '' }); // 11-19：這支手機沒有送件紀錄、但電腦標已回（回覆是獨立泡泡）的留言，不再一直顯示「等電腦」
      if (mt) out.push(h('div', { class: 'bstatus bmeta you ' + (bs ? bs.cls : 'muted'), text: mt }));
      // P74：電腦那邊處理這則失敗了：寫出原因，給一顆「重送」（用同樣的內容另送一則，不改原本那則）
      if (ctx && ctx.failed && t.id && ctx.failed.has(t.id)) {
        const work = isWorkThread(t); // 工作類不顯示原因、不給重送
        const done = state.hubResent.has(t.id);
        const why = work ? '' : ctx.failed.get(t.id);
        out.push(h('div', { class: 'bstatus bad failrow' }, h('span', { text: '⚠️ 電腦處理這則失敗了' + (why ? '：' + [...why].slice(0, 60).join('') : '') }),
          work ? null : h('button', { class: 'btn ghost small', type: 'button', disabled: done, text: done ? '已重送' : '重送', onclick: () => { if (state.hubResent.has(t.id)) return; markResent(t.id); if (sosCommand(t.text)?.kind === 'sos') { sendSosCommand('救命'); return; } enqueue('chat', hubPayload({ content: [t.text, ...(t.extra || [])].join(String.fromCharCode(10)), ...resendNeeds(t.id) })); toast('已重新送出'); render(); } })));
      }
    }
  }
  const qs = !ctx && !t.replies.length ? quickStatusText(t.cloudQuickStatus) : '';
  if (qs) out.push(h('div', { class: 'bstatus', role: 'status', 'aria-live': 'polite', text: qs }));
  // P69 快路徑回覆：Live.md 還沒有這則留言的嘿嘿回覆時先顯示（⚡）；Live.md 一有回覆就只顯示 Live.md 的（同一個 m-編號不會有兩份）
  const fr = fastReplyForThread(fp.replies, t);
  if (fr) {
    const fb = h('div', { class: 'bubble agent fastreply' });
    if (fiveOn()) fb.setAttribute('data-bubble-key', 'f:' + (t.id || replyKey(t, -1)));
    fb.append(h('div', { class: 'bbody' }, ...msgBody(agentPunctuation(fr.text, fiveOn()), chatAllThreads)));
    out.push(fb);
    out.push(h('div', { class: 'bmeta agent', text: agentMetaText({ time: clockOf(fr.at), fast: true }) }));
  }
  const rlabels = replyLabels(t, new Date()); // 跨過午夜的回覆時間前面補 MM-DD
  t.replies.forEach((r, ri) => {
    const latest = withActions && ri === t.replies.length - 1; // 最新一串的最後一則：長回覆預設展開
    const a = h('div', { class: 'bubble agent', ...(r.source === 'cloud' ? { 'aria-live': 'polite' } : {}) });
    if (fiveOn()) a.setAttribute('data-bubble-key', replyIdentity(t, r, ri));
    a.setAttribute('data-rid', replyIdentity(t, r, ri)); // 記「看過了沒」用
    { const sid = replyStable(t, r); if (sid) a.setAttribute('data-sid', sid); }
    // A4：長回覆收合。最新的預設展開（'!key'＝使用者手動收合），較舊的預設收合（'key'＝使用者展開）
    const long = isLongReply(r);
    const key = replyKey(t, ri);
    // m-ola0f1nt：還沒看過、或是要你回答的長回覆，第一次畫就展開（記進 expanded，看過之後重畫也不會突然收起來）
    if (long && !latest && ctx && !state.expanded.has('c:' + key) && (asksUser(r) || !replyIsSeen(t, r, ri))) { state.expanded.add(key); state.expanded.add('c:' + key); }
    const open = !long || (latest ? !state.expanded.has('!' + key) : state.expanded.has(key));
    const display = agentPunctuation([r.text, ...r.children].join('\n'), fiveOn()).replace(/(?:^|\n)〔SOS:[^\n〕]+〕(?=\r?$)/gm, '').split('\n');
    const headLines = r.text.replace(/(?:^|\n)〔SOS:[^\n〕]+〕(?=\r?$)/gm, '').split('\n').length;
    const body = h('div', { class: 'bbody' }, ...msgBody(display.slice(0, headLines).join('\n'), chatAllThreads), r.children.length ? mdBlock(display.slice(headLines).join('\n'), 'md') : null);
    if (r.img && r.img.length) a.append(chatImages(r.img)); // 11-30：電腦傳的圖放在文字上面（長回覆收合時也看得到）
    a.append(body);
    if (long) {
      if (!open) a.classList.add('clipped');
      const flip = latest ? '!' + key : key;
      a.append(h('button', {
        class: 'btn ghost small more', type: 'button', 'aria-expanded': open ? 'true' : 'false', text: open ? '收合' : '展開全文（' + shownLines(r) + ' 行）',
        onclick: () => { if (state.expanded.has(flip)) state.expanded.delete(flip); else state.expanded.add(flip); render(); },
      }));
    }
    msgPress(a, t, ri);
    out.push(a);
    const am = agentMetaText({ time: rlabels[ri], by: r.by, source: r.source });
    if (am) out.push(h('div', { class: 'bmeta agent' + (r.source === 'worker' || r.source === 'cloud' ? ' sourced' : ''), text: am }));
  });
  return out;
}

// 11-30 m-9qpomsdg 電腦傳的圖：只畫對話快照 att 裡的圖（雲端加密那份才有；data: 網址，不載入外部網址）。點一下全螢幕看，再點一下關
function chatImages(ids) {
  const att = (hubView() || {}).att || null;
  const box = h('div', { class: 'cimgs' });
  for (const id of ids) {
    const im = imageFor(att, id);
    if (!im.src) { box.append(h('div', { class: 'cimgmiss', text: '🖼️ 圖片已過期，或目前讀的是備援資料（圖只走雲端大門）' })); continue; }
    box.append(h('img', {
      class: 'chatimg', src: im.src, alt: '電腦傳來的圖片', decoding: 'async', draggable: 'false', width: im.w ? String(im.w) : null, height: im.h ? String(im.h) : null,
      onclick: (e) => { e.stopPropagation(); openImage(im.src); },
    }));
  }
  return box;
}
function openImage(src, label = '電腦傳來的圖片') {
  const old = document.querySelector('.imgview');
  if (old) old.remove();
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
  const ov = h('div', { class: 'imgview', role: 'dialog', 'aria-label': '圖片', onclick: close }, h('img', { src, alt: label + '（放大）' }), h('div', { class: 'imgviewhint', text: '點一下關閉' }));
  document.addEventListener('keydown', onKey);
  document.body.append(ov);
}

// 長按（或桌面右鍵）任何一則留言開選單（openMsgMenu）：回覆（引用）／複製。
// （回覆後面不再放按鈕；動作都由長按／右鍵選單進來）

// 留言內容：引用前綴 ↩…｜ 畫成引用氣泡，主要內容在下面（不把前綴原樣露出）
function msgBody(text, threads) {
  text = stripSosMarkers(text);
  const v = quoteView(text, threads, p72Labels());
  const out = [];
  if (v.quote) out.push(h('div', { class: 'qquote' + (v.quote.found ? '' : ' nf'), text: v.quote.text }));
  out.push(inlineHtml(v.head + v.rest));
  return out;
}

// 複製：navigator.clipboard 失敗時退回隱藏 textarea＋execCommand
async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch (e) { /* 退路 */ }
  try {
    const ta = h('textarea', { class: 'cliptmp', 'aria-hidden': 'true', readonly: true, tabindex: '-1' });
    ta.value = text;
    document.body.append(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return !!ok;
  } catch (e) { return false; }
}
async function copyMessage(t, ri) {
  const ok = await copyToClipboard(stripSosMarkers(messageText(t, ri)));
  toast(ok ? '已複製' : '複製失敗，請手動選取', !ok);
}
function startQuote(t, ri) {
  dropProblemRef(); // P79 N7-01：改引用別則＝不再是「還有問題」，記在手機的交辦前綴一起清掉
  state.quoteRef = { ...quoteTarget(t, ri), work: isWorkThread(t) || isWorkTargetId(t.id) }; // 引用工作內容＝這則一定是工作留言（新舊版面都生效）
  blurActive();
  render();
  const ta = document.querySelector('#chatbar textarea');
  if (ta) ta.focus();
}

// 長按（手機約 450 ms）或右鍵（桌面）開選單。長按期間不選字（CSS .msgb），放開時擋掉誤觸的 click
function msgPress(el, t, ri) {
  el.classList.add('msgb');
  let timer = 0; let sx = 0; let sy = 0; let fired = false;
  const clear = () => { clearTimeout(timer); timer = 0; };
  el.addEventListener('touchstart', (e) => {
    clear();
    fired = false;
    if (e.touches.length !== 1) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    timer = setTimeout(() => {
      timer = 0; fired = true;
      if (navigator.vibrate) { try { navigator.vibrate(15); } catch (er) { /* 不支援就算了 */ } }
      openMsgMenu(t, ri);
    }, 450);
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (timer && e.touches[0] && Math.hypot(e.touches[0].clientX - sx, e.touches[0].clientY - sy) > 10) clear();
  }, { passive: true });
  const end = (e) => { clear(); if (fired && e.cancelable) e.preventDefault(); };
  el.addEventListener('touchend', end);
  el.addEventListener('touchcancel', clear);
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); clear(); openMsgMenu(t, ri); });
}

function closeMsgMenu() {
  const m = document.getElementById('msgmenu');
  if (m) m.remove();
  state.msgMenu = null;
}
function openMsgMenu(t, ri) {
  if (state.msgMenu) return;
  blurActive();
  const q = quoteTarget(t, ri);
  const item = (text, fn) => h('button', { class: 'btn ghost wide msgitem', type: 'button', text, onclick: () => { closeMsgMenu(); fn(); } });
  const openedAt = Date.now();
  const sheet = h('div', { class: 'msgsheet', role: 'dialog', 'aria-label': '訊息選單' },
    h('div', { class: 'msgpreview', text: (q.who === 'agent' ? AGENT_NAME : '你') + (q.time ? ' ' + q.time : '') + '：' + q.label }),
    item('回覆（引用）', () => startQuote(t, ri)),
    item('複製', () => copyMessage(t, ri)),
    h('button', { class: 'btn wide msgitem msgcancel', type: 'button', text: '取消', onclick: closeMsgMenu }));
  const back = h('div', { class: 'msgback', onclick: () => { if (Date.now() - openedAt > 400) closeMsgMenu(); } });
  document.body.append(h('div', { id: 'msgmenu', class: 'msgmenu' }, back, sheet));
  state.msgMenu = true;
}

// P62 M5b：「叫電腦開遠端」按鈕。只在遠端關著時有內容；按下前確認；等待中／冷卻期間停用並顯示原因（狀態推導見 lib/remoteopen.js）
// P69：遠端開著時改顯示「關遠端」（lib/remoteoff.js，契約 docs 手機關遠端契約）；監聽停了（stalled）時兩顆並存：可以重開、也可以關
function remoteSlot(remoteOn, stalled = false) {
  const slot = h('span', { class: 'remote-slot', id: 'remote-slot' });
  const status = readChatStatus(state.data && state.data.chatStatusText);
  const bs = remoteButtonState({ items: state.ob, status, remoteOn: remoteOn && !stalled, now: Date.now() });
  if (bs) {
    const btn = h('button', { class: 'btn small ghost', type: 'button', id: 'remote-open', text: bs.label, disabled: bs.disabled });
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      const pn = planNotice((workStatus() || {}).plans);
      if (pn ? !confirm(pn + '\n\n' + CONFIRM_TEXT) : !confirm(CONFIRM_TEXT)) return;
      const id = newId();
      enqueue('remoteopen', remoteOpenPayload(id, Date.now()), id);
      toast('已送出，等電腦開遠端');
    });
    slot.append(btn);
    if (bs.note) slot.append(h('span', { class: 'remnote', id: 'remote-note', text: bs.note }));
  }
  const off = remoteOffButtonState({ items: state.ob, status, remoteOn, now: Date.now() });
  if (off) {
    const ob = h('button', { class: 'btn small ghost', type: 'button', id: 'remote-off', text: off.label, disabled: off.disabled });
    ob.addEventListener('click', () => {
      if (ob.disabled) return;
      if (!confirm(CONFIRM_OFF_TEXT)) return;
      const id = newId();
      enqueue('remoteoff', remoteOffPayload(id, Date.now()), id);
      toast('已送出，等電腦關遠端');
      render(); // 馬上換成「等待中…」（離線時 flush 不會重畫）
    });
    slot.append(ob);
    if (off.note) slot.append(h('span', { class: 'remnote', id: 'remote-off-note', text: off.note }));
  }
  return slot;
}

// A6 遠端狀態列（在 #chatbar 裡）：文字依遠端開關／離線／電腦沉默；#remote-slot 是留給 M5b「叫電腦開遠端」按鈕的空位
function remoteLine(p, remoteOn) {
  const current = currentPresence(p);
  const stalled = remoteOn && listenerStalled(readChatStatus(state.data && state.data.chatStatusText));
  const mode = hostMode(cloud.snapshot);
  const caps = hostCaps(cloud.snapshot);
  const text = current.detail || (mode === 'agent' || caps.includes('web') ? presenceLine(current.state, mode, caps) : PRESENCE_TEXT[current.state]); // 狀態異常優先顯示原因，再說能力
  const all = h('div', { class: 'capall', id: 'cap-all', hidden: !state.capAll },
    ...capabilityRows(mode, caps).map((r) => h('div', { class: 'caprow cap-' + r.key },
      h('div', { class: 'captitle', text: r.title }), h('ul', {}, ...r.items.map((x) => h('li', { text: x }))))));
  const more = h('button', { class: 'capmore', type: 'button', 'aria-expanded': state.capAll ? 'true' : 'false', 'aria-controls': 'cap-all', text: state.capAll ? '收起' : '看全部：電腦／雲端各能做什麼' });
  more.addEventListener('click', () => { state.capAll = !state.capAll; all.hidden = !state.capAll; more.textContent = state.capAll ? '收起' : '看全部：電腦／雲端各能做什麼'; more.setAttribute('aria-expanded', state.capAll ? 'true' : 'false'); });
  return h('div', { class: 'remoteline ' + (remoteOn ? 'on' : 'off') },
    h('span', { class: 'rtext', text }),
    more, all,
    current.warn ? h('span', { class: 'remnote presence-warning', role: 'status', text: '⚠️ ' + current.warn.text.replace(/[。；\s]+$/, '') + '。' + current.warn.hint }) : null,
    remoteSlot(remoteOn, stalled),
    h('span', { class: 'workhint', text: WORK_HINT }));
}

// 標題列「嘿嘿」旁的遠端膠囊＋往下展開的小卡（remoteLine 的內容搬到小卡裡）；只有聊天頁顯示
function closeRemoteCard() {
  if (!state.remoteCardOpen) return;
  state.remoteCardOpen = false;
  syncRemoteCard();
}
function syncRemoteCard() {
  const chip = $('remote-chip');
  const card = $('remote-card');
  if (!chip || !card) return;
  chip.setAttribute('aria-expanded', state.remoteCardOpen ? 'true' : 'false');
  card.hidden = !state.remoteCardOpen || chip.hidden;
}
function updateRemoteChip() {
  const chip = $('remote-chip');
  const card = $('remote-card');
  if (!chip || !card) return;
  const show = (state.tab === 'chat' || state.tab === 'home') && !state.locked && !!state.data; // P74 M5：首頁也一眼看出誰在回
  chip.hidden = !show;
  if (!show) { state.remoteCardOpen = false; card.hidden = true; card.replaceChildren(); return; }
  const p = derive().p;
  const cs = readChatStatus(state.data.chatStatusText);
  const remoteOn = remoteOnFrom(cs, remoteActive(p, new Date()));
  const current = currentPresence(p);
  chip.className = 'remotechip ' + ({ remote: 'on', cloud: 'cloud', offline: 'off' }[current.state]);
  chip.replaceChildren(h('span', { text: current.label }), ...(current.warn ? [h('span', { class: 'presence-warn', 'aria-hidden': 'true', text: '⚠️' })] : []));
  chip.setAttribute('aria-label', '狀態：' + current.label + '，點一下看詳細說明');
  card.replaceChildren(remoteLine(p, remoteOn));
  syncRemoteCard();
}
function initRemoteChip() {
  const chip = $('remote-chip');
  if (!chip) return;
  chip.addEventListener('click', (e) => { e.stopPropagation(); state.remoteCardOpen = !state.remoteCardOpen; syncRemoteCard(); });
  document.addEventListener('click', (e) => {
    if (!state.remoteCardOpen) return;
    const card = $('remote-card');
    if (card && e.composedPath().includes(card)) return; // 卡裡的按鈕按下後會重畫，用 composedPath 才不會誤判成點外面
    closeRemoteCard();
  });
}

// 固定在底部導覽上方的輸入列＋context chip
const workWarn = () => h('div', { class: 'hint work-warn', role: 'status', text: '🖥️ 交給電腦的留言只走加密通道；通道恢復後自動送' });
function closeChatTools(restoreFocus = false) {
  const panel = document.getElementById('chattools-panel');
  const toggle = document.querySelector('#chatbar .chattools-toggle');
  if (!panel || !toggle || panel.hidden) return;
  panel.hidden = true;
  toggle.setAttribute('aria-expanded', 'false');
  if (restoreFocus) toggle.focus();
}
function initChatTools() {
  // 只在啟動時註冊一次，避免每次重畫輸入列都累積 document 監聽器。
  document.addEventListener('click', (e) => {
    const panel = document.getElementById('chattools-panel');
    const toggle = document.querySelector('#chatbar .chattools-toggle');
    const path = e.composedPath();
    if (path.includes(panel) || path.includes(toggle)) return;
    closeChatTools();
  });
  document.addEventListener('keydown', (e) => {
    const panel = document.getElementById('chattools-panel');
    if (e.key !== 'Escape' || !panel || panel.hidden) return;
    e.preventDefault();
    closeChatTools(panel.contains(document.activeElement));
  });
  window.addEventListener('resize', fitChatBar);
}
function chatUploadCapability() {
  try { return ls.getItem('agent.uploads.enabled') === '1' ? cloudSource()?.uploadCapability?.() : null; } catch { return null; }
}

function updateUploadComposer(bar) {
  if (!bar || !state.imageDraft) return;
  const slot = bar.querySelector('.upload-composer');
  const pick = bar.querySelector('.upload-pick');
  if (pick) { pick.hidden = !chatUploadCapability(); pick.disabled = imageDraft.busy; }
  if (!slot) return;
  slot.replaceChildren();
  const s = imageDraft.selected;
  if (s) slot.append(h('div', { class: 'upload-preview' },
    h('button', { class: 'upload-zoom', type: 'button', 'aria-label': '放大待送圖片', onclick: () => openImage(s.preview, '待送圖片') }, h('img', { class: 'upload-thumb', src: s.preview, alt: '待送圖片預覽' })),
    h('span', { text: '壓縮後 ' + s.image.bytes.toLocaleString() + ' bytes；雲端保留 24 小時' }),
    h('button', { class: 'btn ghost small', type: 'button', text: '移除圖片', disabled: imageDraft.busy, onclick: () => { imageDraft.generation++; imageDraft.selected = null; imageDraft.error = ''; updateUploadComposer(bar); fitChatBar(); } })));
  if (imageDraft.busy) slot.append(h('div', { class: 'hint', role: 'status', text: '正在處理圖片…' }));
  if (imageDraft.error) slot.append(h('div', { class: 'hint bad', role: 'alert', text: imageDraft.error }));
  fitChatBar();
}
async function chooseChatImage(file) {
  if (!file || imageDraft.busy) return;
  const cap = chatUploadCapability();
  if (!cap) return;
  const generation = ++imageDraft.generation;
  imageDraft.busy = true; imageDraft.error = ''; updateUploadComposer($('chatbar'));
  try {
    const image = await selectImage(file, cap.maxBytes);
    const preview = imageDataURL(new Uint8Array(await image.blob.arrayBuffer()), image.mime);
    if (generation !== imageDraft.generation) return;
    imageDraft.selected = { image, preview, record: null };
  } catch (e) { if (generation === imageDraft.generation) imageDraft.error = e.message || '圖片處理失敗，請換一張圖片'; }
  finally { if (generation === imageDraft.generation) { imageDraft.busy = false; updateUploadComposer($('chatbar')); } }
}
async function queueChatImage(key, area) {
  if (imageDraft.busy || !imageDraft.selected) return;
  const source = cloudSource(), selected = imageDraft.selected;
  if (!chatUploadCapability()) { imageDraft.error = '圖片功能尚未開啟，圖片與文字仍留在手機'; updateUploadComposer($('chatbar')); return; }
  const content = withCtx(state.chatCtx, withQuote(state.quoteRef, area.ta.value.trim()));
  if ([...content].length > 4000) { imageDraft.error = '這則超過 4,000 字，請分成兩則送'; updateUploadComposer($('chatbar')); return; }
  imageDraft.busy = true; imageDraft.error = ''; area.ta.disabled = true;
  const generation = imageDraft.generation, client = state.client;
  updateUploadComposer($('chatbar'));
  try {
    await uploadStore.prune();
    const r = selected.record || await source.prepareImage(selected.image, newId(), newUploadId());
    selected.record = r; // 若存檔失敗再次按送出，仍沿用同一份密文。
    const ref = await uploadStore.put(r);
    if (generation !== imageDraft.generation || client !== state.client || state.locked) return;
    const work = state.workPill || quoteIsWork(state.quoteRef, content) || isWorkCtx(state.chatCtx);
    const item = enqueue('chat_image', { content, uploads: [r.descriptor], uploadRef: ref, uploadExpiresAt: r.progress.expires_at, hub: true, ...(work ? { needs: 'local_login' } : {}) }, r.mid);
    imagePreviews.set(item.id, { src: selected.preview, expiresAt: r.progress.expires_at });
    imageDraft.selected = null; state.quoteRef = null; dropProblemRef(); state.lastChatSendAt = item.createdAt; state.lastSentAt = item.createdAt;
    clearDraft(key); area.ta.value = ''; cloud.mode = 'thinking';
    buzz(); updatePill(); schedulePoll(); flushOutbox();
  } catch (e) { if (generation === imageDraft.generation) imageDraft.error = e.code === 'uploads_disabled' ? '圖片功能尚未開啟，圖片與文字仍留在手機' : e.code === 'too_large' ? '圖片仍超過 200,000 bytes，請裁切或換一張圖片' : e.message || '圖片保存失敗，文字仍保留'; }
  finally {
    area.ta.disabled = false;
    if (generation === imageDraft.generation) { imageDraft.busy = false; updateUploadComposer($('chatbar')); render(); }
  }
}
function uploadBubble(item) {
  const box = h('div', { class: 'upload-bubble' });
  const preview = imagePreviews.get(item.id);
  if (preview && Date.now() < preview.expiresAt && item.code !== 'upload_expired') box.append(h('button', { class: 'upload-zoom', type: 'button', 'aria-label': '放大已送圖片', onclick: () => openImage(preview.src, '這支手機送出的圖片') }, h('img', { class: 'chatimg', src: preview.src, alt: '這支手機送出的圖片' })));
  else imagePreviews.delete(item.id);
  box.append(h('div', { class: 'hint', role: 'status', text: uploadStatus(item) }));
  return box;
}
function chatArea(p, remoteOn) {
  const bar = h('div', { class: 'chatbar', id: 'chatbar' });
  if (state.newReply) bar.append(newPill());
  const wk = workChatState({ five: fiveOn(), pill: state.workPill, ctx: state.chatCtx, quote: !!state.quoteRef && state.quoteRef.work === true });
  if (wk.on) cloud.mode = 'thinking';
  if (state.chatCtx) {
    bar.append(h('div', { class: 'ctxchip' },
      h('span', { class: 'ctxtext', text: '正在討論：' + ctxText(state.chatCtx) }),
      h('button', { class: 'ctxx', type: 'button', 'aria-label': '清除討論對象', text: '✕', onclick: () => { state.chatCtx = null; render(); } })));
  }
  if (state.quoteRef) {
    const qr = state.quoteRef;
    bar.append(h('div', { class: 'quotebar' },
      h('span', { class: 'qbtext' }, h('b', { text: qr.kind ? '回覆：' : '回覆 ' + (qr.who === 'agent' ? AGENT_NAME : '你') + (qr.time ? ' ' + qr.time : '') + '：' }), h('span', { text: qr.label })),
      h('button', { class: 'ctxx', type: 'button', 'aria-label': '取消引用', text: '✕', onclick: () => { state.quoteRef = null; dropProblemRef(); render(); } })));
  }
  if (!ls.getItem(LP_HINT_KEY)) {
    bar.append(h('div', { class: 'lphint' },
      h('span', { class: 'qbtext', text: '長按訊息可回覆、複製' }),
      h('button', { class: 'ctxx', type: 'button', 'aria-label': '關閉提示', text: '✕', onclick: () => { try { ls.setItem(LP_HINT_KEY, '1'); } catch (e) { /* 存不了就下次再顯示 */ } render(); } })));
  }
  const ta = h('textarea', { placeholder: '', rows: 1, 'aria-label': '輸入訊息' });
  ta.value = getDraft('chat');
  ta.addEventListener('input', () => { setDraft('chat', ta.value); fitChatBar(); });
  // P74 體驗檢查：按送出不搶走輸入框的焦點（鍵盤不收），方便連發
  const send = h('button', { class: 'btn chat-send', type: 'button', 'aria-label': '送出訊息', title: '送出', onpointerdown: (e) => { if (document.activeElement === ta) e.preventDefault(); }, onclick: () => sendQuick('chat', { ta }, '已送出') }, h('span', { class: 'chat-send-icon', 'aria-hidden': 'true', text: '↑' }));
  if (fiveOn()) { // P74 五欄版：有要你決定的事、工作標記。
    const db = decideBar(); if (db) bar.append(db);
    if (wk.on && !cloudSource()) bar.append(workWarn());
  } else if (wk.on && !cloudSource()) bar.append(workWarn()); // 舊版面：只有引用工作內容會走到這裡
  const file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true, 'aria-label': '選擇聊天圖片' });
  file.addEventListener('change', () => { const selected = file.files?.[0]; file.value = ''; chooseChatImage(selected); });
  const pick = h('button', { class: 'btn ghost small upload-pick', type: 'button', text: '選圖', hidden: !chatUploadCapability(), onclick: () => { closeChatTools(true); file.click(); } });
  const panel = h('div', { class: 'chattools-panel', id: 'chattools-panel', role: 'group', 'aria-label': '聊天選項', hidden: true },
    h('span', { class: 'hint', text: '更多選項' }), pick, ...(fiveOn() ? [workButton(wk)] : []));
  const toggle = h('button', { class: 'chattools-toggle' + (wk.on ? ' on' : ''), type: 'button', text: '＋', 'aria-label': wk.on ? '更多選項，交給電腦已開啟' + (wk.locked ? '（工作鎖定）' : '') : '更多選項', 'aria-expanded': 'false', 'aria-controls': 'chattools-panel', onclick: () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
  } });
  bar.append(h('div', { class: 'upload-composer' }), file);
  bar.append(h('div', { class: 'chatrow' }, toggle, panel, ta, send));
  updateUploadComposer(bar);
  return { bar, ta };
}

// 輸入列高度給 CSS 用（內容底部要留出空間）；開著鍵盤時導覽收起來，輸入列貼底
function fitChatBar() {
  const bar = document.getElementById('chatbar');
  if (bar) {
    const ta = bar.querySelector('textarea');
    if (ta) {
      // 一行起跳，最多五行（行高 24px，加上下 padding 與邊框）；再多由輸入框捲動。
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight + 2, 142) + 'px';
    }
    document.body.style.setProperty('--chatbar-h', bar.offsetHeight + 'px');
  }
}

function scrollBottom() { requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight)); }

// ---------- 4. 專案 ----------
function viewProjects() {
  const text = state.data.project || '';
  const all = allProjects(text);
  const cards = buildCards(state.data.questions || '', parseLive(state.data.live).waiting);
  const wrap = h('div');
  if (!all.length) {
    wrap.append(h('div', { class: 'empty', text: '讀不到專案清單（Project.md 的「總覽」表可能被改了格式），可以到「更多」從 GitHub 看原始檔。' }));
    return wrap;
  }
  const sp = projectTabs(all);
  const cur = PROJECT_TABS.some((t) => t[0] === state.ptab) ? state.ptab : 'general';
  wrap.append(tabBar(h, {
    items: PROJECT_TABS.map(([k, label]) => [k, label + ' ' + sp[k].length]),
    current: cur, label: '專案分頁',
    onPick: (k) => { blurActive(); state.ptab = k; render(); window.scrollTo(0, 0); },
  }));
  const shown = sp[cur];
  if (!shown.length) wrap.append(h('div', { class: 'empty', text: cur === 'routine' ? '沒有常態工程' : '這一類目前沒有進行中的專案' }));
  if (cur === 'routine') {
    for (const g of routineGroups(shown)) {
      wrap.append(h('div', { class: 'group-title', text: g.title + ' ' + g.items.length }));
      for (const pr of g.items) wrap.append(projectCard(pr, text, cards));
    }
  } else {
    for (const pr of shown) wrap.append(projectCard(pr, text, cards));
  }
  if (cur !== 'routine' && sp.rest.length) {
    wrap.append(h('button', {
      class: 'btn ghost wide restbtn', type: 'button', id: 'proj-rest', 'aria-expanded': state.restOpen ? 'true' : 'false',
      text: (state.restOpen ? '▾ ' : '▸ ') + '暫停／構想／已結案（' + sp.rest.length + '）',
      onclick: () => { state.restOpen = !state.restOpen; render(); },
    }));
    if (state.restOpen) for (const pr of sp.rest) wrap.append(projectCard(pr, text, cards));
  }
  return wrap;
}

// 「等你」欄：寫「—」或「無」＝沒有要等的，顯示「無」；整格空白才是 Project.md 沒寫
function waitLine(label, val) {
  return labeled(label, waitText(val));
}

function labeled(label, val) {
  const missing = !val || !String(val).trim();
  return h('div', { class: 'pline' + (missing ? ' missing' : '') }, h('b', { text: label }), h('span', { text: missing ? MISSING : val }));
}

// 專案詳情的「相關任務」：依狀態分組；工作專案只列明確 [PXX] 標籤的，不做推測
function projectTasksBlock(pr) {
  const out = [];
  const { tasks } = taskInfo();
  const mine = tasksOfProject(tasks, pr.pid, { explicitOnly: pr.group === 'work' }).filter((t) => t.tag !== 'remind');
  out.push(h('div', { class: 'pline' }, h('b', { text: '相關任務' })));
  const defs = [['處理中', (t) => t.state === 'doing'], ['等我', (t) => t.state === 'waiting' || t.state === 'resumable'], ['待驗收', (t) => t.state === 'review'], ['待處理', (t) => t.state === 'todo'], ['最近完成', (t) => ['done', 'cancelled', 'failed', 'promoted'].includes(t.state)]];
  for (const [label, f] of defs) {
    const items = mine.filter(f);
    if (!items.length) continue;
    out.push(h('div', { class: 'hint', text: label + ' ' + items.length }));
    for (const t of items) {
      out.push(h('button', { class: 'btn ghost wide relq', type: 'button', onclick: () => openTask(t.key) },
        h('span', { class: 'qid', text: tlabel(t.tnum) }),
        h('span', { class: 'clamp1', text: t.title + '｜' + (STATE_ICON[t.state] || '') + ' ' + t.stateLabel + (t.projectInferred ? '（推測）' : '') })));
    }
  }
  if (!mine.length) out.push(h('p', { class: 'hint', text: '還沒有相關任務' }));
  const label = pr.group === 'work' && !showAllWork() ? '' : pr.name; // 11-26 a-wke0yy：全部顯示時工作專案也帶名稱
  out.push(h('div', { class: 'quick' },
    h('button', { class: 'btn ghost', type: 'button', text: '＋新增任務', onclick: () => openTaskForm({ pid: pr.pid }) }),
    h('button', { class: 'btn ghost', type: 'button', text: '跟' + AGENT_NAME + '討論這個專案', onclick: () => startChat({ kind: 'project', id: pr.pid, label, name: pr.name, work: pr.group === 'work' }) })));
  return out;
}

function projectCard(pr, text, cards) {
  const key = pkey(pr);
  const open = state.expanded.has(key);
  const sum = projectSummary(text, pr);
  const brief = pr.closed ? null : sum.brief;
  const head = h('button', {
    class: 'phead', type: 'button', 'aria-expanded': open ? 'true' : 'false',
    onclick: () => { if (open) state.expanded.delete(key); else state.expanded.add(key); render(); },
  });
  head.append(h('div', { class: 'ptitle' },
    h('span', { class: 'pid', text: pr.pid || '—' }), h('span', { class: 'pname', text: pr.name })));
  head.append(h('div', { class: 'ptags' },
    h('span', { class: 'tag', text: pr.group === 'work' ? '工作' : pr.group === 'personal' ? '個人' : pr.group === 'routine' ? '常態工程' : '分類—' }),
    // 🟡 本來就是「等你」：只顯示一個「等我」標籤；其他狀態（🟢 Agent 可做）但等你欄有內容，才另外加「等我」
    h('span', { class: 'tag' + (pr.status === '🟡' ? ' warn' : ''), text: pr.status === '🟡' ? '等你' : pr.group === 'routine' && pr.status === '🟢' ? '叫了才跑' : (STATUS_TEXT[pr.status] || '狀態—') }), // P66：狀態圓點 emoji 拿掉，等我用橘字
    // 11-28 兩層化：有「👀 給你看」短版時，「等你」「有期限」標籤照短版的「要你」「期限」判斷，跟卡片上的三行一致
    (brief ? briefNeedsYou(brief) : isWaiting(pr)) && pr.status !== '🟡' ? h('span', { class: 'tag warn', text: '等你' }) : null,
    (brief ? briefHasDue(brief) : hasDeadlineText(pr)) && !pr.closed ? h('span', { class: 'tag warn', text: '有期限' }) : null));
  if (pr.closed) {
    head.append(labeled('結案', pr.closedAt));
  } else {
    if (pr.pct != null) {
      const fill = h('div', { class: 'fill' });
      fill.style.width = pr.pct + '%';
      const progress = pr.group === 'routine' && /庫存\s*([\d,]+)\s*[／/]\s*([\d,]+)/.test(pr.progress) ? pr.pct + '%' : pr.progress;
      head.append(h('div', { class: 'pprog' }, h('div', { class: 'bar' }, fill), h('span', { text: progress })));
    } else head.append(labeled('完成度', pr.group === 'routine' ? progressShort(pr.progress) : pr.progress));
    if (brief) {
      // 短版三行優先：現在怎樣／要你做什麼／期限；總覽表的下一步、等你收進詳情的「Agent 接手筆記」
      for (const [k, label] of BRIEF_LABELS) head.append(labeled(label, brief[k]));
    } else {
      head.append(labeled('下一步', pr.next));
      head.append(waitLine('等你', pr.waiting));
    }
    if (sum.updated) head.append(labeled('最後更新', sum.updated)); // 沒有資料就整行不顯示
  }
  const card = h('div', { class: 'proj', id: 'p-' + key }, head);
  if (fiveOn() && pr.pid && !pr.closed) card.append(h('div', { class: 'v75ask' }, h('button', { class: 'btn ghost small', type: 'button', text: '追問', onclick: () => startChat({ kind: 'project', id: pr.pid, label: pr.group === 'work' && !showAllWork() ? '' : pr.name, name: pr.name, work: pr.group === 'work' }) }))); // P74 五欄版：帶專案編號跳到嘿嘿（工作專案不帶內容，跟「討論這個專案」同一做法）
  if (!open) return card;
  const d = h('div', { class: 'detail' });
  if (pr.closed) {
    d.append(labeled('結果', sum.done));
  } else {
    const notes = [labeled('目標', sum.goal), labeled('狀態', sum.status), labeled('完成度', sum.progress), labeled('最近完成', sum.done),
      labeled('下一步', sum.next), waitLine('等我處理', sum.waiting)];
    if (brief) { // 11-28 兩層化：有短版時，Agent 接手筆記收合，點開才看
      const nkey = 'notes:' + pr.pid;
      const showNotes = state.expanded.has(nkey);
      d.append(h('button', {
        class: 'btn ghost wide pnotes', type: 'button', 'aria-expanded': showNotes ? 'true' : 'false',
        text: (showNotes ? '▾ ' : '▸ ') + 'Agent 接手筆記',
        onclick: () => { if (showNotes) state.expanded.delete(nkey); else state.expanded.add(nkey); render(); },
      }));
      if (showNotes) d.append(...notes);
    } else d.append(...notes);
    if (!sum.found) d.append(h('p', { class: 'hint', text: 'Project.md 沒有「### ' + pr.pid + '」段落，只能顯示總覽表的欄位。' }));
    if (pr.group !== 'work') { // 工作專案只照 Project.md 原本寫的顯示，不加相關 Q 題
      const rel = relatedQids(pr, cards);
      if (rel.length) {
        d.append(h('div', { class: 'pline' }, h('b', { text: '相關 Q 題' })));
        for (const c of rel.slice(0, 6)) {
          d.append(h('button', { class: 'btn ghost wide relq', type: 'button', onclick: () => { state.qtab = qtabFor(c.qid); state.openQ = c.qid; setTab('todo'); scrollToCard(c.qid); } },
            h('span', { class: 'qid', text: c.qid }), h('span', { class: 'clamp1', text: c.title })));
        }
      }
    }
    d.append(...projectTasksBlock(pr));
    const fkey = 'full:' + pr.pid;
    const showFull = state.expanded.has(fkey);
    d.append(h('button', {
      class: 'btn ghost wide', type: 'button', text: showFull ? '收起完整紀錄' : '看完整紀錄',
      onclick: () => { if (showFull) state.expanded.delete(fkey); else state.expanded.add(fkey); render(); },
    }));
    if (showFull) {
      let sec = null;
      try { sec = projectSection(text, pr.pid); } catch (e) { sec = null; }
      d.append(sec ? mdBlock(sec) : h('p', { class: 'hint', text: 'Project.md 沒有這個專案的段落' }));
    }
  }
  card.append(d);
  return card;
}

// ---------- 5. 動態（更多 → 動態）：commit＋今天的進度，低訊號合併 ----------
function viewFeed(p) {
  const wrap = h('div');
  if (state.data.commitsErr) wrap.append(h('div', { class: 'banner', text: '讀不到 commit：' + state.data.commitsErr }));
  const all = buildActivity(state.data.commits || [], p.progressLines, new Date(), { progressDate: p.updated && p.updated.date });
  // Live.md「今天的進度」不是今天的（Live.md 停在昨天）：標上日期，收進最下面的「更早」
  const items = all.filter((it) => !it.old);
  const olderItems = all.filter((it) => it.old);
  if (!items.length && !olderItems.length) wrap.append(h('div', { class: 'empty', text: COPY.feedEmpty }));
  const tl = h('div', { class: 'timeline' });
  items.forEach((it, i) => {
    if (it.type === 'event') {
      tl.append(h('div', { class: 'ev' },
        h('div', { class: 'evhead' }, h('span', { class: 'evtime', text: it.time }), h('span', { class: 'tag', text: it.actor }), it.source === 'progress' ? h('span', { class: 'tag', text: '今天的進度' }) : null),
        h('div', { class: 'evtext', text: it.text }))); // 一律用 textContent
      return;
    }
    const key = 'grp:' + i + ':' + it.from;
    const open = state.expanded.has(key);
    const g = h('div', { class: 'ev low' },
      h('button', {
        class: 'evgroup', type: 'button', 'aria-expanded': open ? 'true' : 'false',
        onclick: () => { if (open) state.expanded.delete(key); else state.expanded.add(key); render(); },
      }, h('span', { class: 'evtime', text: it.from === it.to ? it.to : it.from + ' ～ ' + it.to }),
      h('span', { text: it.kind + '更新 ×' + it.count + (open ? '（收起）' : '（點開看）') })));
    if (open) g.append(h('ul', {}, ...it.items.map((x) => h('li', {}, h('span', { class: 'evtime', text: x.time }), h('span', { text: ' ' + x.text })))));
    tl.append(g);
  });
  wrap.append(tl);
  if (olderItems.length) {
    const det = h('details', { class: 'card tgroup' }, h('summary', { text: '更早的進度（' + olderItems.length + '）' }));
    if (state.expanded.has('feed:older')) det.open = true;
    det.addEventListener('toggle', () => { if (det.open) state.expanded.add('feed:older'); else state.expanded.delete('feed:older'); });
    for (const it of olderItems) {
      det.append(h('div', { class: 'ev' }, h('div', { class: 'evhead' }, h('span', { class: 'evtime', text: it.time }), h('span', { class: 'tag', text: it.actor }), h('span', { class: 'tag', text: '進度（' + it.time.slice(0, 5) + '）' })), h('div', { class: 'evtext', text: it.text })));
    }
    wrap.append(det);
  }
  return wrap;
}

// ---------- 更多 ----------
function viewMore() {
  // P66：一張卡、內部分列；圖示換成 index.html 裡的線條圖示（lib/icons.js），不再用 emoji。
  // 11-28：提醒搬到 Google Tasks，App 沒有提醒頁。
  const wrap = h('div');
  const list = h('div', { class: 'morelist' });
  const item = (ico, label, sub, onclick) => h('button', { class: 'moreitem', type: 'button', onclick },
    h('span', { class: 'ico' }, icon(document, ico)), h('span', {}, h('div', { class: 'moretitle', text: label }), h('div', { class: 'hint', text: sub })),
    h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' }));
  list.append(
    ...(kanbanOn() ? [] : [item('folder', '專案', (() => { const n = allProjects(state.data.project || '').filter((x) => isActive(x) && x.group !== 'routine').length; return n ? '進行中專案（' + n + ' 個）' : '進行中專案'; })(), () => setTab('projects'))]),
    item('chart', '報表', reportsSummary(rep.gen === state.gen ? rep.idx : null), () => { rep.open = ''; setTab('reports'); }),
    item('gear', '設定', '連線、PIN、清除資料', () => setTab('settings')));
  wrap.append(list);
  // 版本號：sw.js 的快取名稱是 'agent-app-<commit>'（CI 部署時換成 dashboard/app 最後一個 commit），用來跟電腦端對版本
  const ver = h('div', { class: 'hint appver', text: '版本：讀取中…' });
  ver.style.textAlign = 'center';
  ver.style.margin = '16px 0 8px';
  wrap.append(ver);
  appVersion().then((v) => { ver.textContent = '版本：' + v; });
  return wrap;
}

async function appVersion() {
  try {
    const version = await myVersion();
    if (version.v && version.v !== 'unknown') return versionText(version);
    if (!('caches' in self)) return '不明';
    const keys = (await caches.keys()).filter((k) => k.startsWith('agent-app-'));
    if (!keys.length) return '不明（沒有離線快取）';
    return keys.map((k) => k.slice('agent-app-'.length)).join('、');
  } catch (e) { return '不明'; }
}

// ---------- 報表（2026-10-30：週回顧、個人月報；含金額。11-28 週報停掉，App 只列月報）----------
// 電腦端 mobile_reports.py 推到私人 repo 的 mobile/reports/（只讀）。打開這頁才抓目錄、點了才抓那一份；
// 內容只放在記憶體（rep），不寫進手機儲存，也不進離線快取：關掉 App 就沒了，換 token／清除資料（state.gen 變了）也清掉
const rep = { gen: -1, idx: undefined, err: '', loading: false, texts: {}, textErr: {}, open: '' };

function repReset() {
  if (rep.gen === state.gen) return;
  Object.assign(rep, { gen: state.gen, idx: undefined, err: '', loading: false, texts: {}, textErr: {}, open: '' });
}

async function loadReportIndex(force = false) {
  repReset();
  if (!state.client || rep.loading || (rep.idx !== undefined && !force)) return;
  const gen = state.gen;
  rep.loading = true;
  try {
    const r = await state.client.getFile(REPORT_INDEX);
    if (gen !== state.gen) return;
    rep.idx = r.text == null ? { weekly: [], monthly: [], generatedAt: '' } : parseReportIndex(r.text); // 示範模式沒有這個檔＝還沒推送
    rep.err = rep.idx ? '' : '報表目錄的格式讀不懂（電腦端 mobile_reports.py 產生的 index.json）';
    if (force) { rep.texts = {}; rep.textErr = {}; }
  } catch (e) {
    if (gen !== state.gen) return;
    if (e instanceof GitHubError && e.status === 404) { rep.idx = { weekly: [], monthly: [], generatedAt: '' }; rep.err = ''; } else rep.err = errMsg(e);
  } finally {
    if (gen === state.gen) rep.loading = false;
  }
  if (state.tab === 'reports' || state.tab === 'more') render();
}

async function loadReport(file) {
  const path = reportPath(file);
  if (!path || !state.client || rep.texts[file] != null || rep.textErr[file] === '…') return;
  const gen = state.gen;
  rep.textErr[file] = '…'; // 讀取中，避免重畫時重複抓
  try {
    const r = await state.client.getFile(path);
    if (gen !== state.gen) return;
    rep.texts[file] = r.text || '';
    delete rep.textErr[file];
  } catch (e) {
    if (gen !== state.gen) return;
    rep.textErr[file] = e instanceof GitHubError && e.status === 404 ? '電腦端已經沒有這份（可能改名或移走了），請重新整理目錄' : errMsg(e);
  }
  if (state.tab === 'reports') render();
}

function viewReports() {
  repReset();
  if (rep.idx === undefined && !rep.err) loadReportIndex();
  const wrap = h('div');
  const all = rep.idx ? [...rep.idx.monthly] : []; // 11-28 週報停掉：只列、只開月報
  const cur = rep.open ? all.find((x) => x.file === rep.open) : null;
  if (cur) {
    wrap.append(h('button', { class: 'btn ghost wide', type: 'button', text: '‹ 報表列表', onclick: () => { rep.open = ''; render(); window.scrollTo(0, 0); } }));
    const t = rep.texts[cur.file];
    const err = rep.textErr[cur.file];
    if (t != null) wrap.append(mdBlock(t, 'md reportmd'));
    else if (err && err !== '…') {
      wrap.append(h('div', { class: 'jstatus warn', text: '讀不到這份報表：' + err }));
      wrap.append(h('button', { class: 'btn wide', type: 'button', text: '再試一次', onclick: () => { delete rep.textErr[cur.file]; loadReport(cur.file); render(); } }));
    } else {
      loadReport(cur.file);
      wrap.append(h('div', { class: 'empty', text: '讀取中…' }));
    }
    return wrap;
  }
  rep.open = '';
  if (rep.err) {
    wrap.append(h('div', { class: 'jstatus warn', text: '讀不到報表目錄：' + rep.err }));
    wrap.append(h('button', { class: 'btn wide', type: 'button', text: '再試一次', onclick: () => { rep.err = ''; loadReportIndex(true); render(); } }));
    return wrap;
  }
  if (!rep.idx) { wrap.append(h('div', { class: 'empty', text: '讀取中…' })); return wrap; }
  const row = (x) => h('button', { class: 'moreitem', type: 'button', onclick: () => { rep.open = x.file; render(); window.scrollTo(0, 0); } },
    h('span', {}, h('div', { class: 'moretitle', text: reportRowLabel(x).big }), (reportRowLabel(x).small || Date.parse(x.updated)) ? h('div', { class: 'hint', text: [reportRowLabel(x).small, Date.parse(x.updated) ? '更新 ' + mmddhhmm(Date.parse(x.updated)) : ''].filter(Boolean).join('｜') }) : null));
  for (const [kind, label] of REPORT_KINDS) {
    const list = rep.idx[kind];
    wrap.append(h('div', { class: 'group-title', id: 'rp-' + kind, text: label + ' ' + list.length }));
    if (!list.length) { wrap.append(h('div', { class: 'empty', text: '電腦還沒推送' + label })); continue; }
    const shown = list;
    wrap.append(h('div', { class: 'morelist' }, ...shown.map(row)));
    const rest = list.slice(shown.length);
    if (rest.length) {
      const det = h('details', { class: 'card tgroup' }, h('summary', { text: '更早的' + label + ' ' + rest.length + '（預設收起）' }), h('div', { class: 'morelist' }, ...rest.map(row)));
      wrap.append(det);
    }
  }
  wrap.append(h('div', { class: 'hint', text: '電腦每次 routine 收尾時推送' + (Date.parse(rep.idx.generatedAt) ? '（最後 ' + mmddhhmm(Date.parse(rep.idx.generatedAt)) + '）' : '') + '。內容含金額，只放在這次開著的 App 裡，不存進手機。' }));
  wrap.append(h('button', { class: 'btn ghost wide', type: 'button', text: '重新整理目錄', onclick: () => { loadReportIndex(true); toast('重新抓報表目錄'); } }));
  return wrap;
}

// ---------- 健康狀態 ----------
// 來源：私人 repo 的 dashboard/health.json（.gitignore 白名單有它，用 GitHub API 讀；公開站沒有這個檔，
// 公開看板只把數字畫進 HTML）。欄位：kb、db、agent、pc（0～100 分；pc＝電腦效能 /pcqc，P48）、heartbeat_at（本機最後回報日期）、scores_at、critical_red
// 11-28 設定頁整理：四個分數排成一列四格（原本一個分數一整列）；讀不到時講白話；設定頁那張多一顆「詳細」連到健康頁
function healthCard(opts = {}) {
  const now = new Date();
  const hl = readHealth((state.data && state.data.healthText) || '', now);
  const card = h('section', { class: 'card hcard' }, h('h2', { text: '系統健康分數' }));
  if (!hl) {
    card.append(h('p', { class: 'hint', text: '還讀不到分數：電腦還沒發佈，或下面「進階設定」的連線有問題。' }));
  } else {
    const cell = (name, v) => h('div', { class: 'hcell' }, h('div', { class: 'hnum', text: v == null ? '—' : String(v) }), h('div', { class: 'hint', text: name }));
    card.append(h('div', { class: 'hgrid' }, cell('知識庫', hl.kb), cell('資歷庫', hl.db), cell('Agent', hl.agent), cell('電腦效能', hl.pc)));
    const hbWarn = hl.heartbeatDays != null && hl.heartbeatDays > 3;
    card.append(h('div', { class: 'jstatus' + (hbWarn || hl.heartbeatDays == null ? ' warn' : ''), text: (hbWarn || hl.heartbeatDays == null ? '⚠ ' : '✅ ') + '電腦最後回報 ' + (hl.heartbeat_at || '—') + (hl.heartbeatDays != null ? '（' + (hl.heartbeatDays === 0 ? '今天' : hl.heartbeatDays + ' 天前') + '）' : '') }));
    if (hl.criticalRed.length) card.append(h('div', { class: 'qstate', text: '要處理：' + hl.criticalRed.join('、') }));
    card.append(h('div', { class: 'hint', text: '分數日期 ' + (hl.scores_at || '—') + (hl.scoresDays != null ? '（' + (hl.scoresDays === 0 ? '今天' : hl.scoresDays + ' 天前') + '）' : '') + (hl.criticalRed.length ? '' : '・沒有要處理的紅燈') }));
    card.append(...stockRows(stockView((state.data && state.data.healthText) || '', now)), ...pipelineRows(pipelineView((state.data && state.data.healthText) || '', now)));
  }
  if (opts.more) card.append(h('div', { class: 'actions' }, h('button', { class: 'btn ghost small', type: 'button', id: 'set-health', text: '詳細（額度、對話連線）›', onclick: () => setTab('health') })));
  return card;
}

function pfillOf(pct) { const f = h('span', { class: 'pfill' }); f.style.width = Math.max(0, Math.min(100, pct)) + '%'; return f; }

// 示範模式的資料萃取（?pipes=bad：一條到了沒分析、一條該到沒到，看展開的樣子）
function demoPipelines(today, mode) {
  const it = (name, o = {}) => ({ name, state: 'ok', days: null, covered: '2026-11-30', through: '2026-11-30', due: '', marked: '2026-12-10', total: 3, done: 3, bytes: 427674652, done_bytes: 427674652, reason: '', ...o });
  const bad = mode === 'bad';
  const st = (name, state, left, cost, blocker) => ({ name, state, left, cost, blocker, counted: '2026-12-10' });
  return { checked_at: today + 'T09:10+08:00', ok: true, stock: [
    st('聊天紀錄（家人、朋友）', '等你', '約 20 萬字', '5 小時額度的 17～52%', '要你在電腦前匯出'),
    st('舊信件', '可跑', '約 100 封', '5 小時額度的 10～11%', ''),
    st('問過 AI 的問題', '等匯出', '約 5 萬字', '5 小時額度的 11%', '下一次匯出還沒到'),
  ], items: [
    it('Instagram 帳號匯出', bad ? { state: 'unanalyzed', days: 10, through: '2026-11-04', done: 2, done_bytes: 280000000 } : {}),
    it('Google 定期匯出', { state: bad ? 'overdue' : 'ok', days: bad ? 9 : null, covered: '', through: '2026-10-01', due: bad ? '2026-12-01' : '', total: null, done: null, bytes: null, done_bytes: null, reason: '這條來源只看最後修改時間，分不出有幾批' }),
    it('Gmail 萃取', { covered: '2026-10-20', through: '2026-10-20', total: 1, done: 1, bytes: 4125553212, done_bytes: 4125553212 }),
    it('Gemini 提問萃取', { covered: '2026-11-02', through: '2026-11-02', total: 1, done: 1, bytes: 1356177328, done_bytes: 1356177328 }),
    it('LINE 家族群與私訊匯出', { covered: '2026-12-09', through: '2026-12-09', bytes: 3092024, done_bytes: 3092024 }),
  ] };
}

// 12-24 o-2wnrwz：健康卡的「還能分析的庫存」（lib/pipelines.js stockView）。預設收合，點開看每一項剩多少、要多少額度、卡在哪
function stockRows(v) {
  if (!v) return [];
  const open = v.items.length > 0 && state.stockOpen === true;
  const row = h('button', { class: 'prow ' + v.tone, type: 'button', 'aria-expanded': open ? 'true' : 'false', disabled: v.items.length ? null : true,
    onclick: () => { state.stockOpen = !open; render(); } },
  h('span', { class: 'pdot ' + v.tone, 'aria-hidden': 'true' }),
  h('span', { class: 'ptext' }, h('span', { class: 'pt', text: v.title }), h('span', { class: 'ps', text: v.sub })),
  v.items.length ? h('span', { class: 'pchev', 'aria-hidden': 'true', text: open ? '⌄' : '›' }) : null);
  if (!open) return [row];
  return [row, h('div', { class: 'plist' }, ...v.items.map((it) => {
    const s = stockItemView(it);
    return h('div', { class: 'pi' }, h('span', { class: 'pdot ' + s.tone, 'aria-hidden': 'true' }),
      h('div', { class: 'pbody' },
        h('div', { class: 'pn', text: it.name }),
        h('div', { class: 'pd' + (s.tone === 'warn' ? ' warnt' : ''), text: s.status }),
        h('div', { class: 'pd', text: s.left }),
        h('div', { class: 'pd', text: [s.cost, s.counted].filter(Boolean).join('・') })));
  })), h('div', { class: 'hint pfoot', text: '照順序由上往下做。綠＝能跑或在跑　橘＝等你　灰＝還沒到時候' })];
}

// 12-12 o-84dr28：健康卡的「新資料檢查」一行（lib/pipelines.js）。全綠收合、有狀況變紅自動展開；點那一行切換展開
function pipelineRows(v) {
  const open = v.items.length > 0 && pipelineOpen(v, state.pipeOpen);
  const row = h('button', { class: 'prow ' + v.tone, type: 'button', 'aria-expanded': open ? 'true' : 'false', disabled: v.items.length ? null : true,
    onclick: () => { state.pipeOpen = !open; render(); } },
  h('span', { class: 'pdot ' + v.tone, 'aria-hidden': 'true' }),
  h('span', { class: 'ptext' }, h('span', { class: 'pt', text: v.title }), h('span', { class: 'ps', text: v.sub })),
  v.items.length ? h('span', { class: 'pchev', 'aria-hidden': 'true', text: open ? '⌄' : '›' }) : null);
  if (!open) return [row];
  const list = h('div', { class: 'plist' }, ...v.items.map((it) => {
    const iv = pipelineItemView(it);
    return h('div', { class: 'pi' }, h('span', { class: 'pdot ' + iv.tone, 'aria-hidden': 'true' }),
      h('div', { class: 'pbody' },
        h('div', { class: 'pn', text: it.name }),
        h('div', { class: 'pd' + (iv.tone === 'bad' ? ' badt' : iv.tone === 'warn' ? ' warnt' : ''), text: iv.status }),
        iv.pct != null ? h('div', { class: 'pbar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(iv.pct), 'aria-label': it.name + ' 萃取比例' }, pfillOf(iv.pct)) : null,
        h('div', { class: 'pd' + (iv.pct == null ? ' pna' : ''), text: iv.amount }),
        h('div', { class: 'pd', text: iv.dates })));
  }));
  return [row, list, h('div', { class: 'hint pfoot', text: '紅＝資料到了沒分析　橘＝該到沒到　綠＝正常　灰＝量不到；一批＝一次匯出' })];
}

function viewHealth(p) {
  const wrap = h('div');
  wrap.append(healthCard());
  wrap.append(hubCard());
  wrap.append(quotaCard(p, 'Agent 額度'));
  return wrap;
}

// P74：診斷頁的「對話資料來源」：現在用哪一種、有沒有退回舊版與原因、略過了幾則壞資料、電腦端記到的壞檔
function hubCard() {
  const d = state.hubDiagNow;
  const card = h('section', { class: 'card' }, h('h2', { text: '對話資料來源' }));
  if (!d) { card.append(h('p', { class: 'hint', text: '還沒讀過（按一次重新整理）。' })); return card; }
  if (cloud.fallbacks.length) card.append(h('div', { class: 'hint', text: '雲端讀寫失敗已退回 GitHub（最近 ' + cloud.fallbacks.length + ' 筆）' }),
    ...cloud.fallbacks.map((f) => h('div', { class: 'hint', text: hhmm(f.at) + '｜' + f.name + '｜' + f.reason })));
  const eff = effectiveSource(d.local, d.remote);
  card.append(h('div', { class: 'jstatus' + (d.fallback ? ' warn' : ''), text: d.source === 'json' ? (d.stale ? '⚠ 這次讀不到新版，先顯示上次的對話' : '✅ 現在用新版（結構化資料）') : d.fallback ? '⚠ 想用新版，但退回舊版（Live.md）' : '現在用舊版（Live.md）' }));
  if (d.fallback) card.append(h('div', { class: 'hint', text: '原因：' + fallbackText(d.fallback) + (d.fallbackDetail ? '（' + d.fallbackDetail + '）' : '') + (d.stale ? '。留言照樣送到電腦，電腦重新發佈後會自動更新。' : '。留言照舊寫進 Live.md，電腦那邊的資料恢復後會自動換回來。') }));
  if (eff === 'live' && !d.fallback) card.append(h('div', { class: 'hint', text: d.remote === 'live' ? '電腦那邊要求用舊版。' : '這支手機的設定選了舊版。' }));
  if (d.remoteBad) card.append(h('div', { class: 'hint', text: '電腦的切換設定檔壞了，已忽略：' + d.remoteBad }));
  card.append(h('div', { class: 'hint', text: d.source === 'json' ? '電腦最後發佈 ' + (d.viewAt ? mmddhhmm(Date.parse(d.viewAt)) : '—') + (d.history ? '｜較早的對話還有 ' + d.history + ' 則' : '') : '本機設定：' + (d.local === 'live' ? '舊版' : '新版') }));
  if (d.bad) card.append(h('div', { class: 'jstatus warn', text: '⚠ 略過了 ' + d.bad + ' 則格式壞掉的資料（其他照常顯示）' }));
  if (d.viewErrors && d.viewErrors.length) {
    card.append(h('div', { class: 'qstate', text: '電腦端記到 ' + d.viewErrors.length + ' 筆壞檔' }));
    for (const e of d.viewErrors) card.append(h('div', { class: 'hint', text: e.id + '｜' + e.reason }));
  }
  if (d.fallbacks && d.fallbacks.length) card.append(h('div', { class: 'hint', text: '這次開 App 以來退回過 ' + d.fallbacks.length + ' 次（最近：' + fallbackText(d.fallbacks[d.fallbacks.length - 1].reason) + '）' }));
  return card;
}

// ---------- 鎖定畫面 ----------
function viewLock() {
  const pin = h('input', { type: 'password', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '6', autocomplete: 'off', 'aria-label': 'PIN' });
  const status = h('div', { class: 'hint' });
  const go = async () => {
    const r = await vault.unlock(pin.value.trim());
    if (r.ok) {
      state.token = r.token; state.locked = false;
      state.client = makeClient(state.cfg, state.token);
      await applyPairing(); // 開 PIN：解鎖後才解得開配對金鑰；剛掃的配對碼這時才存
      const cache = await loadCache(); // 開 PIN：解鎖後才解得開加密快取
      if (cache && cache.live) state.data = cache;
      const hadRef = !!state.pendingRef;
      if (state.wantTab) { state.tab = state.wantTab; state.wantTab = ''; setTab(state.tab); } else render(); // 解鎖後才套用網址或通知指定的分頁。
      if (state.tab === 'chat' && !hadRef) scrollBottom();
      refresh(true).then(() => { if (state.tab === 'chat' && !hadRef) scrollBottom(); }).catch(() => {});
      syncPushOnStart().catch(() => {}); // P70：解鎖後才有 client，這時才讀得到 push_status
      try { sendDiag('open').catch(() => {}); } catch (e) { /* 診斷不能影響解鎖 */ } // 解鎖成功後才有 client，這時才寫得出去
    } else if (r.wiped) {
      localStorage.removeItem(CACHE_KEY); clearCache(localStorage); // 跟「忘記 PIN」一樣連快取一起清（明文與加密版），不然錯 5 次再重整就能看到快取
      state.cfg = { ...state.cfg, token: '', pin: false }; saveCfg(state.cfg);
      state.locked = false; state.tab = 'settings'; state.data = null;
      toast('PIN 錯太多次，token 已清除，請重新設定', true);
      render();
    } else {
      pin.value = '';
      status.textContent = r.invalid ? 'PIN 是 4～6 位數字' : 'PIN 不對，還剩 ' + r.left + ' 次（錯 ' + MAX_FAILS + ' 次會清除 token）';
    }
  };
  pin.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  return h('section', { class: 'card lock' },
    h('div', { class: 'sos-phones' }, h('a', { class: 'sos-action', href: 'tel:110', text: '打 110' }), h('a', { class: 'sos-action', href: 'tel:119', text: '打 119' })),
    h('h2', { text: '請輸入 PIN' }), pin,
    h('div', { class: 'actions' }, h('button', { class: 'btn wide', type: 'button', text: '解鎖', onclick: go })),
    status,
    h('div', { class: 'actions' }, h('button', {
      class: 'btn ghost wide', type: 'button', text: '忘記 PIN：清除 token 重新設定',
      onclick: () => {
        if (!confirm('會清除這支手機上存的加密 token 和快取，要重新輸入 token。確定嗎？')) return;
        vault.wipe(); clearCache(localStorage);
        state.cfg = { ...state.cfg, token: '', pin: false }; saveCfg(state.cfg);
        state.locked = false; state.tab = 'settings'; state.data = null;
        render();
      },
    })));
}

// ---------- 設定 ----------
// ---------- 通知（P62 M4b）：設定頁開關。按了才問權限、subscribe，再用 outbox 的 pushsub 把訂閱寫進 signal/push_sub.json ----------
const PUSH_EP_KEY = 'agent.pushEp'; // 最近一次登記過的 endpoint；App 啟動時若瀏覽器的訂閱換了，自動補登記
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const deviceLabel = () => deviceLabelOf(navigator.userAgent, new Date());
async function currentPushSub() {
  if (!pushSupported()) return null;
  try { const reg = await navigator.serviceWorker.ready; return await reg.pushManager.getSubscription(); } catch (e) { return null; }
}
function enqueuePushAdd(sub) {
  try {
    const rec = subscriptionRecord(sub, deviceLabel(), Date.now());
    enqueue('pushsub', { action: 'add', sub: rec });
    cloudSyncPush(sub).catch(() => {});
    try { ls.setItem(PUSH_EP_KEY, rec.endpoint); } catch (e) { /* 存不了就下次再補 */ }
  } catch (e) { toast('通知訂閱資料不完整：' + e.message, true); }
}
// 按錯復原（11-08 a-dh553q）：按選項、通過後等幾秒才送。0＝關（按了就送，跟以前一樣）
function undoHoldCard() {
  const cur = readHoldS(ls);
  const opt = (v) => h('button', { class: 'btn small' + (cur === v ? '' : ' ghost'), type: 'button', 'aria-pressed': cur === v ? 'true' : 'false', text: v ? v + ' 秒' : '關',
    onclick: () => { writeHoldS(ls, v); toast(v ? '已設定：按下後等 ' + v + ' 秒才送' : '已關閉：按了就馬上送'); render(); } });
  return h('section', { class: 'card' }, h('h2', { text: '按錯復原' }),
    h('div', { class: 'actions lay' }, ...UNDO_HOLD_CHOICES.map(opt)),
    h('div', { class: 'hint', text: '按選項或「通過」後，先等幾秒才送出；這段時間畫面下方可以按「復原」取消。自己打字的留言不受影響。' }));
}
// 12-17 Q518 A：權限簽章金鑰。產生後把指紋抄到電腦，用系統管理員跑 relay_sign.py pin --fp 指紋 --apply 登記一次
function relaySignCard() {
  const info = h('div', { class: 'hint', role: 'status', text: '讀取中…' });
  const btn = h('button', { class: 'btn small ghost', type: 'button', text: '產生金鑰' });
  const paint = (k) => {
    info.textContent = k ? '金鑰編號 ' + k.kid + '　指紋 ' + k.fp + '（電腦登記時要對這串）' : '還沒產生。沒有金鑰時，權限確認卡按「允許」電腦會當成拒絕。';
    btn.textContent = k ? '換一把新的' : '產生金鑰';
  };
  keyInfo({ store: relayKeys }).then(paint).catch(() => paint(null));
  btn.addEventListener('click', async () => {
    if (demo) { toast('示範模式不會產生金鑰'); return; }
    const had = await keyInfo({ store: relayKeys }).catch(() => null);
    if (had && !window.confirm('換新金鑰後，電腦要重新登記，舊的會失效。確定要換？')) return;
    try { const k = await createKey({ store: relayKeys }); paint(k); state.relaySign = relaySignDiag(k); sendDiag('relay-sign').catch(() => {}); toast('已產生；指紋 ' + k.fp); }
    catch { toast('這支手機的瀏覽器產生不了金鑰'); }
  });
  return h('section', { class: 'card' }, h('h2', { text: '權限簽章金鑰' }), info, h('div', { class: 'actions' }, btn),
    h('div', { class: 'hint', text: '電腦把權限確認轉到手機時，用這把金鑰證明是你在這支手機上按的。私鑰拿不出這支手機。' }));
}
function uploadToggleCard() {
  const cb = h('input', { type: 'checkbox', id: 'upload-on' });
  cb.checked = readUploadEnabled(ls);
  const info = h('div', { class: 'hint upload-status', role: 'status' });
  const paint = () => info.replaceChildren(...uploadStatusLines(uploadToggleStatus(ls, cloud.snapshot)).map((t) => h('div', { text: t })));
  paint();
  cb.addEventListener('change', () => {
    writeUploadEnabled(ls, cb.checked);
    paint();
    updateUploadComposer($('chatbar')); // 立即重算聊天列的選圖入口，不用重開 App
    toast(cb.checked ? '已開啟傳圖片（測試中）' : '已關閉傳圖片');
  });
  return h('section', { class: 'card' }, h('h2', { text: '傳圖片給電腦（測試中）' }),
    h('div', { class: 'togglerow' }, cb, h('label', { for: 'upload-on', text: '傳圖片給電腦（測試中）' })),
    info);
}
// P74：對話資料來源。新版＝電腦整理好的對話檔（結構化 JSON）；舊版＝Live.md。遠端 config 或這裡任一邊選舊版就用舊版，下次重新整理生效
function chatSourceCard() {
  const cur = hubLocal();
  const opt = (v, label) => h('button', { class: 'btn small' + (cur === v ? '' : ' ghost'), type: 'button', 'aria-pressed': cur === v ? 'true' : 'false', text: label, onclick: () => { setHubLocal(v); toast('已設定，下次重新整理生效'); render(); } });
  return h('section', { class: 'card' }, h('h2', { text: '對話讀取方式' }),
    h('div', { class: 'actions' }, opt('json', '新版（建議）'), opt('live', '舊版（Live.md）')),
    h('div', { class: 'hint', text: '平常用新版，讀不到會自動退回舊版；對話怪怪的才需要手動切。改完下拉重新整理生效。' }));
}
function notifyCard() {
  const cb = h('input', { type: 'checkbox', id: 'push-on' });
  const hint = h('div', { class: 'hint' });
  const show = (st) => { cb.checked = st === 'on'; cb.disabled = st === 'unsupported' || (st === 'denied'); hint.textContent = PUSH_STATUS_TEXT[st]; };
  const supported = pushSupported();
  show(demo ? (params.get('push') === 'on' ? 'on' : 'off') : pushStatus({ supported, permission: 'default', subscribed: false }));
  if (!demo && supported) {
    currentPushSub().then((sub) => show(pushStatus({ supported, permission: Notification.permission, subscribed: !!sub })));
  }
  cb.addEventListener('change', async () => {
    if (demo) { toast('示範模式不會訂閱通知'); show('off'); return; }
    if (!supported) { show('unsupported'); return; }
    if (cb.checked) {
      let perm;
      try { perm = await Notification.requestPermission(); } catch (e) { perm = 'denied'; }
      if (perm !== 'granted') { show(perm === 'denied' ? 'denied' : 'off'); return; }
      try {
        const reg = await navigator.serviceWorker.ready;
        await resubscribeAndEnqueue(reg); // P70：先 unsubscribe 舊的再重新訂閱，舊的請電腦拿掉
        state.push = { ...state.push, enabled: true, permission: 'granted', hasSub: true, disabledByPc: false, health: 'ok' };
        show('on');
      } catch (e) {
        show('off');
        const m = e && e.message ? e.message : String(e);
        // delta QC 建議 1：舊訂閱取消不掉時，再按一次也一樣，給白話的下一步
        toast(m === 'resubscribe_same' ? '舊的通知訂閱取消不掉：請到 Chrome 這個網站的設定把「通知」重設後再開一次' : '訂閱通知失敗：' + m, true);
      }
    } else {
      const sub = await currentPushSub();
      if (sub) {
        const ep = sub.endpoint;
        try { await sub.unsubscribe(); } catch (e) { /* 取消不了也照樣請電腦拿掉這筆 */ }
        enqueue('pushsub', { action: 'remove', endpoint: ep });
        try { await cloudSource()?.pushUnsubscribe(ep); ls.removeItem(CLOUD_PUSH_KEY); } catch { /* 不影響既有取消 */ }
        try { ls.removeItem(PUSH_EP_KEY); } catch (e) { /* ignore */ }
      }
      state.push = { ...state.push, enabled: false, health: 'ok' };
      show('off');
    }
  });
  return h('section', { class: 'card' },
    h('h2', { text: '通知' }),
    h('div', { class: 'togglerow' }, cb, h('label', { for: 'push-on', text: '嘿嘿有事時通知這支手機' })),
    hint,
    h('div', { class: 'hint', text: '通知只是一句固定短句，不含對話內容。收不到的話，手機的 Chrome 通知權限也要打開。' }));
}

// P70：先 unsubscribe（有的話）再 subscribe，然後把新的加進、舊的移出 signal/push_sub.json（outbox 的 pushsub，重送不重複）
async function resubscribeAndEnqueue(reg) {
  let last = '';
  try { last = ls.getItem(PUSH_EP_KEY) || ''; } catch (e) { /* ignore */ }
  const { sub, oldEp } = await resubscribe(reg, last); // 拿回同一筆死掉的訂閱會丟錯（QC 建議 2）
  const rec = subscriptionRecord(sub, deviceLabel(), Date.now());
  for (const op of pushOpsAfterResubscribe(oldEp, rec)) enqueue('pushsub', op);
  cloudSyncPush(sub).catch(() => {});
  try { ls.setItem(PUSH_EP_KEY, rec.endpoint); } catch (e) { /* 存不了就下次再補 */ }
  return sub;
}

// P70 通知失效時首頁那一行：點了跳設定頁
function pushBanner() {
  if (demo ? params.get('pushbroken') !== '1' : !showPushBanner({ health: state.push.health, repairResult: state.push.lastRepairResult })) return null;
  return h('button', { class: 'banner warn', id: 'push-broken', type: 'button', text: PUSH_BROKEN_TEXT, onclick: () => setTab('settings') });
}

// App 開啟、解鎖後：通知設定開著（agent.pushEp 有值＝這支手機登記過）時檢查一次。
// 失效＝沒有訂閱、權限不是 granted、或電腦把這筆（endpoint＋auth 的 hash）標成停用 → 權限在就自動重新訂閱（每次開 App 最多一次、失敗不重試），權限沒了就在首頁顯示一行
// 12-24 t-wcv2og：App 一直開著時，切回前景也重查（recheck）：正常時 10 分鐘最多查一次，已知失效時每次切回都查（重開通知後提示馬上收掉）；狀態沒變不重畫、不回報
// 沒有改 sw.js 的 pushsubscriptionchange：SW 拿不到 token、寫不了 GitHub，只能留旗標再由頁面處理；頁面每次開啟本來就比對 getSubscription，等價且少一個 SW 改動
const PUSH_RECHECK_MS = 10 * 60000;
let pushChecked = false, pushBusy = false, pushRepaired = false, pushCheckedAt = 0;
async function syncPushOnStart(recheck = false) {
  if (demo || pushBusy || !pushSupported() || pushChecked !== recheck) return; // 第一次由啟動或解鎖負責，之後才輪到重查
  if (recheck && (state.tab === 'settings' || (state.push.health === 'ok' && Date.now() - pushCheckedAt < PUSH_RECHECK_MS))) return; // 設定頁可能正在開關通知，不插手
  pushChecked = true; pushBusy = true; pushCheckedAt = Date.now();
  try { await checkPush(recheck); } finally { pushBusy = false; }
}
async function checkPush(recheck) {
  const before = JSON.stringify([state.push.permission, state.push.health]);
  let last = '';
  try { last = ls.getItem(PUSH_EP_KEY) || ''; } catch (e) { /* ignore */ }
  const perm = Notification.permission;
  const sub = await currentPushSub();
  const enabled = !!last || (perm === 'granted' && !!sub);
  if (!enabled) { state.push = { ...state.push, enabled: false, permission: perm, hasSub: !!sub, health: 'ok' }; if (recheck && before !== JSON.stringify([perm, 'ok'])) render(); return; }
  let disabledByPc = false;
  try {
    if (sub && state.client && state.client.getSignalFile) {
      const st = parsePushStatus((await state.client.getSignalFile(PUSH_STATUS_PATH)).text);
      const j = sub.toJSON ? sub.toJSON() : {};
      const [eh, ah] = [await hashHex16(sub.endpoint), await hashHex16((j.keys || {}).auth)];
      disabledByPc = isDisabled(st, eh, ah);
    }
  } catch (e) { if (recheck) disabledByPc = !!state.push.disabledByPc; /* 讀不到狀態檔：第一次當作沒被停用；重查時沿用上次的，提示不能因為離線就收掉 */ }
  if (recheck && state.tab === 'settings') { pushCheckedAt = 0; return; } // 等網路時他切到設定頁（可能正在關通知）：放棄這輪，不要又幫他打開
  let rep = { at: 0, result: null };
  try { rep = JSON.parse(ls.getItem(PUSH_REPAIR_KEY)) || rep; } catch (e) { /* ignore */ }
  let health = pushHealth({ enabled, supported: true, permission: perm, hasSub: !!sub, disabledByPc });
  if (health === 'repair' && pushRepaired) health = 'broken'; // 這次開 App 已經自動修過一次又壞：不再重訂，直接顯示提示
  state.push = { enabled, permission: perm, hasSub: !!sub, disabledByPc, health, lastRepairAt: rep.at || 0, lastRepairResult: rep.result || null };
  if (health === 'ok') {
    if (sub && last !== sub.endpoint) enqueuePushAdd(sub); // 舊行為：訂閱 endpoint 換過（例如被系統換掉）就補登記
    if (!recheck || before !== JSON.stringify([perm, health])) render();
    return;
  }
  if (health === 'repair') {
    pushRepaired = true;
    let result = 'ok';
    try { await resubscribeAndEnqueue(await navigator.serviceWorker.ready); } catch (e) { result = 'failed'; }
    const at = Date.now();
    try { ls.setItem(PUSH_REPAIR_KEY, JSON.stringify({ at, result })); } catch (e) { /* ignore */ }
    const sub2 = result === 'ok' ? await currentPushSub() : sub;
    state.push = { ...state.push, hasSub: !!sub2, disabledByPc: result === 'ok' ? false : disabledByPc, lastRepairAt: at, lastRepairResult: result, health: result === 'ok' ? 'ok' : 'repair' };
    if (result === 'ok') toast('通知失效了，已自動重新訂閱');
  } else if (recheck && before === JSON.stringify([perm, health])) return;
  render();
  try { sendDiag('push').catch(() => {}); } catch (e) { /* 診斷不能影響本業 */ }
}

// P74 掃碼配對狀態：配對金鑰存這台手機，不經過 GitHub；解除後退回 signal 金鑰或 GitHub
function cloudPairCard() {
  const p = pairedCfg;
  return h('section', { class: 'card' },
    h('h2', { text: '雲端配對' }),
    h('p', { class: 'hint', text: '配對後，對話和狀態走比較快的雲端線路；沒配對就只走 GitHub，比較慢但一樣能用。' }),
    h('p', { class: 'hint', text: p
      ? '已配對（金鑰 ' + p.kid + '，' + mmddhhmm(p.expiresAt) + ' 到期；電腦開著時會自動續期）。金鑰只存在這台手機。'
      : (pendingPair ? '剛掃到配對碼，解鎖後就會存好。' : '還沒配對。請電腦產生配對 QR code，用手機相機掃。') }),
    p ? h('button', { class: 'btn', type: 'button', text: '解除配對', onclick: async () => {
      if (!confirm('解除後，這台手機改回用電腦發到 GitHub 的金鑰（沒有就只走 GitHub）。要重新配對得回電腦掃碼。確定嗎？')) return;
      await unpair(); toast('已解除雲端配對'); render();
    } }) : null,
    workerPairLine());
}
// P74 P3a：雲端值班金鑰（電腦離線時主機可以接一般交辦；工作留言一律不給主機）
function workerPairLine() {
  const w = workerPack;
  const expired = w && !(nowMs() < w.expiresAt);
  return h('div', {},
    h('p', { class: 'hint', text: '雲端值班・' + workerOnlineText(cloud.snapshot) }),
    h('p', { class: 'hint', text: w
      ? (expired ? '雲端值班金鑰 ' + w.worker_kid + ' 已過期，交辦只等電腦；請在電腦重新產生雲端值班金鑰 QR 再掃一次。'
        : '雲端值班：已設定（金鑰 ' + w.worker_kid + '，' + mmddhhmm(w.expiresAt) + ' 到期）。電腦離線時，一般交辦雲端可以先回；按 🖥️ 交給電腦的留言（含工作留言）只給電腦。')
      : (pendingWorkerPack ? '剛掃到雲端值班金鑰碼，解鎖後就會存好。' : '雲端值班：沒有設定（交辦都等電腦）。') }),
    w && !demo ? h('button', { class: 'btn', type: 'button', text: '移除雲端值班金鑰', onclick: async () => {
      if (!confirm('移除後，交辦只等電腦，雲端的回覆也看不到。要恢復得回電腦掃碼。確定嗎？')) return;
      await unpairWorker(); toast('已移除雲端值班金鑰'); render();
    } }) : null);
}

function viewSettings() {
  const cfg = state.cfg || {};
  const repo = h('input', { type: 'text', placeholder: 'owner/repo', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  repo.value = cfg.repo || '';
  const branch = h('input', { type: 'text', placeholder: 'main', autocomplete: 'off', autocapitalize: 'off' });
  branch.value = cfg.branch || 'main';
  const prefix = h('input', { type: 'text', placeholder: '（檔案在 repo 根目錄就留空）', autocomplete: 'off', autocapitalize: 'off' });
  prefix.value = cfg.prefix || '';
  const hasToken = !!(cfg.token || cfg.pin);
  const token = h('input', { type: 'password', placeholder: hasToken ? '已儲存；留空表示不變' : 'github_pat_…', autocomplete: 'off' });
  // PIN 預設開啟：還沒設定過就預設打勾；已設定過就照目前狀態
  const pinOn = h('input', { type: 'checkbox', id: 'pin-on' });
  pinOn.checked = !!(cfg.pin || !cfg.token);
  const pin1 = h('input', { type: 'password', inputmode: 'numeric', maxlength: '6', placeholder: cfg.pin ? '要換 PIN 才填；不換留空' : '4～6 位數字', autocomplete: 'off', 'aria-label': 'PIN' });
  const pin2 = h('input', { type: 'password', inputmode: 'numeric', maxlength: '6', placeholder: '再輸入一次', autocomplete: 'off', 'aria-label': '再輸入一次 PIN' });
  const pinBox = h('div', {}, h('label', { text: 'PIN（4～6 位數字）' }), pin1, h('label', { text: '確認 PIN' }), pin2);
  pinBox.hidden = !pinOn.checked;
  pinOn.addEventListener('change', () => { pinBox.hidden = !pinOn.checked; });
  const status = h('div', { class: 'hint' });
  const wrap = h('div');
  if (demo) wrap.append(h('div', { class: 'banner', text: '示範模式：使用假資料，不會讀取或寫入任何 token。' }));
  // 11-28 設定頁整理（m-ff79v1x0「很亂、很多功能不好用到」）：上面只放常用的（報表、健康、通知、按錯復原），
  // 設好就不再碰的（連線、PIN、雲端配對、對話讀取方式、清除資料、版本；首頁版面選項 11-28 隨舊版面刪掉）收進最下面的「進階設定」；還沒連線時進階預設打開
  wrap.append(h('div', { class: 'morelist' }, h('button', { class: 'moreitem', type: 'button', id: 'set-reports', onclick: () => { rep.open = ''; setTab('reports'); } }, h('span', { class: 'ico' }, icon(document, 'chart')), h('span', {}, h('div', { class: 'moretitle', text: '報表（月報）' }), h('div', { class: 'hint', text: reportsSummary(rep.gen === state.gen ? rep.idx : null) })), h('span', { class: 'chev', 'aria-hidden': 'true', text: '›' })))); // 11-28：報表入口從選單搬來
  wrap.append(healthCard({ more: true })); // 11-28 a-lwt5va：健康狀態併進設定
  wrap.append(notifyCard());
  wrap.append(undoHoldCard());
  wrap.append(uploadToggleCard());
  const connected = demo || !!(cfg.repo && hasToken); // 示範模式當成已連線，畫面跟平常一樣進階收起
  const adv = h('details', { class: 'setadv', id: 'set-adv', open: state.setAdv == null ? !connected : state.setAdv },
    h('summary', {}, h('span', {}, h('div', { class: 'moretitle', text: '進階設定' }), h('div', { class: 'hint', text: '連線、PIN、雲端配對、清除資料。設好通常不用再動' }))));
  adv.addEventListener('toggle', () => { state.setAdv = adv.open; });
  wrap.append(adv);
  adv.append(relaySignCard());
  adv.append(h('section', { class: 'card' },
    h('h2', { text: '連線設定' }),
    h('div', { class: 'setstate' + (connected ? '' : ' warn'), text: connected ? '✅ 已連線' + (cfg.pin ? '，打開 App 要輸入 PIN' : '') : '⚠ 還沒設定：填好下面四格，按「儲存並測試」' }),
    h('label', { text: 'Repo（資料放在哪個 GitHub 倉庫，格式 owner/repo）' }), repo,
    h('label', { text: 'Branch（分支，通常是 main）' }), branch,
    h('label', { text: '路徑前綴（選填；資料檔在倉庫最外層就留空）' }), prefix,
    h('label', { text: 'GitHub token（手機讀寫資料用的通行碼）' }), token,
    h('div', { class: 'togglerow' }, pinOn, h('label', { for: 'pin-on', text: '打開 App 時要輸入 PIN' })),
    h('div', { class: 'hint', text: '建議打開：手機借人或遺失時，別人拿不到 token。草稿和還沒送出的留言不加密（開 PIN 也一樣）。' }),
    pinBox,
    h('div', { class: 'actions' },
      h('button', {
        class: 'btn', type: 'button', text: '儲存並測試',
        onclick: async () => {
          if (demo) { toast('示範模式不會儲存'); return; }
          const r = normalizeRepo(repo.value);
          const pre = normalizePrefix(prefix.value);
          const tk = token.value.trim() || state.token || cfg.token || '';
          if (!r) { status.textContent = 'Repo 要填「帳號/repo 名稱」，例如 octocat/hello-world（貼完整網址也可以）'; return; }
          if (pre === null) { status.textContent = '路徑前綴格式不對；檔案在 repo 最外層就留空'; return; }
          repo.value = r;
          if (!tk) { status.textContent = '請輸入 token'; return; }
          const wantPin = pinOn.checked;
          const newPin = pin1.value.trim();
          if (wantPin) {
            const needNew = !cfg.pin || token.value.trim() || newPin; // 沒設過、換 token、或填了新 PIN 都要有合格的 PIN
            if (needNew && !validPin(newPin)) { status.textContent = 'PIN 要是 4～6 位數字'; return; }
            if (needNew && newPin !== pin2.value.trim()) { status.textContent = '兩次輸入的 PIN 不一樣'; return; }
          }
          const next = { repo: r, branch: branch.value.trim() || 'main', token: '', prefix: pre, pin: wantPin };
          status.textContent = '測試中…';
          try {
            await makeClient(next, tk).getFile(FILES.live);
          } catch (e) { status.textContent = '測試失敗：' + errMsg(e); return; }
          if (wantPin) {
            if (!cfg.pin || token.value.trim() || newPin) await vault.enable(tk, newPin);
          } else {
            vault.wipe();
            next.token = tk;
          }
          saveCfg(next);
          cloudClear(); // 換連線設定時不沿用上一個 client 的雲端憑證
          if (pairedCfg) { const pk = wantPin ? vault.cacheKey() : null; if (!(await savePair(localStorage, pairedCfg, { pin: wantPin, key: pk }))) await unpair(); }
          if (workerPack) { const pk = wantPin ? vault.cacheKey() : null; if (!(await saveWorkerPack(localStorage, workerPack, { pin: wantPin, key: pk }))) await unpairWorker(); }
          state.cfg = next; state.token = tk; state.locked = false; state.client = makeClient(next, tk); state.tab = 'home';
          token.value = ''; pin1.value = ''; pin2.value = '';
          toast('已儲存');
          render();
          refresh(true);
        },
      })),
    status,
    h('details', { class: 'guide steps' },
      h('summary', { text: '怎麼建立 token（第一次設定才需要）' }),
      h('ol', {},
        h('li', { text: '在電腦或手機瀏覽器登入 GitHub，到 Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token。' }),
        h('li', { text: 'Repository access 選「Only select repositories」，只勾這一個 repo。' }),
        h('li', { text: 'Permissions → Repository permissions，只開 Contents: Read and write（Metadata 會自動是唯讀）。其他都不要開。' }),
        h('li', { text: '設定到期日（建議 90 天內），按 Generate token，複製以 github_pat_ 開頭的字串貼到上面。' }),
        h('li', { text: 'token 存在這台手機的瀏覽器裡（localStorage）；打開 PIN 時存的是加密後的內容，解開的 token 只放在記憶體。同一個 github.io 網域底下的其他網頁，理論上讀得到儲存的內容，所以 token 只授權這一個 repo、只開 Contents、到期日自己設定（建議 90 天）；手機遺失時，到 GitHub 撤銷這個 token。' })))));
  if (!demo || params.has('presence')) adv.append(cloudPairCard());
  adv.append(chatSourceCard());
  adv.append(h('section', { class: 'card' },
    h('h2', { text: '重設這支手機' }),
    h('div', { class: 'hint', text: '換手機、借人或 App 出問題時才用。只刪這支手機上的東西，電腦和 GitHub 上的資料不受影響；刪完要重新填連線設定。' }),
    h('div', { class: 'actions' },
      h('button', {
        class: 'btn danger', type: 'button', text: '清除這台手機的資料',
        onclick: async () => {
          if (demo) return;
          const pendN = state.ob.filter((x) => x.state !== 'sent').length;
          if (!confirm('會清除這支手機上存的 token、設定、快取、草稿、任務編號、送出紀錄和寫入紀錄' + (pendN ? '（還沒送出的 ' + pendN + ' 件也會一起刪掉，不會再送）' : '') + '。確定嗎？')) return;
          localStorage.removeItem(CFG_KEY); clearCache(localStorage); vault.wipe(); unpair();
          cloudClear(); ls.removeItem(CLOUD_PUSH_KEY); ls.removeItem(SEEN_KEY); ls.removeItem(CHAT_SEEN_KEY); chatSeen.set = null; ls.removeItem(CHIPS_KEY); seenMap = null;
          state.gen++; state.cfg = null; state.client = null; state.data = null; state.token = '';
          clearAllDrafts(); clearLocalState(ls); // 草稿（agent.draft.*）、T 編號、已接受、最近專案都一起清
          dropOb(state.ob.map((x) => x.id)); state.obUnsaved = false;
          state.ob = []; state.obRev++; state.mopen = null; state.mfilter = 'all'; // 寫入紀錄（agent.outbox）已由 clearLocalState 清掉
          p72LabelMap = null; state.p72 = { typing: null, sets: new Set() }; state.sent = []; state.sel = {}; state.jsent = {}; state.tnum = { next: 1, map: {} }; state.accepted = new Set(); state.keepQ = new Set(); state.recentP = []; state.promoteReq = {}; state.pf = null; state.chatCtx = null; state.quoteRef = null; state.tf = { ...TF_RESET };
          taskMemo = { sig: '', val: null };
          await pushKeyWrite;
          render();
        },
      }))));
  // 版本號原本只在「更多」頁，11-28 右上角改成直接進設定後就看不到了：放在進階最下面，跟電腦端對版本用
  const ver = h('div', { class: 'hint appver', text: 'App 版本：讀取中…' });
  adv.append(ver);
  appVersion().then((v) => { ver.textContent = 'App 版本：' + v; });
  return wrap;
}

// ---------- 下拉重新整理 ----------
function initPullToRefresh() {
  const ptr = $('ptr');
  const TRIGGER = 56;
  let y0 = null;
  let pull = 0;
  const reset = () => { y0 = null; pull = 0; ptr.className = 'ptr'; ptr.hidden = true; };
  window.addEventListener('touchstart', (e) => {
    const t = e.target;
    // 新版首頁不下拉（使用者 11-07 m-1y99p2d1：左右滑看板很容易誤觸）；⟳、推播、回前景照舊更新
    const skip = (fiveOn() && state.tab === 'home') || (t.closest && t.closest('textarea, input, select, .chips'));
    y0 = (window.scrollY <= 0 && e.touches.length === 1 && !skip && !state.locked) ? e.touches[0].clientY : null;
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    const dy = e.touches[0].clientY - y0;
    if (dy <= 0 || window.scrollY > 0) { if (pull) reset(); return; }
    pull = Math.min(dy * 0.5, 90);
    ptr.hidden = false;
    ptr.className = 'ptr show';
    ptr.textContent = pull >= TRIGGER ? '放開重新整理' : '下拉重新整理';
  }, { passive: true });
  window.addEventListener('touchend', () => {
    const go = pull >= TRIGGER;
    reset();
    if (go) { refresh(false); checkAppUpdate(); }
  }, { passive: true });
  window.addEventListener('touchcancel', reset, { passive: true });
}

// ---------- 啟動 ----------
function setTab(tab) {
  if (tab === 'home' && state.tab !== 'home' && state.tab !== 'review') { kanbanColumn = null; kanbanReturnTop = null; } // 11-10 大查核：從卡片裡的文件按「回去」要回到原本那一欄（原本一律跳回等我／在跑）；從別頁回首頁照舊
  if (tab === 'chat' && state.tab !== 'chat') state.chatShow = 0; // P74 介面改進 B：每次進聊天頁都從最近 30 串開始
  if (!Object.prototype.hasOwnProperty.call(TITLES, tab)) tab = 'home'; // 不認得的分頁不能白屏
  if (tab === 'notices' && !fiveOn()) tab = 'chat'; // 通知頁只在五欄版存在
  if (tab === 'tasks' && kanbanOn()) tab = 'home'; // m-vebeix39：看板版沒有任務頁，所有入口（深層連結、我寫過的、通知、舊書籤）改去提醒或首頁
  if (!demo) setTimeout(schedulePoll, 0); // 換分頁：輪詢間隔跟著變（聊天頁快、其他頁 60 秒）
  if (mainTabs().includes(tab)) state.lastMain = tab;
  // 從「更多」進去的次要頁，返回回到更多；其他來源照舊回到最後一個主要頁
  if (mainTabs().includes(tab) || tab === 'more') state.backTo = '';
  else if (state.tab === 'more' && MORE_PAGES.includes(tab)) state.backTo = 'more';
  if (tab === 'record' && state.tab === 'record' && mainTabs().includes(tab)) rui.backToList(state.rtab); // 在紀錄頁再點一次底部「紀錄」＝目前分頁回到清單
  if (tab !== 'home') state.remAll = false; // 離開首頁就收回「還有 N 件」，下次回來從預設 4 列開始
  if (tab !== 'chat') state.newReply = false; // A7：離開對話頁就清掉「↓ 新回覆」；回來時 setTab 會直接捲到底
  if (tab === 'chat' && state.tab !== 'chat') state.chatReplyCount = undefined;
  state.tab = tab;
  if (tab !== 'review') docs.current = '';
  render();
  window.scrollTo(0, tab === 'chat' ? document.body.scrollHeight : 0);
  if (tab === 'chat') { scrollBottom(); if (!demo) cloudTick().catch(() => {}); }
}

async function init() {
  for (const b of document.querySelectorAll('#tabs button')) b.addEventListener('click', () => setTab(b.dataset.tab));
  $('btn-refresh').addEventListener('click', () => { refresh(false); checkAppUpdate(); });
  $('btn-more').addEventListener('click', () => setTab('settings')); // 11-28 m-e2qobenr：右上角齒輪直接開設定（報表入口在設定頁最上面）
  initRemoteChip();
  initChatTools();
  $('btn-back').addEventListener('click', () => setTab(state.backTo || state.lastMain || 'home'));
  useStorage(ls); // 草稿存這台手機（示範模式只放記憶體）
  state.tnum = loadTnum(ls); state.accepted = loadAccepted(ls); state.recentP = loadRecentP(ls); state.promoteReq = loadPromoteReq(ls);
  state.sent = loadSent(ls);
  state.ob = loadOutbox(ls); // 上次沒送完的寫入（送到一半被關掉的回到排隊）；有 client 之後的 refresh 會自動重送
  // 中央按鈕的名稱與圖示只在 lib/brand.js 設定（用 textContent，CSP 不受影響）
  const cbtn = document.querySelector('#tabs button.center');
  const cico = cbtn.querySelector('.cico');
  const cimg = h('img', { class: 'cimg', src: AGENT_ICON_IMG, alt: '', draggable: 'false' });
  cimg.addEventListener('error', () => { cimg.remove(); cico.prepend(AGENT_ICON); }, { once: true }); // 圖片載不到退回 emoji
  cico.append(cimg);
  cbtn.querySelector('.lbl').textContent = AGENT_NAME;
  cbtn.setAttribute('aria-label', '開啟' + AGENT_NAME);
  initPullToRefresh();
  // A7：使用者自己捲到底就收掉「↓ 新回覆」（被動監聽，只在對話頁才動作）
  window.addEventListener('scroll', () => {
    if (state.tab !== 'chat' || !state.newReply || !nearBottom()) return;
    state.newReply = false;
    const pill = document.querySelector('.newpill');
    if (pill) pill.remove();
    fitChatBar();
  }, { passive: true });

  if (demo) {
    let d;
    try { d = await import('./demo/demo-data.js'); } catch (e) {
      $('view').textContent = '示範資料不在這個版本';
      return;
    }
    const t0 = new Date();
    // ?recbulk=N：電影、動漫各多補 N 筆假紀錄（截圖與量測清單密度用；只在示範模式、只讀 demo/ 裡的假資料產生器）
    const nBulk = Math.min(200, Math.max(0, Number(params.get('recbulk')) || 0));
    if (nBulk && d.records) { try { d = { ...d, records: (await import('./demo/bulk.js')).withBulk(d.records, nBulk) }; } catch (e) { /* 沒有產生器就用原本的假資料 */ } }
    const today = t0.getFullYear() + '-' + String(t0.getMonth() + 1).padStart(2, '0') + '-' + String(t0.getDate()).padStart(2, '0');
    demoStore = {
      'Live.md': demoLive(d.live, t0), 'Questions.md': demoDates(d.questions, t0),
      // ?many=1：多加幾件逾期、今天、待驗收的假任務（截圖用，看提醒很多時首頁怎麼收）
      // ?due=1：多一件「今天到期」的假提醒（五欄版截圖用：通知頁的提醒、首頁「今天到期」入口）
      'Task.md': demoDates(demoTask((params.get('many') === '1' ? d.task.replace('## 任務\n\n', '## 任務\n\n' + d.manyTask) : d.task).replace(params.get('due') === '1' ? '## 任務\n\n' : '\u0000', '## 任務\n\n- [ ] [remind] {{TODAY}} 假提醒：繳假信用卡費\n'), t0), t0), 'Project.md': d.project, commits: demoCommits(d.commits, t0),
      [HEALTH_FILE]: JSON.stringify({ agent: 90, db: 88, kb: 99, heartbeat_at: today, scores_at: today, critical_red: [], pipelines: demoPipelines(today, params.get('pipes')) }),
      [STATE_FILE]: JSON.stringify(demoState(t0)),
      ...(params.get('noreports') === '1' ? {} : demoReports(t0)),
      ...(params.get('norecords') === '1' ? {} : demoRecords(d.records || {}, t0, params.get('recmode') === 'preview' ? 'preview' : 'live')),
    };
    // P71：?ws=fresh|stale|overdue|none|off|many，模擬電腦寫的 signal/work_status.json（預設沒有檔＝舊路徑）
    try {
      const wsMod = await import('./demo/work_status.js');
      const wsText = wsMod.demoWorkStatus(t0, params.get('ws') || 'none');
      if (wsText) demoStore[SOURCE.paths.work_status] = wsText;
      // P72：交辦情境的假留言（m- 編號對得上），讓「你說：…」找得到原話
      if (/^p72/.test(params.get('ws') || '')) demoStore['Live.md'] = demoStore['Live.md'].replace('\n## 📜', '\n' + wsMod.demoP72Live(t0) + '\n## 📜');
    } catch (e) { /* 沒有示範檔就當沒有 */ }
    if (/^p72/.test(params.get('ws') || '')) {
      // P72 驗收用：模擬電腦端換了一份 work_status（回答被收到、交辦結案…），並讀取本機送出紀錄
      window.__p72 = {
        setWs(obj) { demoStore[SOURCE.paths.work_status] = JSON.stringify(obj); return refresh(); },
        getWs() { return JSON.parse(demoStore[SOURCE.paths.work_status]); },
        ob() { return JSON.parse(JSON.stringify(state.ob)); },
      };
    }
    if (params.get('seed') === 'chat') {
      const last = ['delivered', 'stalled'].includes(params.get('last')) ? params.get('last') : 'processing';
      const cs = demoChatSeed(t0, last);
      demoStore['Live.md'] = demoStore['Live.md'].replace('\n## 📜', '\n' + cs.lines + '\n\n## 📜');
      demoStore[SIGNAL_STATUS_FILE] = cs.status;
      state.ob = cs.items; state.noFlush = true;
      // 截圖腳本用：模擬電腦那邊多寫了一則回覆（只在這個示範情境存在）
      // P69 截圖／測試用：模擬快路徑收到回覆（只在這個示範情境存在）
      window.__p69 = { fast(id, text, at = '') { addFastReplies(fp.replies, [{ seq: fp.replies.size + 1, id, text, at }]); render(); } };
      window.__p62 = { addReply() { state.data = { ...state.data, live: state.data.live.replace('\n## 📜', '\n- ↳ 12:59 嘿嘿：新的假回覆（模擬）\n\n## 📜') }; render(); } };
    }
    // P74：?hub=json|bad|one|missing|livecfg 模擬電腦寫的 signal/hub/*.json（預設沒有檔＝退回 Live.md）。window.__hub 給截圖與驗收腳本看送出的 in/ 檔
    if (params.get('hub')) {
      try {
        const dh = (await import('./demo/hub.js')).demoHub(t0, params.get('hub'));
        if (dh) Object.assign(demoStore, dh.files);
      } catch (e) { /* 沒有示範檔就當沒有 */ }
    }
    window.__hub = { puts: () => JSON.parse(JSON.stringify(demoStore.__hubPuts || [])), ob: () => JSON.parse(JSON.stringify(state.ob)), diag: () => JSON.parse(JSON.stringify(state.hubDiagNow)), mode: () => state.data && state.data.hubMode, setFile(path, text) { demoStore[path] = text; }, refresh: () => refresh(true, true) }; // 截圖與驗收腳本模擬「電腦換了檔」
    if (params.get('seed') === 'remote') {
      const rs = demoRemoteSeed(t0, params.get('ro') || 'idle');
      demoStore[SIGNAL_STATUS_FILE] = rs.status;
      state.ob = rs.items; state.noFlush = true;
    }
    if (params.get('seed') === 'workq' && Array.isArray(window.__p74SeedOb)) { state.ob = window.__p74SeedOb; state.noFlush = true; } // 截圖用（P74 五欄版修正）：由測試腳本在載入前放進一份真的 processOutbox 跑完的佇列；不送出
    if (params.get('seed') === 'outbox') { state.ob = demoOutbox(t0).filter((x) => params.get('nofail') !== '1' || x.state !== 'failed'); state.noFlush = true; }
    cloud.snapshot = { host_usage: { v: 1, spent_usd: 12.34, budget_usd: 100, calls: 321,
      period_start: new Date(t0.getFullYear(), t0.getMonth(), 1).toISOString(),
      period_end: new Date(t0.getFullYear(), t0.getMonth() + 1, 1).toISOString(), updated_at: t0.toISOString() } };
    // P74：只有 demo 使用這份公開假快照；不建立來源、不讀儲存空間、不呼叫 API。
    if (d.presenceDemo && ['remote', 'cloud', 'offline'].includes(params.get('presence'))) {
      const mode = params.get('presence');
      cloud.snapshot = { ...cloud.snapshot, ...d.presenceDemo[mode] };
      workerPack = { expiresAt: t0.getTime() + 86400000, worker_kid: 'demo' };
      demoStore[SIGNAL_STATUS_FILE] = JSON.stringify({ version: 1, remote: { on: mode === 'remote' }, msgs: {} });
      addCloudReplies(cloud.replies, [{ ...d.presenceDemo.reply, at: t0.toISOString() }]);
      // P74 M5 截圖用：&hostmode=agent 模擬主機自報 A+（caps 含 ctx）
      if (params.get('hostmode') === 'agent') cloud.snapshot = { ...cloud.snapshot, host: { ...cloud.snapshot.host, cloud_worker: { ...cloud.snapshot.host.cloud_worker, mode: 'agent', caps: ['ctx'] } } };
    }
    // P74 M2 截圖用：&ordersmore=N 模擬交辦被上限切掉 N 件
    if (/^\d{1,3}$/.test(params.get('ordersmore') || '') && demoStore[SOURCE.paths.work_status]) {
      try { demoStore[SOURCE.paths.work_status] = JSON.stringify({ ...JSON.parse(demoStore[SOURCE.paths.work_status]), orders_more: Number(params.get('ordersmore')) }); } catch { /* 假資料壞了就不加 */ }
    }
  }
  state.cfg = loadCfg();
  restoreProblemRef();
  // 網址 ?tab=：只收白名單的值，讀完立刻用 replaceState 拿掉（重新整理才不會一直跳回去）
  let wantTab = tabFromParam(params.get('tab'));
  if (wantTab === 'home' && /^j-[a-z0-9]{6}$/.test(params.get('job') || '')) state.pendingJob = params.get('job'); // 點推播開的：首頁卡展開那一項
  if (PUSH_REF_RE.test(params.get('ref') || '')) { state.pendingRef = params.get('ref'); wantTab = state.pendingRef.startsWith('m-') ? 'chat' : 'home'; } // P74：點推播冷啟動，跳到那則留言／交辦
  wantTab = routePushTab(wantTab, state.pendingJob); // P74：五欄版的工作通知去通知頁；關著時通知頁改回嘿嘿
  if (wantTab === 'notices') state.pendingJob = '';
  if (wantTab === 'tasks' && kanbanOn()) wantTab = 'home'; // m-vebeix39：舊書籤、深層連結 ?tab=tasks 在看板版改去首頁
  const notificationPushAt = fiveOn() ? validPushAt(params.get('pushAt')) : null;
  const hashDoc = docFromHash(location.hash); // 文件連結 #doc=：記下來，讀到索引後打開；網址片段立刻清掉
  if (hashDoc) { docs.pending = hashDoc; history.replaceState(null, '', location.pathname + location.search); }
  if (params.has('tab') || params.has('job') || params.has('ref') || (fiveOn() && params.has('pushAt'))) {
    const u = new URL(location.href);
    u.searchParams.delete('tab');
    u.searchParams.delete('job');
    u.searchParams.delete('ref');
    if (fiveOn()) u.searchParams.delete('pushAt');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  }
  if (!demo && /^#pair=/.test(location.hash)) {
    // P74 掃碼配對：先讀、立刻清掉網址片段（金鑰不能留在網址列和分享出去的連結裡）
    pendingPair = parsePairFragment(location.hash, nowMs());
    history.replaceState(null, '', location.pathname + location.search);
    if (!pendingPair) setTimeout(() => toast('配對碼不對或已過期，請在電腦重新產生一次', true), 0);
  }
  if (!demo && /^#wpair=/.test(location.hash)) {
    // P74 P3a 雲端值班金鑰：跟配對碼一樣，先讀、立刻清掉網址片段
    pendingWorkerPack = parseWorkerFragment(location.hash, nowMs());
    history.replaceState(null, '', location.pathname + location.search);
    if (!pendingWorkerPack) setTimeout(() => toast('主機金鑰碼不對或已過期，請在電腦重新產生一次', true), 0);
  }
  if (!demo && state.cfg && state.cfg.pin && vault.hasVault()) {
    state.locked = true; // 有 PIN：解開前不載入快取、不建立 client
  } else {
    const cache = await loadCache();
    if (cache && cache.live) state.data = cache;
  }
  if (demo && /^P\d+$/.test(params.get('open') || '')) state.expanded.add('proj:' + params.get('open')); // 示範截圖用
  if (state.locked) {
    state.wantTab = wantTab; // 等使用者輸入 PIN
  } else if (!demo && (!state.cfg || !state.cfg.token)) {
    state.tab = 'settings'; // 還沒設定連線：一律先到設定
  } else {
    if (wantTab) state.tab = wantTab;
    state.token = state.cfg.token || '';
    state.client = makeClient(state.cfg, state.token);
    await applyPairing();
  }
  if (notificationPushAt) receiveReplyPush(notificationPushAt, params.get('ref') || '');
  // 按錯復原提示條（要比下面的 visibilitychange 早註冊：切走時先把等待中的送出）。
  // P79 N7-02：也要在第一次畫面出來、await refresh 之前掛上：快取畫面的選項一出來就能按，網路慢時「復原」不能沒反應
  setupUndoBar();
  render();
  if (state.tab === 'chat') scrollBottom(); // 點通知冷開 App：先停在最新（P74 體驗檢查第 1 項，原本只有示範模式會捲）
  if (state.client) { await refresh(true); if (state.tab === 'chat') scrollBottom(); }
  try { sendDiag('open').catch(() => {}); } catch (e) { /* 診斷不能影響啟動 */ } // App 開啟（沒有 client／鎖著時只存本機，解鎖後見下面）

  if (!demo) schedulePoll();
  // P71：首頁狀態卡的「N 分鐘前」每分鐘刷新一次（只在首頁、有可用狀態檔、不在打字時；不抓資料）
  setInterval(() => { if (state.tab === 'home' && !state.locked && state.data && !document.hidden && usableWs()) render(); }, 60000);
  if (!demo) setInterval(fpUpdate, FP_SIGNAL_EVERY_MS); // P69：每 30 秒看一次要不要讀 signal／停長輪詢（不是每 1～2 秒的輪詢）
  if (state.client) syncPushOnStart().catch(() => {});
  document.addEventListener('visibilitychange', () => {
    if (!demo) { schedulePoll(); fpUpdate(); } // P69：切到背景就停快路徑長輪詢、清金鑰；切回前景再讀 signal
    if (document.visibilityState === 'visible' && fiveOn()) {
      foregroundAt = Date.now();
      for (const s of refreshSamples) if (!s.domAt) s.foregroundAt = foregroundAt;
      saveRefreshSamples();
      if (!burstOn() && document.querySelector('.reply-loading')) render();
    }
    if (document.visibilityState === 'visible' && state.client && !demo) {
      if (fiveOn() && pushRefreshPending && !state.loading) { pushRefreshPending = false; refresh(true, true, 'push-followup'); }
      else if (Date.now() - state.lastFetch > 60000) refresh(true, true);
      else if (fiveOn()) pollTick(true);
    }
    if (document.visibilityState === 'visible' && !demo) cloudTick(true).catch(() => {});
    if (document.visibilityState === 'visible' && state.client) syncPushOnStart(true).catch(() => {});
    if (document.visibilityState === 'visible') { flushOutbox(); updatePill(); } // 切回前景：先把排隊中的再送一次
  });
  window.addEventListener('online', () => { updatePill(); if (state.client && !demo) refresh(true); else flushOutbox(); });
  window.addEventListener('offline', () => { updatePill(); render(); });
  $('sendpill').addEventListener('click', () => setTab('mine'));
  if (!demo) window.addEventListener('storage', onOutboxStorage); // 別的分頁改了寫入紀錄
  // 草稿已經存在這台手機，不需要離開前提醒
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') renderChrome();
  });

  // 鍵盤：viewport 設了 interactive-widget=resizes-content，鍵盤彈出時畫面會縮小、固定在底部的導覽會被頂到鍵盤上面，
  // 所以輸入中先把導覽收起來（輸入完或按別處就回來），並把輸入框捲到看得到的位置
  document.addEventListener('focusin', (e) => {
    const t = e.target;
    if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'checkbox'))) {
      document.body.classList.add('typing');
      setTimeout(() => { if (document.activeElement === t && t.scrollIntoView) t.scrollIntoView({ block: 'center' }); }, 300);
    }
  });
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      const a = document.activeElement;
      if (!a || !(a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && a.type !== 'checkbox'))) document.body.classList.remove('typing');
      if (minAppTooOld && swReg && swReg.waiting && !state.busy && !isTyping()) applyUpdate();
    }, 100);
  });

  initUpdatePrompt();
}

// 新版提示：sw.js 不再自動 skipWaiting，新版會等著；偵測到等待中的新版就顯示「有新版本，點這裡更新」，
// 點了才叫它 skipWaiting，換好（controllerchange）再重新整理。不用把 App 完全關掉再開。
// 10-27：使用者手動重新整理（下拉、⟳）時改成自動換新版，不用再點提示（checkAppUpdate）。
let swReg = null;
let swWanted = false;
let myVersionMemo = null;
let myVersionController = null;
async function myVersion() {
  if (demo || !('serviceWorker' in navigator)) return { v: 'unknown', build: null };
  const controller = navigator.serviceWorker.controller;
  if (controller && controller === myVersionController && myVersionMemo) return myVersionMemo;
  const read = async () => {
    if (controller) {
      const info = await new Promise((resolve) => {
        let channel;
        const done = (value) => { clearTimeout(timer); if (channel) { channel.port1.close(); channel.port2.close(); } resolve(value); };
        const timer = setTimeout(() => done(null), 1500);
        try {
          channel = new MessageChannel();
          channel.port1.onmessage = (e) => done(e.data);
          controller.postMessage({ type: 'GET_VERSION' }, [channel.port2]);
        } catch (e) { done(null); }
      });
      if (info && typeof info.v === 'string' && info.v.trim()) return { v: info.v, build: parseBuild(info.build) };
    }
    try { return { v: 'caches' in self ? versionFromCaches(await caches.keys()) : 'unknown', build: null }; }
    catch (e) { return { v: 'unknown', build: null }; }
  };
  const pending = read();
  // 首次安裝還沒 controller 時不快取退路，之後可讀到剛接手的 SW。
  if (controller) { myVersionController = controller; myVersionMemo = pending; }
  return pending;
}

let minAppTooOld = false;
let minAppCheckAt = null;
const UPDATE_TEXT = '有新版本，點這裡更新';
function showUpdateOffer() {
  const btn = $('update');
  if (!btn) return;
  btn.textContent = minAppTooOld ? 'App 版本太舊，點這裡更新' : UPDATE_TEXT;
  btn.onclick = minAppTooOld ? async () => {
    if (swReg && swReg.waiting) { applyUpdate(); return; }
    await checkAppUpdate();
    if (!swWanted) location.reload();
  } : () => applyUpdate();
  if (minAppTooOld || (swReg && swReg.waiting && navigator.serviceWorker.controller)) {
    btn.hidden = false; syncKanbanAbove();
  } else {
    btn.hidden = true; syncKanbanAbove();
  }
}
async function enforceMinApp() {
  try {
    if (demo) return;
    const version = await myVersion();
    const outdated = () => appOutdated(version.build, usableWs()?.minApp);
    if (!outdated()) {
      if (minAppTooOld) { minAppTooOld = false; showUpdateOffer(); }
      return;
    }
    minAppTooOld = true;
    showUpdateOffer();
    if (!swReg || (minAppCheckAt !== null && Date.now() - minAppCheckAt < 5 * 60000)) return;
    minAppCheckAt = Date.now(); // 先占用這次嘗試，新的狀態文字不會造成並行更新
    await swReg.update();
    await waitForAppInstall(swReg);
    if (outdated() && swReg.waiting && !state.busy && !isTyping()) applyUpdate();
  } catch (e) { /* 最低版本檢查失敗仍可使用畫面，保留更新提示 */ }
}

function applyUpdate() {
  if (!swReg || !swReg.waiting || !navigator.serviceWorker.controller) return false;
  // 只在確定要換版時保存位置；pushAt 已消化，不能讓重載再觸發一次刷新。
  const u = new URL(location.href);
  const ref = PUSH_REF_RE.test(state.pendingRef || '') ? state.pendingRef : '';
  const tab = ref ? (ref.startsWith('m-') ? 'chat' : 'home') : (state.locked ? state.wantTab : state.tab);
  for (const key of ['tab', 'job', 'ref', 'pushAt']) u.searchParams.delete(key);
  if (tabFromParam(tab)) u.searchParams.set('tab', tab);
  if (ref) u.searchParams.set('ref', ref);
  if (tab === 'home' && /^j-[a-z0-9]{6}$/.test(state.pendingJob || '')) u.searchParams.set('job', state.pendingJob);
  const doc = docs.pending || docs.opening || docs.current;
  if (doc) u.hash = docHash(doc);
  history.replaceState(null, '', u.pathname + u.search + u.hash);
  swWanted = true;
  swReg.waiting.postMessage({ type: 'SKIP_WAITING' });
  return true;
}
async function waitForAppInstall(reg) {
  const w = reg.installing;
  if (!w || w.state !== 'installing') return;
  await new Promise((resolve) => {
    const done = () => { clearTimeout(timer); w.removeEventListener('statechange', changed); resolve(); };
    const changed = () => { if (w.state !== 'installing') done(); };
    const timer = setTimeout(done, 15000);
    w.addEventListener('statechange', changed);
    changed();
  });
}
// 手動重新整理：問伺服器有沒有新版，有就直接換（草稿存手機，重載不會掉）。
// 正在送出（state.busy）不換，留提示按鈕；新版還在下載就等它裝好，最多 15 秒。
async function checkAppUpdate() {
  if (!swReg || demo) return;
  try { await swReg.update(); } catch (e) { return; }
  await waitForAppInstall(swReg);
  if (state.busy || !swReg.waiting) return;
  toast('有新版本，更新中…');
  applyUpdate();
}
// 文件連結：App 內任何指向「本 App 網址＋#doc=」的連結（聊天 Markdown 連結、自動變的檔名）都攔下來在 App 內開，不開新分頁
document.addEventListener('click', (e) => {
  const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
  const name = a ? docFromHref(a.getAttribute('href'), location.href) : null;
  if (!name) return;
  e.preventDefault();
  openDoc(name);
});
window.addEventListener('hashchange', () => {
  const name = docFromHash(location.hash);
  if (!name) return;
  history.replaceState(null, '', location.pathname + location.search);
  openDoc(name);
});
// SW 傳給頁面的訊息（示範模式也接，截圖與驗收才測得到）
function initSwMessages() {
  if (!('serviceWorker' in navigator)) return;
  // P62 M4b：SW 收到推播時通知開著的頁面（REFRESH＝立刻抓最新，聊天馬上看到回覆）；點通知時切到對應分頁（GOTO）
  navigator.serviceWorker.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.kind === 'reply' && (d.type === 'REFRESH' || d.type === 'GOTO')) { pollBackoff.reset(); if (!demo) schedulePoll(); }
    if (fiveOn() && d.kind === 'reply' && (d.type === 'REFRESH' || d.type === 'GOTO')) receiveReplyPush(d.pushAt, d.ref);
    if (d.type === 'REFRESH') { if (state.client && !state.locked && (!fiveOn() || !document.hidden)) refresh(true, true, 'push'); }
    else if (d.type === 'GOTO' && d.tab === 'notices') {
      const t = routePushTab('notices', ''); // 開關關著＝嘿嘿
      if (state.locked) { state.wantTab = t; state.pendingRef = ''; return; }
      if (state.tab !== t) setTab(t);
    } else if (d.type === 'GOTO' && typeof d.ref === 'string' && PUSH_REF_RE.test(d.ref)) {
      goPushRef(d.ref); // P74：推播帶目標編號＝跳到那則留言／那張交辦卡
    } else if (d.type === 'GOTO' && ['chat', 'todo', 'home'].includes(d.tab)) {
      if (state.locked) {
        const job = d.tab === 'home' && typeof d.job === 'string' && /^j-[a-z0-9]{6}$/.test(d.job) ? d.job : '';
        state.pendingJob = job; state.pendingRef = ''; state.wantTab = routePushTab(d.tab, job); return;
      }
      if (d.tab === 'home' && typeof d.job === 'string' && /^j-[a-z0-9]{6}$/.test(d.job) && fiveOn() && !kanbanOn()) { if (state.tab !== 'notices') setTab('notices'); return; } // P74 五欄版：工作做完／卡住去通知頁
      if (d.tab === 'home' && typeof d.job === 'string' && /^j-[a-z0-9]{6}$/.test(d.job)) state.pendingJob = d.job;
      if (state.tab !== d.tab) setTab(d.tab);
      else if (state.pendingJob) render();
    }
  });
}
// 12-01：首頁看板高度要扣掉 main 上方的 #banner、#update（出現時才佔版面），不然額度列會被固定底欄蓋住
let aboveObserver = null;
function syncKanbanAbove() {
  let px = 0;
  for (const id of ['banner', 'update']) {
    const el = document.getElementById(id);
    if (!el || el.hidden) continue;
    const cs = getComputedStyle(el);
    px += el.offsetHeight + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
  }
  document.documentElement.style.setProperty('--kb-above', px + 'px');
  if (!aboveObserver && typeof ResizeObserver === 'function') {
    aboveObserver = new ResizeObserver(() => syncKanbanAbove());
    for (const id of ['banner', 'update']) { const el = document.getElementById(id); if (el) aboveObserver.observe(el); }
  }
}
function initUpdatePrompt() {
  let fgAt = Date.now(); // 冷啟動也算回前景
  initSwMessages();
  if (!('serviceWorker' in navigator) || demo) { if (demo && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {}); return; }
  navigator.serviceWorker.register('sw.js').then((reg) => {
    swReg = reg;
    const offer = () => showUpdateOffer();
    // P74 性能檢查（11-07）：以前新版一律等使用者按提示或 ⟳，手機常常好幾個版本沒換。
    // 改成在「安全時機」自動換：App 切到背景時、或回到前景時不在打字也不在送出（草稿存手機，重載不會掉）。
    let hiddenAt = 0;
    const safeToSwap = () => !state.busy && !isTyping();
    const autoSwap = () => { if (reg.waiting && navigator.serviceWorker.controller && safeToSwap()) applyUpdate(); };
    const foregroundSwap = () => {
      if (reg.waiting && navigator.serviceWorker.controller && swapNow({ hidden: document.hidden, busy: state.busy, typing: isTyping(), foregroundAt: fgAt, installedAt: Date.now(), windowMs: FOREGROUND_SWAP_MS })) applyUpdate();
    };
    offer();
    foregroundSwap();
    const watchInstalling = () => {
      const w = reg.installing;
      if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') { offer(); foregroundSwap(); } });
    };
    reg.addEventListener('updatefound', watchInstalling);
    watchInstalling(); // register 回來前已開始安裝時，也要接住 installed
    enforceMinApp(); // 狀態資料可能比 SW 註冊更早抵達
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); autoSwap(); return; }
      fgAt = Date.now();
      if (hiddenAt && Date.now() - hiddenAt > 30000) autoSwap(); // 離開超過 30 秒才換，避免剛切出去又回來就閃一下
      reg.update().catch(() => {});
    });
    setInterval(() => { if (!document.hidden) reg.update().catch(() => {}); }, 30 * 60000); // 一直開著也每 30 分鐘問一次有沒有新版
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (swWanted) location.reload(); });
}

if (window.top !== window.self) {
  // 防被別的網頁用 iframe 嵌入
  document.body.replaceChildren(h('p', { class: 'empty', text: '這個頁面不能被嵌入其他網頁，請直接開啟網址。' }));
} else {
  init();
}
