/** Module：在上传前核对最终静态页面。Flow：站点输出 → 双语路径、站内跳转和公开边界 → 构建结果。
 * Invariants：不执行页面脚本，不访问网络，不打印命中内容。 */
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { pages, slug } from '../src/i18n.ts';
import { mirror, official } from '../src/data/catalog.ts';

const base = (process.env.SITE_BASE || '/IELTSHelperRelease').replace(/\/?$/, '/');
const site = new URL(process.env.SITE_URL || 'https://cooper519.github.io');
const files = new Map<string, string>();
for (const lang of ['en', 'zh'] as const) {
  for (const page of pages) {
    const part = slug(lang, page);
    const html = readFileSync(`dist/${part}index.html`, 'utf8');
    files.set(base + part, html);
    assert.ok(html.includes(`<html lang="${lang === 'en' ? 'en' : 'zh-CN'}"`), `语言不符：${part}`);
    assert.equal(html.match(/<h1\b/g)?.length, 1);
    assert.ok(
      !/\d+\s*(?:道|篇|张图表|个词条|prompts\b|passages\b|questions\b)/i.test(html),
      '发现题量统计',
    );
    assert.ok(
      !/file:\/\/\/|[A-Z]:[\\/](?:Users|project)\b|localhost:|127\.0\.0\.1|Helper_mod_TOKEN/i.test(html),
      '发现本机信息',
    );
    if (lang === 'en') {
      const body = html
        .split('<body>')[1]
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
        .replace(/<[^>]+>/g, '');
      assert.ok(!/\p{Script=Han}/u.test(body.replace('中文', '')), `英文页缺译：${page}`);
    }
  }
}
for (const [page, html] of files) {
  for (const [, href] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const url = new URL(href, new URL(page, site));
    if (url.origin !== site.origin) {
      assert.ok(
        [official, mirror].some(
          (repo) =>
            url.origin === 'https://github.com' &&
            (url.pathname === `/${repo}` || url.pathname.startsWith(`/${repo}/`)),
        ),
        `外链越界：${page}`,
      );
      continue;
    }
    assert.ok(url.pathname.startsWith(base), `链接缺少站点前缀：${page}`);
    const target = files.get(url.pathname);
    if (url.pathname.endsWith('/')) assert.ok(target, `路由未生成：${page}`);
    else assert.ok(existsSync('dist/' + url.pathname.slice(base.length)), `静态资源不存在：${page}`);
    if (url.hash) assert.ok(target?.includes(`id="${url.hash.slice(1)}"`), `页面锚点不存在：${page}`);
  }
}
console.log(new Date().toISOString(), `已核对 ${files.size} 个页面、链接及语言边界`);
