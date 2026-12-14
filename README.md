# Sameer Sankhe — essays

The rebuilt sam33r.com: a minimal, monochrome reading site in Astro, deployed to Cloudflare Pages.

## Design rules
- Inter only, at 100 (ultra-thin), 200 (thin) and 400 (regular). Nothing heavier.
- Black on white, white on black at night. No colour.
- Every scroll reveals one moment: a statement, a quotation, a chapter, an image, or a few paragraphs.
- The author's words are never cut or rewritten. `src/lib/compose.ts` only splits paragraphs, regroups them, and lifts short sentences, in place, into large statements. The turn of each statement is set in Regular.

## Content
- Essays live in `src/content/essays/*.md` (front matter: title, subtitle, date, topics, excerpt, hero, legacy).
- `npm run import -- path/to/sam33r-archive.json` re-imports the Squarespace archive and regenerates `public/_redirects` so old `/home/...` links keep working.

## Develop
```
npm install
npm run dev
npm run build   # outputs dist/
```

## Deploy (Cloudflare Pages)
Connect the repo in Cloudflare Pages with build command `npm run build` and output directory `dist`, or run `npx wrangler pages deploy dist`.
