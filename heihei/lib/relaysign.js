// 12-17 Q518 A：權限確認卡的手機簽章（電腦端 .claude\scripts\relay_sign.py；設計 Agent docs\專案紀錄\權限轉手機_簽章驗證設計_20261217.md）。
// 為什麼：電腦上能寫檔的行程，偽造得出「手機按了允許」的登記紀錄；手機既有的 RLM1 簽章是共用金鑰，電腦也有一份。
// 做法：這支手機自己產生 ECDSA P-256 金鑰，私鑰 extractable:false 存在 IndexedDB（任何人都拿不出位元組，只能在這個網站裡拿來簽），
//   公鑰經手機診斷回報給電腦，使用者對過指紋、用系統管理員登記一次。之後按權限確認卡（電腦卡上帶 sign.n）時，簽
//     RLA2｜金鑰編號｜卡號｜nonce｜選項序號｜選項文字｜題目雜湊｜卡片內容雜湊｜有沒有按第二次確認（0／1）｜手機時間（毫秒）
//   兩個雜湊是這支手機「畫在卡上的題目與卡片內容（asks[].rd）」的 SHA-256，電腦拿自己送出的比，有人改過卡片任何一個字就對不上。
// 格式要跟 relay_sign.py 的 canonical／fingerprint／kid_of 一模一樣（test/p20261217relaysign.test.js 有跨語言向量）。
export const SIGN_LABEL = 'RLA2';
export const SIGN_V = 2;
export const SIGN_DB = 'heihei-relaysign';
export const SIGN_STORE = 'keys';
const REC_ID = 'relay';
const ALG = { name: 'ECDSA', namedCurve: 'P-256' };
const SIG_ALG = { name: 'ECDSA', hash: 'SHA-256' };
const enc = new TextEncoder();
const subtleOf = (s) => s || globalThis.crypto.subtle;

export function b64u(bytes) {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (const b of u) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unb64u(s) {
  const t = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export async function sha256hex(data, subtle) {
  return hex(await subtleOf(subtle).digest('SHA-256', typeof data === 'string' ? enc.encode(data) : data));
}
export const qhash = (q, subtle) => sha256hex(String(q), subtle);
export const kidOf = async (pubRaw, subtle) => (await sha256hex(pubRaw, subtle)).slice(0, 8);
export async function fingerprint(pubRaw, subtle) {
  const h = (await sha256hex(pubRaw, subtle)).slice(0, 20);
  return [0, 5, 10, 15].map((i) => h.slice(i, i + 5)).join('-');
}

export function canonical({ kid, aid, n, opt, c, qh, dh, cf, ts }) {
  const parts = [SIGN_LABEL, kid, aid, n, String(Number.isInteger(opt) ? opt : 0), c, qh, dh, String(cf === 1 ? 1 : 0), String(Math.floor(ts))].map(String);
  if (parts.some((p) => /[\r\n]/.test(p))) throw new Error('newline');
  return parts.join('\n');
}

// work_status.json asks[].sign → {n} 或 null（舊電腦端沒有這欄＝null，卡片照舊、不簽）
export function readSign(o) {
  return o && typeof o === 'object' && o.v === SIGN_V && typeof o.n === 'string' && /^[0-9a-f]{32}$/.test(o.n) ? { n: o.n } : null;
}

// 送出前檢查簽章物件的形狀（lib/hub.js buildHubFile 用；不合格就不帶，電腦當沒簽章＝拒絕）
export function psigOk(p) {
  return !!p && typeof p === 'object' && p.v === SIGN_V && /^[0-9a-f]{8}$/.test(p.kid) && /^a-[a-z0-9]{6}$/.test(p.aid)
    && /^[0-9a-f]{32}$/.test(p.n) && (p.opt === null || (Number.isInteger(p.opt) && p.opt >= 0 && p.opt <= 9))
    && typeof p.c === 'string' && p.c.length > 0 && p.c.length <= 60 && !/[\r\n]/.test(p.c)
    && /^[0-9a-f]{64}$/.test(p.qh) && /^[0-9a-f]{64}$/.test(p.dh) && (p.cf === 0 || p.cf === 1) && Number.isSafeInteger(p.ts) && p.ts > 0 && /^[A-Za-z0-9_-]{86}$/.test(p.sig);
}

// ---------- 金鑰存放（IndexedDB；CryptoKey 用結構化複製存，私鑰拿不出位元組） ----------
function openDb(idb) {
  return new Promise((resolve, reject) => {
    const req = idb.open(SIGN_DB, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(SIGN_STORE)) req.result.createObjectStore(SIGN_STORE, { keyPath: 'id' }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function run(db, mode, fn) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(SIGN_STORE, mode);
    const r = fn(t.objectStore(SIGN_STORE));
    t.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
// 測試可以換成記憶體版：{get() → rec|null, put(rec), clear()}
export function createKeyStore(idb = globalThis.indexedDB) {
  const withDb = async (mode, fn) => { const db = await openDb(idb); try { return await run(db, mode, fn); } finally { db.close(); } };
  return {
    async get() { if (!idb) return null; try { return (await withDb('readonly', (s) => s.get(REC_ID))) || null; } catch { return null; } },
    async put(rec) { if (!idb) return false; await withDb('readwrite', (s) => s.put({ ...rec, id: REC_ID })); return true; },
    async clear() { if (!idb) return false; await withDb('readwrite', (s) => s.delete(REC_ID)); return true; },
  };
}

// 產生（或換一把）金鑰。回 {kid, pub, fp}（公開資訊，可以放進診斷）
export async function createKey({ store, subtle } = {}) {
  const sb = subtleOf(subtle);
  const pair = await sb.generateKey(ALG, false, ['sign', 'verify']); // false：私鑰不可匯出
  const pubRaw = new Uint8Array(await sb.exportKey('raw', pair.publicKey)); // 公鑰一律可匯出（WebCrypto 規格）
  const rec = { privateKey: pair.privateKey, pub: b64u(pubRaw), kid: await kidOf(pubRaw, sb), fp: await fingerprint(pubRaw, sb), createdAt: Date.now() };
  await store.put(rec);
  return { kid: rec.kid, pub: rec.pub, fp: rec.fp, createdAt: rec.createdAt };
}
export async function keyInfo({ store } = {}) {
  const r = await store.get();
  return r && r.privateKey && r.pub ? { kid: r.kid, pub: r.pub, fp: r.fp, createdAt: r.createdAt || null } : null;
}

// 手機診斷用：只放公鑰、編號、指紋（都是公開資訊）；沒金鑰回 null
export const diagInfo = (info) => (info ? { kid: info.kid, pub: info.pub, fp: info.fp } : null);

// 按權限確認卡的選項時呼叫。ask：畫在畫面上的那張卡（要有 sign、q、rd；一定要用按下當時畫的那份，不能重新去讀）；confirmed：高風險卡按過第二次；choice：按下那顆的選項文字；opt：1 起算序號。
// 回 psig 物件；這張卡不用簽回 null；要簽但沒金鑰／簽不出來丟錯（呼叫端提示「電腦會當成拒絕」，答案照送）
export async function signAnswer({ ask, choice, opt, confirmed = false, store, subtle, now = Date.now() }) {
  if (!ask || !ask.sign) return null;
  const sb = subtleOf(subtle);
  const r = await store.get();
  if (!r || !r.privateKey) { const e = new Error('no_key'); e.code = 'no_key'; throw e; }
  const p = { v: SIGN_V, kid: r.kid, aid: ask.id, n: ask.sign.n, opt: Number.isInteger(opt) ? opt : null, c: String(choice), qh: await qhash(ask.q, sb), dh: await qhash(ask.rd || '', sb), cf: confirmed ? 1 : 0, ts: Math.floor(now) };
  const sig = await sb.sign(SIG_ALG, r.privateKey, enc.encode(canonical(p)));
  p.sig = b64u(sig);
  if (!psigOk(p)) { const e = new Error('bad_psig'); e.code = 'bad_psig'; throw e; }
  return p;
}

// 12-22 查核：簽章是非同步的，等到「復原倒數結束／鎖螢幕」才簽，頁面可能先被系統凍結，答案就卡在手機裡。
// 改成按下去那一刻就先簽好放著（復原＝整包丟掉、沒有送出去）；真的要送時已經有結果，可以馬上寫進待送清單。
// 回 {done, psig, err, promise}：done 之後 psig（不用簽是 null）或 err 就定了；promise 不會丟錯。
export function presign(args) {
  const h = { done: false, psig: null, err: null, promise: null };
  h.promise = signAnswer(args).then((x) => { h.psig = x; }, (e) => { h.err = e || new Error('sign'); }).then(() => { h.done = true; return h; });
  return h;
}
