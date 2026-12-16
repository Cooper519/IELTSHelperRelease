/** Module：将只读聚合清单和公开附件目录转换为官网可用的版本信息。
 * Flow：清单与正式发布记录 → 校核附件、镜像状态和整合包组合 → 静态页面。
 * Invariants：不透传原始说明、外部下载地址或草稿，不拿官方版本替代镜像版本。 */
export const official = 'Cooper519/IELTSHelperRelease';
export const mirror = 'Cooper519/Helper_mod';
export const releases = `https://github.com/${official}/releases`;
export const kinds = ['plugin', 'server', 'resources'] as const;
export type Kind = (typeof kinds)[number];
type FileInfo = { file: string; size: number; sha256: string };
type Base = { version: string; publishedAt: string };
type Resources = Base & {
  minServerVersion?: string;
  audioMode: 'on-demand' | 'offline';
  full: FileInfo & { parts?: FileInfo[] };
  'db-pack': FileInfo;
};
export type Manifest = {
  schema: number;
  plugin: (Base & { artifact: FileInfo })[];
  server: (Base & { platforms: Record<string, FileInfo> })[];
  resources: Resources[];
};
export type Release = {
  tag_name: string;
  draft: boolean;
  prerelease: boolean;
  published_at: string;
  assets: { name: string; size: number; state: string; digest?: string | null }[];
};
export type Download = FileInfo & { label: string; url: string };
export type Entry = Base & {
  kind: Kind;
  tag: string;
  url: string;
  files: Download[];
  extras: { name: string; url: string }[];
  audio?: Resources['audioMode'];
  minimum?: string;
};
const version = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const platforms = ['win-amd64', 'darwin-arm64', 'darwin-amd64'];
const isFinal = (r: Release) => r.draft === false && r.prerelease === false && !!r.published_at;
const uploaded = (r: Release, file: string) =>
  r.assets.find((a) => a.name === file && a.state === 'uploaded' && a.size > 0);
const link = (tag: string, file: string) => `${releases}/download/${tag}/${file}`;

/** Function：按数字段比较正式版本。In：两个三段版本。Out：负数表示左值较小。 */
export function compare(a: string, b: string) {
  return a.localeCompare(b, 'en', { numeric: true });
}

/** Function：验证安装介质并只返回固定版本链接。In：标签、用途、清单文件和可选已查证记录。
 * Out：可展示的下载项。Errors：文件信息非法或与正式附件矛盾时中止。 */
function download(tag: string, label: string, f: FileInfo, release?: Release): Download {
  const asset = release && uploaded(release, f.file);
  if (
    !/^[\w][\w.-]*$/.test(f.file) ||
    !Number.isSafeInteger(f.size) ||
    f.size < 1 ||
    !/^[a-f0-9]{64}$/.test(f.sha256) ||
    (release &&
      (!asset || asset.size !== f.size || (asset.digest && asset.digest !== `sha256:${f.sha256}`)))
  ) {
    throw new Error(`正式附件与清单不符：${tag} / ${label}`);
  }
  return { label, file: f.file, size: f.size, sha256: f.sha256, url: link(tag, f.file) };
}

/** Function：按组件独立排序，并按真实安装文件展开分片。In：根清单和可选公开目录。
 * Out：各组件的现行与历史条目。Errors：缺少组件、版本冲突、未转正或资源语义非法时停止构建。 */
export function catalog(manifest: Manifest, inventory?: Release[]) {
  if (manifest.schema !== 2) throw new Error('无法识别聚合清单');
  const index = new Map(inventory?.filter(isFinal).map((r) => [r.tag_name, r]));
  const result: Record<Kind, Entry[]> = { server: [], plugin: [], resources: [] };
  for (const kind of kinds) {
    const seen = new Set<string>();
    for (const row of manifest[kind]) {
      const { version: v, publishedAt } = row;
      if (
        !version.test(v) ||
        seen.has(v) ||
        !/^\d{4}-\d\d-\d\d(?:T|$)/i.test(publishedAt) ||
        !Number.isFinite(Date.parse(publishedAt))
      ) {
        throw new Error(`无效或重复的${kind}版本记录`);
      }
      seen.add(v);
      const tag = `${kind === 'server' ? '' : kind + '-'}v${v}`;
      const r = index.get(tag);
      if (inventory && !r) throw new Error(`未发现正式版本 ${tag}`);
      const extras = ['checksums.txt', `${kind}-manifest.json`, 'build-provenance.json']
        .filter((name) => r && uploaded(r, name))
        .map((name) => ({ name, url: link(tag, name) }));
      const entry: Entry = {
        kind,
        version: v,
        publishedAt,
        tag,
        url: `${releases}/tag/${tag}`,
        files: [],
        extras,
      };
      const add = (label: string, f: FileInfo) => entry.files.push(download(tag, label, f, r));
      if ('artifact' in row) add('plugin', row.artifact);
      else if ('platforms' in row) platforms.forEach((p) => add(p, row.platforms[p]));
      else {
        if (
          !['on-demand', 'offline'].includes(row.audioMode) ||
          (row.minServerVersion && !version.test(row.minServerVersion))
        ) {
          throw new Error('题库兼容信息无效');
        }
        entry.audio = row.audioMode;
        entry.minimum = row.minServerVersion;
        if (row.full.parts) {
          if (row.full.parts.length < 2) throw new Error('完整包分片缺失');
          row.full.parts.forEach((part, i) => add(`full:${i + 1}/${row.full.parts!.length}`, part));
        } else add('full', row.full);
        add('db-pack', row['db-pack']);
      }
      result[kind].push(entry);
    }
    if (!seen.size) throw new Error(`没有 ${kind} 正式记录`);
    result[kind].sort((a, b) => compare(b.version, a.version));
  }
  return result;
}

/** Function：交叉核对镜像根清单、正式版和安装附件。In：官方版本及镜像查询结果，查询失败时缺省。
 * Out：只有版本与附件同时可信时才标记一致或落后，领先、缺件和错配均单列。 */
export function brat(current: string, latest?: Release, root?: { id: string; version: string }) {
  if (!latest || !root) return { state: 'unavailable' as const };
  const v = latest.tag_name;
  if (
    !isFinal(latest) ||
    !version.test(v) ||
    root.id !== 'ielts-helper' ||
    root.version !== v ||
    compare(v, current) > 0 ||
    !['main.js', 'manifest.json', 'styles.css'].every((name) => uploaded(latest, name))
  ) {
    return { state: 'inconsistent' as const };
  }
  return {
    state: v === current ? ('synced' as const) : ('behind' as const),
    version: v,
    publishedAt: latest.published_at,
  };
}

/** Function：选择与清单最新组合匹配或最近正式发布的可用介质。In：已核对的组件索引与发行记录。
 * Out：介质与自身对应的版本及音频模式，没有合格组合时为空。 */
export function bundle(entries: ReturnType<typeof catalog>, inventory: Release[]) {
  const target = `offline-${entries.server[0].version}-resources-${entries.resources[0].version}`;
  const candidates = inventory
    .filter(isFinal)
    .sort(
      (a, b) =>
        Number(b.tag_name === target) - Number(a.tag_name === target) ||
        Date.parse(b.published_at) - Date.parse(a.published_at),
    );
  for (const r of candidates) {
    const tag = r.tag_name;
    const pair = /^offline-([\d.]+)-resources-([\d.]+)$/.exec(tag);
    if (!pair) continue;
    const server = entries.server.find((x) => x.version === pair[1]);
    const resource = entries.resources.find((x) => x.version === pair[2]);
    const file = `ielts-helper-${tag}.zip`;
    const asset = uploaded(r, file);
    if (!server || !resource || !asset || !uploaded(r, 'checksums.txt')) continue;
    if (resource.minimum && compare(server.version, resource.minimum) < 0) continue;
    return {
      server: server.version,
      resource: resource.version,
      audio: resource.audio,
      current: tag === target,
      tag,
      file,
      checksums: link(tag, 'checksums.txt'),
      release: r,
    };
  }
}

/** Function：从同版校验清单精确匹配整合包。In：介质候选和清单原文。Out：带摘要的下载项。
 * Errors：缺失、重复或与发行记录不一致时拒绝上架。 */
export function verifiedBundle(item: NonNullable<ReturnType<typeof bundle>>, text: string) {
  const { release, ...info } = item;
  const matches = text
    .split(/\r?\n/)
    .map((line) => /^([a-f0-9]{64})  (\S+)$/.exec(line))
    .filter((m) => m?.[2] === item.file);
  if (matches.length !== 1) throw new Error('整合包校验记录缺失或重复');
  const data = { file: info.file, sha256: matches[0]![1], size: uploaded(release, info.file)!.size };
  return { ...info, artifact: download(info.tag, 'bundle', data, release) };
}
