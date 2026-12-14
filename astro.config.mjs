import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://sam33r.com',
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [sitemap()],
});
