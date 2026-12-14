// POST /api/contact
// Validates the contact form and forwards it as JSON to CONTACT_FORWARD_URL
// (any webhook: a mail service, a Worker, Zapier, Slack, ...). Set that
// variable, and optionally CONTACT_FORWARD_TOKEN, in the Worker's settings.
export interface Env { CONTACT_FORWARD_URL?: string; CONTACT_FORWARD_TOKEN?: string; ASSETS: { fetch: (r: Request) => Promise<Response> } }

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export const contact = async (request: Request, env: Env) => {
  const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');
  const done = (ok: boolean, error?: string, status = ok ? 200 : 400) =>
    wantsJson ? json({ ok, error }, status) : Response.redirect(new URL(`/contact?${ok ? 'sent=1' : 'error=1'}`, request.url).toString(), 303);

  let form: FormData;
  try { form = await request.formData(); } catch { return done(false, 'Unreadable form.'); }
  const get = (k: string) => String(form.get(k) ?? '').trim();
  if (get('website')) return done(true); // honeypot: silently accept bots

  const name = get('name').slice(0, 200);
  const email = get('email').slice(0, 320);
  const message = get('message').slice(0, 5000);
  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return done(false, 'Please fill in your name, a valid email and a message.');

  if (!env.CONTACT_FORWARD_URL) return done(false, 'The form is not connected yet.', 503);
  const res = await fetch(env.CONTACT_FORWARD_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(env.CONTACT_FORWARD_TOKEN ? { authorization: `Bearer ${env.CONTACT_FORWARD_TOKEN}` } : {}) },
    body: JSON.stringify({ name, email, message, sentAt: new Date().toISOString(), source: 'sam33r.com/contact' }),
  });
  return res.ok ? done(true) : done(false, 'The message could not be sent. Please email instead.', 502);
};
