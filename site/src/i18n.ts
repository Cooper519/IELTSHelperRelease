/** Module：中英页面与文案对照。Flow：构建语言和页面名 → 受类型检查的文案、同页路径。 */
export const pages = ['home', 'downloads', 'guide', 'changelog'] as const;
export type Page = (typeof pages)[number];
export type Lang = 'zh' | 'en';

/** Function：按当前语言选用成对文案。In：语言，随后为中英文。Out：对应字符串。 */
export const text = (lang: Lang) => (zh: string, en: string) => (lang === 'zh' ? zh : en);

/** Function：构建无站点前缀的静态路由。In：语言和页面。Out：首页返回空串。 */
export const slug = (lang: Lang, page: Page) =>
  (lang === 'en' ? 'en/' : '') + (page === 'home' ? '' : `${page}/`);

/** Function：选择同站路径、标题和组件名称。In：语言。Out：路由及通用文案。 */
export function labels(lang: Lang) {
  const t = text(lang);
  const url = (page: Page) => import.meta.env.BASE_URL + slug(lang, page);
  const titles = {
    home: t('首页', 'Home'),
    downloads: t('下载中心', 'Downloads'),
    guide: t('使用指南', 'Guide'),
    changelog: t('更新日志', 'Changelog'),
  };
  const parts = {
    plugin: t('插件', 'Plugin'),
    server: t('引擎', 'Engine'),
    resources: t('题库', 'Resources'),
  };
  return { t, url, titles, parts };
}
