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
    assert.doesNotMatch(html, /[↗→⋯✓]/, `页面仍有装饰符号：${part}`);
    if (page === 'home') {
      assert.match(html, /id="demo"/);
      assert.equal(html.match(/type="radio"/g)?.length, 12);
      assert.doesNotMatch(html, /<input[^>]*\schecked\b/);
      for (const file of ['harbour.wav', 'harbour.vtt']) {
        assert.ok(html.includes(`src="${base}${file}"`), `缺少精听资源：${file}`);
      }
    }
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
// 逐句核对原稿、时间范围和二进制帧数，避免把过期字幕与新音频一起部署。
const script: string[] = JSON.parse(readFileSync('src/data/listening.json', 'utf8'));
const wav = readFileSync('dist/harbour.wav');
const vtt = readFileSync('dist/harbour.vtt', 'utf8').replaceAll('\r\n', '\n');
assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
assert.equal(wav.readUInt32LE(40), wav.length - 44);
const duration = (wav.length - 44) / wav.readUInt32LE(28);
assert.ok(duration >= 15 && duration <= 25);
const cues = [...vtt.matchAll(/^(\d+)\n00:00:([\d.]+) --> 00:00:([\d.]+)\n(.+)$/gm)];
assert.equal(cues.length, script.length);
let end = 0;
cues.forEach(([, id, start, stop, line], i) => {
  assert.equal(Number(id), i);
  assert.equal(line, script[i]);
  assert.equal(Number(start), end);
  assert.ok(Number(stop) > end);
  end = Number(stop);
});
assert.ok(Math.abs(end - duration) <= .001);
console.log(new Date().toISOString(), `已核对 ${files.size} 个页面、链接、语言边界和 ${duration.toFixed(2)} 秒精听素材`);
