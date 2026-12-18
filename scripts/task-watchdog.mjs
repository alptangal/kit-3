#!/usr/bin/env node
/**
 * Read-only task watchdog. No process is killed and no repository data is changed.
 * Usage: node scripts/task-watchdog.mjs [--config path] [--tick-minutes 15] [--no-log]
 */
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TERMINAL = new Set(['DONE', 'BLOCKED', 'STALLED', 'ORPHAN']);
const terminalManifestStates = new Set(['done', 'completed', 'success', 'failed', 'cancelled', 'canceled']);
const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const asNumber = (value, fallback) => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : fallback;

function processSnapshot() {
  if (process.platform !== 'win32') return null;
  try {
    const script = `$ErrorActionPreference='Stop'; Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CreationDate,CommandLine | ConvertTo-Json -Compress -Depth 2`;
    const rows = JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', timeout: 15000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }));
    return new Map((Array.isArray(rows) ? rows : [rows]).map(row => [Number(row.ProcessId), row]));
  } catch { return null; }
}
function descendants(pid, processes) {
  if (!processes) return [];
  const result = [];
  const queue = [pid];
  const visited = new Set();
  while (queue.length) {
    const parent = queue.shift();
    if (visited.has(parent)) continue;
    visited.add(parent);
    for (const [id, row] of processes) if (Number(row.ParentProcessId) === parent && !visited.has(id)) { result.push(id); queue.push(id); }
  }
  return result;
}
function fileEvidence(filePath) {
  if (!filePath) return { exists: false };
  const resolved = path.resolve(projectRoot, filePath);
  if (!existsSync(resolved)) return { path: filePath, exists: false };
  const stat = statSync(resolved);
  const hash = createHash('sha256').update(readFileSync(resolved)).digest('hex');
  return { path: filePath, exists: true, bytes: stat.size, mtime: stat.mtime.toISOString(), sha256: hash };
}
export function readManifest(filePath) {
  try { return { filePath, manifest: JSON.parse(readFileSync(filePath, 'utf8').replace(/^﻿/, '')) }; }
  catch (error) { return { filePath, error: error.message }; }
}
function saveJson(filePath, value) {
  mkdirSync(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n');
  renameSync(temporary, filePath);
}
export function classifyRun(run, previous, tickMinutes) {
  if (run.error) return { status: 'UNKNOWN', reason: `Không đọc được manifest: ${run.error}` };
  const manifestState = String(run.manifest.status || 'active').toLowerCase();
  if (terminalManifestStates.has(manifestState)) return { status: 'DONE', reason: `Manifest đã kết thúc: ${manifestState}` };
  if (manifestState === 'blocked') return { status: 'BLOCKED', reason: run.manifest.blocker || 'Task tự báo blocked; không tự retry.' };
  if (run.alive === null) return { status: 'UNKNOWN', reason: 'Không thể đọc danh sách tiến trình; không suy đoán trạng thái.' };
  if (!run.alive) return { status: 'ORPHAN', reason: 'PID và toàn bộ tiến trình con đã kết thúc nhưng manifest chưa có trạng thái terminal.' };
  if (run.timedOut) return { status: 'STALLED', reason: `Đã vượt expectedTimeoutMinutes=${run.manifest.expectedTimeoutMinutes}.` };
  const unchanged = previous?.outputSha256 === run.output?.sha256 && previous?.outputBytes === run.output?.bytes && previous?.alive === run.alive;
  const streak = unchanged ? (previous?.unchangedTicks || 0) + 1 : 0;
  if (streak >= 3) return { status: 'STALLED', unchangedTicks: streak, reason: 'Ba lần kiểm tra liên tiếp không có thay đổi output; dừng theo dõi tiến triển, chờ tín hiệu mới.' };
  if (streak >= 2) return { status: 'NO_CHANGE', unchangedTicks: streak, reason: `Hai lần kiểm tra liên tiếp không có thay đổi output (~${tickMinutes * 2} phút).` };
  if (!run.output?.exists) return { status: 'UNKNOWN', unchangedTicks: streak, reason: 'Tiến trình còn sống nhưng không đọc được output evidence; chưa kết luận tiến triển.' };
  return { status: streak ? 'NO_CHANGE' : 'ACTIVE', unchangedTicks: streak, reason: streak ? 'Chưa có delta ở lần kiểm tra này.' : 'Có delta output mới.' };
}
export function inspect(manifests, { now = new Date(), tickMinutes = 15, state = {}, processes = processSnapshot() } = {}) {
  const nextState = {};
  const reports = manifests.map(({ filePath, manifest, error }) => {
    const id = error ? path.basename(filePath) : String(manifest.runId || path.basename(filePath, '.json'));
    const pid = Number(manifest?.pid);
    const children = Number.isInteger(pid) && pid > 0 ? descendants(pid, processes) : [];
    const alive = !processes ? null : Number.isInteger(pid) && pid > 0 ? processes.has(pid) || children.some(child => processes.has(child)) : false;
    const output = error ? null : fileEvidence(manifest.outputFile);
    const startedAt = Date.parse(manifest?.startedAt || '');
    const timeout = Number(manifest?.expectedTimeoutMinutes);
    const timedOut = Number.isFinite(startedAt) && Number.isFinite(timeout) && timeout > 0 && now.getTime() - startedAt > timeout * 60000;
    const run = { manifest, error, alive, output, timedOut };
    const verdict = classifyRun(run, state[id], tickMinutes);
    nextState[id] = { outputSha256: output?.sha256, outputBytes: output?.bytes, alive, unchangedTicks: verdict.unchangedTicks || 0, status: verdict.status, checkedAt: now.toISOString() };
    return { timestamp: now.toISOString(), runId: id, pid: Number.isInteger(pid) ? pid : null, command: manifest?.command || null, port: manifest?.port || null, status: verdict.status, reason: verdict.reason, unchangedTicks: verdict.unchangedTicks || 0, alive, children, output, blocker: manifest?.blocker || null, nextAction: verdict.status === 'ACTIVE' ? 'Tiếp tục quan sát ở tick sau.' : verdict.status === 'DONE' ? 'Không theo dõi lại cho tới khi có run manifest mới.' : 'Chỉ cảnh báo; agent/user kiểm tra bằng chứng trước khi retry hoặc dừng PID.' };
  });
  return { reports, state: nextState };
}
function formatReport(report) {
  const output = report.output?.exists ? `bytes=${report.output.bytes}, mtime=${report.output.mtime}` : 'không có output';
  return `[${report.timestamp}] ${report.status} run=${report.runId} pid=${report.pid} port=${report.port || '-'} noChange=${report.unchangedTicks} | ${report.reason} | ${output} | ${report.nextAction}`;
}
async function main() {
  const configPath = path.resolve(projectRoot, option('--config', '.impeccable/watchdog/runs'));
  const tickMinutes = asNumber(option('--tick-minutes', 15), 15);
  const statePath = path.join(configPath, 'state.json');
  const logPath = path.join(configPath, 'watchdog.jsonl');
  const manifests = existsSync(configPath) ? readdirSync(configPath).filter(name => name.endsWith('.json') && name !== 'state.json').sort().map(name => readManifest(path.join(configPath, name))) : [];
  let state = {};
  try { state = JSON.parse(readFileSync(statePath, 'utf8')); } catch { /* initial state */ }
  const { reports, state: nextState } = inspect(manifests, { tickMinutes, state });
  if (!reports.length) console.log(`[${new Date().toISOString()}] IDLE watchdog: không có run manifest active; không tạo task mới.`);
  for (const report of reports) console.log(formatReport(report));
  if (!args.includes('--no-log')) {
    mkdirSync(configPath, { recursive: true });
    saveJson(statePath, nextState);
    for (const report of reports) appendFileSync(logPath, JSON.stringify(report) + '\n');
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
