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

## Contact form
`/contact` posts to `/api/contact`, handled by the Worker in `worker/` (`worker/contact.ts`), which checks the fields, drops bots through a hidden honeypot field, and forwards `{ name, email, message, sentAt, source }` as JSON to `CONTACT_FORWARD_URL`. Set that variable, and optionally `CONTACT_FORWARD_TOKEN` (sent as a Bearer token), as variables of the Worker (Settings → Variables and secrets). To send messages to Gmail, point it at a Google Apps Script web app that calls `MailApp.sendEmail`. Until it is set, the form says it isn't connected yet.

## Deploy (Cloudflare Workers)
The site deploys as a Worker with static assets (`wrangler.jsonc`). It serves `dist/`, including `_redirects` and `_headers`, and runs the Worker only for `/api/*`. `npx wrangler deploy` builds the site first through `build.command`, so the Cloudflare Git integration needs no separate build command. The `name` in `wrangler.jsonc` must match the Worker's name in the Cloudflare dashboard.

### Automatic deploys
`.github/workflows/deploy.yml` builds and deploys on every push to `main` (and can be run by hand from the Actions tab). It needs two repository secrets: `CLOUDFLARE_API_TOKEN` (a token made from the "Edit Cloudflare Workers" template) and `CLOUDFLARE_ACCOUNT_ID`.
