/** Module：官网静态构建配置。
 * Flow：站点域名与项目子路径 → Astro 页面、资源和规范地址。
 * Invariants：部署产物只写入站点的 dist 目录。 */
import { defineConfig } from 'astro/config';
import tailwind from '@tailwindcss/vite';

export default defineConfig({
  site: process.env.SITE_URL || 'https://cooper519.github.io',
  base: process.env.SITE_BASE || '/IELTSHelperRelease',
  trailingSlash: 'always',
  output: 'static',
  vite: { plugins: [tailwind()] },
  devToolbar: { enabled: false },
});
