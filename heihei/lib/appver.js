import { TWDate as Date } from './tz.js';

export const FOREGROUND_SWAP_MS = 10000;

export function parseBuild(x) {
  if (typeof x !== 'string' && typeof x !== 'number') return null;
  const s = String(x);
  return s.length >= 9 && s.length <= 11 && !/\D/.test(s) ? Number(s) : null;
}

export function readMinApp(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x) || !Number.isSafeInteger(x.build) || x.build <= 0 || parseBuild(x.build) === null) return null;
  return { build: x.build, tag: typeof x.tag === 'string' && /^app-\d{8}-\d+$/.test(x.tag) ? x.tag : null };
}

export function appOutdated(myBuild, minApp) {
  return Number.isSafeInteger(myBuild) && !!readMinApp(minApp) && myBuild < minApp.build;
}

export function swapNow({ hidden, busy, typing, foregroundAt, installedAt, windowMs = FOREGROUND_SWAP_MS }) {
  if (busy || typing) return false;
  if (hidden) return true;
  return foregroundAt > 0 && installedAt >= foregroundAt && installedAt - foregroundAt <= windowMs;
}

export function versionText({ v, build }) {
  const version = typeof v === 'string' && v.trim() ? v.trim() : '不明';
  const n = parseBuild(build);
  if (n === null) return version;
  const d = new Date(n * 1000), pad = (x) => String(x).padStart(2, '0');
  return version + '（' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' 部署）';
}
