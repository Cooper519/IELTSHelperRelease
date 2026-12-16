/** Module：官网数据边界回归。Flow：真实清单与内存发行记录 → 展示层 → 检查固定链接、降级及错误条件。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  brat,
  bundle,
  catalog,
  verifiedBundle,
  type Manifest,
  type Release,
} from '../src/data/catalog.ts';

const manifest: Manifest = JSON.parse(readFileSync('../manifest.json', 'utf8'));
const entries = catalog(manifest);
const fixture = (tag_name: string, files: string[]): Release => ({
  tag_name,
  draft: false,
  prerelease: false,
  published_at: '2026-01-01',
  assets: files.map((name) => ({ name, state: 'uploaded', size: 12 })),
});

// 核对四种状态，尤其不把同版缺件或领先误标为同步成功。
test('镜像必须能同时证明版本、插件身份和三个安装附件', () => {
  const current = '3.10.0';
  const latest = fixture(current, ['manifest.json', 'styles.css', 'main.js']);
  const root = { id: 'ielts-helper', version: current };
  assert.equal(brat(current, latest, root).state, 'synced');
  assert.equal(brat('3.11.0', latest, root).state, 'behind');
  assert.equal(brat(current).state, 'unavailable');
  assert.equal(brat('3.9.0', latest, root).state, 'inconsistent');
  assert.equal(brat(current, latest, { ...root, version: '3.9.0' }).state, 'inconsistent');
  assert.equal(brat(current, latest, { ...root, id: 'another' }).state, 'inconsistent');
  for (const change of [{ draft: true }, { prerelease: true }, { assets: latest.assets.slice(1) }]) {
    assert.equal(brat(current, { ...latest, ...change }, root).state, 'inconsistent');
  }
});

// 每类按版本而不是数组次序取最新；投影时丢弃未经审核的文案和自带地址。
test('固定版本链接和清单边界', () => {
  const m = structuredClone(manifest);
  m.plugin = ['3.9.0', '3.10.0'].map((version) => ({
    ...m.plugin[0],
    version,
    releaseNotes: ['未审核原文'],
    releaseUrl: '任意地址',
  }));
  const rows = catalog(m).plugin;
  assert.equal(rows[0].version, '3.10.0');
  assert.match(rows[0].files[0].url, /\/download\/plugin-v3\.10\.0\//);
  assert.doesNotMatch(JSON.stringify(rows), /未审核原文|任意地址/);
  m.plugin[0].artifact.file = '../bad';
  assert.throws(() => catalog(m));
  assert.throws(() => catalog(manifest, []));
});

// 分片模式下不拼不存在的整体 ZIP；辅助项随真实资产变化。
test('分片和辅助附件', () => {
  const m = structuredClone(manifest);
  const full = m.resources[0].full;
  full.parts = ['part1', 'part2'].map((file) => ({ ...full, file }));
  const records = Object.values(catalog(m))
    .flat()
    .map((row) => {
      const r = fixture(row.tag, ['checksums.txt']);
      for (const f of row.files) r.assets.push({ state: 'uploaded', name: f.file, size: f.size });
      return r;
    });
  const row = catalog(m, records).resources.find((x) => x.version === m.resources[0].version)!;
  assert.deepEqual(
    row.files.slice(0, 2).map((f) => f.file),
    ['part1', 'part2'],
  );
  assert.deepEqual(
    row.extras.map((x) => x.name),
    ['checksums.txt'],
  );
  records[0].assets[1].size++;
  assert.throws(() => catalog(m, records));
});

// 最近可用的旧整合包要显示实际版本，校验记录不可错配或重复。
test('整合包匹配、回退和精确校验', () => {
  const media = (n: number) => {
    const tag = `offline-${entries.server[n].version}-resources-${entries.resources[n].version}`;
    return fixture(tag, [`ielts-helper-${tag}.zip`, 'checksums.txt']);
  };
  const pending = { ...media(0), draft: true };
  assert.equal(bundle(entries, [pending]), undefined);
  const older = bundle(entries, [pending, media(1)])!;
  assert.equal(older.current, false);
  assert.equal(older.resource, entries.resources[1].version);
  const newest = bundle(entries, [media(1), media(0)])!;
  assert.equal(newest.current, true);
  const line = `${'a'.repeat(64)}  ${newest.file}\n`;
  assert.equal(verifiedBundle(newest, line).artifact.size, 12);
  assert.throws(() => verifiedBundle(newest, line + line));
  assert.throws(() => verifiedBundle(newest, line.trimEnd() + '.other'));
});
