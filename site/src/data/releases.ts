/** Module：仅在生成站点时访问发行数据，浏览器不请求跨仓接口。
 * Flow：同仓清单 + GitHub 公开记录 → 组件目录、整合包及独立镜像结果。
 * Invariants：只读。本机离线可以预览；正式构建不发布残缺的官方目录。 */
import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { brat, bundle, catalog, mirror, official, verifiedBundle, type Release } from './catalog.ts';

const log = (message: string) => console.info(new Date().toISOString(), message);

/** Function：只向 GitHub API 查询两个固定仓库的公开记录。构建任务复用只读身份，本机不向镜像请求附加环境凭据。
 * In：固定仓库及相对 API 路径。Out：解析后的响应。Errors / Side Effects：网络或 CLI 失败时抛错。 */
async function api<T>(repo: typeof official | typeof mirror, path: string): Promise<T> {
  const endpoint = `repos/${repo}/${path}`;
  if (process.env.SITE_GH === '1') {
    const response = await promisify(execFile)('gh', ['api', endpoint], {
      timeout: 30000,
      maxBuffer: 16777216,
    });
    return JSON.parse(response.stdout);
  }
  const headers: Record<string, string> = {};
  // 托管运行器共享匿名请求额度。两个查询均使用同一只读构建身份，无需镜像凭据。
  if (process.env.GITHUB_TOKEN && (repo === official || process.env.GITHUB_ACTIONS === 'true'))
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const request = () =>
    fetch(`https://api.github.com/${endpoint}`, {
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    });
  // 仅连接中断或超时时重试一次，HTTP 拒绝和内容异常不重试。
  const response = await request().catch((error: unknown) => {
    if (!(error instanceof Error) || !['TypeError', 'TimeoutError'].includes(error.name)) throw error;
    log(`读取 ${endpoint} 时连接中断，重试一次`);
    return request();
  });
  if (!response.ok) {
    const remaining = response.headers.get('x-ratelimit-remaining');
    log(`读取 ${endpoint} 失败：HTTP ${response.status}，剩余额度 ${remaining ?? '未知'}`);
    throw new Error(`读取 ${repo} 失败：HTTP ${response.status}`);
  }
  return response.json() as Promise<T>;
}

/** Function：获取完整发布目录，不能把翻页中断当作历史缺失。In：无。Out：所有分页。
 * Errors / Side Effects：只读 GitHub；请求异常由调用方处理。 */
async function inventory() {
  const all: Release[] = [];
  for (let page = 1; ; page++) {
    const rows = await api<Release[]>(official, `releases?per_page=100&page=${page}`);
    all.push(...rows);
    if (rows.length < 100) return all;
  }
}

/** Function：独立查询镜像，不让查询中断影响官方 ZIP。In：官方最新插件版本。Out：状态及可信版本。
 * Errors / Side Effects：读取远端；无法查询时明确标为未知，不沿用旧成功状态。 */
async function readMirror(current: string) {
  try {
    const [latest, root] = await Promise.all([
      api<Release>(mirror, 'releases/latest'),
      api<{ content: string }>(mirror, 'contents/manifest.json?ref=main'),
    ]);
    return brat(current, latest, JSON.parse(Buffer.from(root.content, 'base64').toString('utf8')));
  } catch (error) {
    // 不打印响应正文、请求头或本机 CLI 输出。
    const kind = error instanceof Error ? error.name : '未知错误';
    log(`无法核对 BRAT（${kind}），页面保留官方安装入口`);
    return brat(current);
  }
}

/** Function：为所有语言和页面生成同一次读取结果。In：站点工作目录和可选本地离线开关。
 * Out：只包含展示字段的公开信息。Errors / Side Effects：读取清单及网络；发布目录不完整或校验矛盾时终止。 */
export async function loadReleases() {
  const manifest = JSON.parse(await readFile('../manifest.json', 'utf8'));
  const offline = process.env.SITE_OFFLINE === '1';
  if (offline && process.env.GITHUB_ACTIONS) throw new Error('发布构建必须核对实时目录');
  const records = offline ? undefined : await inventory();
  const entries = catalog(manifest, records);
  const current = entries.plugin[0].version;
  const status = offline ? brat(current) : await readMirror(current);
  const item = bundle(entries, records ?? []);
  let media;
  if (item) {
    const response = await fetch(item.checksums, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`无法读取整合包校验清单：HTTP ${response.status}`);
    media = verifiedBundle(item, await response.text());
  }
  log(
    `插件 ${current}，引擎 ${entries.server[0].version}，题库 ${entries.resources[0].version}，BRAT ${status.state}，整合包 ${media?.tag ?? '无'}`,
  );
  return { entries, status, media, checked: new Date().toISOString(), offline };
}
export type Portal = Awaited<ReturnType<typeof loadReleases>>;
