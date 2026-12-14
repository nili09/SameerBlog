import rss from '@astrojs/rss';
import { essays } from '../lib/essays';
import { SITE } from '../lib/site';
import { plain } from '../lib/compose';
export async function GET(context: { site: URL }) {
  const list = await essays();
  return rss({
    title: SITE.name, description: SITE.description, site: context.site,
    items: list.map((e) => ({ title: e.data.title, pubDate: e.data.date, link: `/writing/${e.id}/`, description: plain(e.data.excerpt ?? e.body ?? '').slice(0, 280) })),
  });
}
