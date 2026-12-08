import { handle } from '@astrojs/cloudflare/handler';
import { gate, TurnstileChallenge } from './turnstile-gate';

type WorkerEnv = Parameters<typeof gate>[1] & {
  ASSETS?: { fetch(request: Request): Promise<Response> };
};

export { TurnstileChallenge };
export default {
  async fetch(request: Request, env: WorkerEnv, context: Parameters<typeof handle>[2]) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (import.meta.env.DEV && (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.hostname.endsWith('.localhost')) && !env.TURNSTILE_SITE_KEY && !env.TURNSTILE_SECRET_KEY) {
      if (request.method === 'GET' || request.method === 'HEAD') {
        const asset = await env.ASSETS?.fetch(request);
        if (asset && asset.status !== 404) return asset;
      }
      return handle(request, env, context);
    }
    if (request.method === 'POST' && ['/__astro_static_paths', '/__astro_prerender', '/__astro_static_images', '/__astro_image_transform'].includes(path)) return handle(request, env, context);
    return gate(request, env, next => handle(next, env, context));
  },
};
