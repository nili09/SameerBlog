// Cloudflare Worker: serves the built site from ./dist and handles the contact form.
import { contact, type Env } from './contact';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/contact') {
      if (request.method === 'POST') return contact(request, env);
      return new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
    }
    return env.ASSETS.fetch(request);
  },
};
