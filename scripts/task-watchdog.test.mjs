import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { inspect, readManifest } from './task-watchdog.mjs';

const root = mkdtempSync(path.join(tmpdir(), 'kit3-watchdog-'));
test.after(() => rmSync(root, { recursive: true, force: true }));
const outputFile = path.join(root, 'output.log');
writeFileSync(outputFile, 'progress\n');
const processes = new Map([[100, { ProcessId: 100, ParentProcessId: 1 }], [101, { ProcessId: 101, ParentProcessId: 100 }]]);
const manifest = { runId: 'fixture', pid: 100, status: 'active', outputFile, startedAt: '2026-12-18T00:00:00.000Z', expectedTimeoutMinutes: 120 };
const manifests = [{ filePath: 'fixture.json', manifest }];
const now = new Date('2026-12-18T00:15:00.000Z');
const tick = (state = {}, value = manifest) => inspect([{ filePath: 'fixture.json', manifest: value }], { state, processes, now }).reports[0];

test('ACTIVE khi có delta và process tree còn sống', () => assert.equal(tick().status, 'ACTIVE'));
test('NO_CHANGE rồi STALLED khi output không thay đổi', () => {
  let state = {};
  for (const expected of ['ACTIVE', 'NO_CHANGE', 'NO_CHANGE', 'STALLED']) {
    const result = inspect(manifests, { state, processes, now });
    assert.equal(result.reports[0].status, expected);
    state = result.state;
  }
});
test('ORPHAN khi cả process tree đã chết nhưng manifest active', () => {
  const result = inspect(manifests, { processes: new Map() }).reports[0];
  assert.equal(result.status, 'ORPHAN');
});
test('DONE và BLOCKED lấy từ terminal manifest', () => {
  assert.equal(tick({}, { ...manifest, status: 'completed' }).status, 'DONE');
  assert.equal(tick({}, { ...manifest, status: 'blocked' }).status, 'BLOCKED');
});
test('STALLED khi vượt timeout kể cả output mới', () => {
  assert.equal(tick({}, { ...manifest, expectedTimeoutMinutes: 5 }).status, 'STALLED');
});
test('Đọc manifest UTF-8 BOM từ PowerShell 5.1', () => {
  const file = path.join(root, 'bom.json');
  writeFileSync(file, '﻿' + JSON.stringify(manifest));
  const [run] = [readManifest(file)];
  assert.equal(run.manifest.runId, 'fixture');
});
test('UNKNOWN khi không đọc được process, không suy đoán zombie', () => {
  const result = inspect(manifests, { processes: null }).reports[0];
  assert.equal(result.status, 'UNKNOWN');
});
test('UNKNOWN khi manifest lỗi', () => {
  const result = inspect([{ filePath: 'bad.json', error: 'bad json' }], { processes }).reports[0];
  assert.equal(result.status, 'UNKNOWN');
});
test('Reset streak khi output thay đổi', () => {
  const localFile = path.join(root, 'reset-output.log');
  const localManifest = { ...manifest, outputFile: localFile };
  const runs = [{ filePath: 'fixture.json', manifest: localManifest }];
  writeFileSync(localFile, 'one\n');
  let state = inspect(runs, { processes, now }).state;
  state = inspect(runs, { state, processes, now }).state;
  assert.equal(state.fixture.unchangedTicks, 1);
  writeFileSync(localFile, 'one\ntwo\n');
  const result = inspect(runs, { state, processes, now });
  assert.equal(result.reports[0].status, 'ACTIVE');
  assert.equal(result.state.fixture.unchangedTicks, 0);
});
console.log('Watchdog fixtures: mỗi test chỉ đọc fixture, không kill tiến trình.');
