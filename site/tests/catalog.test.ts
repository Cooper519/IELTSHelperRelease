/** Module：官网数据和查询边界回归。Flow：真实清单与模拟响应 → 构建读取及展示层 → 核对权限、固定链接和降级。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadReleases } from '../src/data/releases.ts';
import {
  brat,
  bundle,
  catalog,
  mirror,
  official,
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

/** Function：生成与清单对应的内存附件目录。In：聚合清单。Out：模拟的正式记录，不访问网络。 */
function inventory(m: Manifest) {
  return Object.values(catalog(m))
    .flat()
    .map((row) => {
      const r = fixture(row.tag, ['checksums.txt']);
      for (const f of row.files) r.assets.push({ state: 'uploaded', name: f.file, size: f.size });
      return r;
    });
}

// 模拟运行器匿名额度耗尽和一次连接断开；不能用本机环境凭据掩盖镜像读取失败。
test('构建以只读身份核对镜像，断连重试一次，限流时保留官方入口', async (t) => {
  const saved = process.env;
  t.after(() => { process.env = saved; });
  process.env = { GITHUB_ACTIONS: 'true', GITHUB_TOKEN: crypto.randomUUID() };
  const version = entries.plugin[0].version;
  const root = Buffer.from(JSON.stringify({ id: 'ielts-helper', version })).toString('base64');
  const reads: boolean[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    const { origin, pathname } = new URL(url);
    assert.equal(origin, 'https://api.github.com');
    assert.equal(options.method ?? 'GET', 'GET');
    if (pathname === `/repos/${official}/releases`) return Response.json(inventory(manifest));
    assert.ok(pathname.startsWith(`/repos/${mirror}/`));
    const authenticated = new Headers(options.headers).has('authorization');
    reads.push(authenticated);
    if (!authenticated) return new Response(null, { status: 403 });
    if (reads.length === 1) throw new TypeError('模拟连接中断');
    return Response.json(
      pathname.endsWith('/latest')
        ? fixture(version, ['manifest.json', 'styles.css', 'main.js'])
        : { content: root },
    );
  });
  assert.equal((await loadReleases()).status.state, 'synced');
  delete process.env.GITHUB_ACTIONS;
  const fallback = await loadReleases();
  assert.equal(fallback.status.state, 'unavailable');
  assert.equal(fallback.entries.plugin[0].version, version);
  assert.deepEqual(reads, [true, true, true, false, false]);
});

// 分片模式下不拼不存在的整体 ZIP；辅助项随真实资产变化。
test('分片和辅助附件', () => {
  const m = structuredClone(manifest);
  const full = m.resources[0].full;
  full.parts = ['part1', 'part2'].map((file) => ({ ...full, file }));
  const records = inventory(m);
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
