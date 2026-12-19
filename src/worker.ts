import { handle } from '@astrojs/cloudflare/handler';

type HandleArgs = Parameters<typeof handle>;

interface WorkerCacheStorage {
  default?: Cache;
}

function getEdgeCache(): Cache | null {
  try {
    const cacheStorage = (globalThis as unknown as { caches?: WorkerCacheStorage }).caches;
    return cacheStorage?.default ?? null;
  } catch {
    return null;
  }
}

function isCacheablePublicRequest(request: Request, url: URL): boolean {
  if (request.method !== 'GET' || url.pathname !== '/') return false;
  if (request.headers.has('authorization')) return false;
  const cookieHeader = request.headers.get('cookie') || '';
  return !cookieHeader.includes('better-auth.');
}

function buildEdgeCacheKey(request: Request, url: URL): Request {
  const isMobile =
    request.headers.get('sec-ch-ua-mobile') === '?1' ||
    /Mobile|Android|iPhone|iPad|iPod/i.test(request.headers.get('user-agent') || '');
  const keyUrl = new URL(url.toString());
  keyUrl.searchParams.set('__pinoka_vp', isMobile ? 'm' : 'd');
  return new Request(keyUrl.toString(), { method: 'GET' });
}

function shouldStoreInEdgeCache(response: Response): boolean {
  if (response.status !== 200) return false;
  if (response.headers.has('set-cookie')) return false;
  const vary = response.headers.get('vary');
  if (vary && vary.split(',').some((v) => v.trim() === '*')) return false;
  const cacheControl = (response.headers.get('cache-control') || '').toLowerCase();
  if (!cacheControl.includes('public') || !cacheControl.includes('s-maxage=')) return false;
  return !cacheControl.includes('private') && !cacheControl.includes('no-store');
}

export default {
  async fetch(request: Request, env: HandleArgs[1], context: HandleArgs[2]): Promise<Response> {
    const url = new URL(request.url);
    const cache = isCacheablePublicRequest(request, url) ? getEdgeCache() : null;
    const cacheKey = cache ? buildEdgeCacheKey(request, url) : null;

    if (cache && cacheKey) {
      try {
        const cached = await cache.match(cacheKey);
        if (cached) return cached;
      } catch {
        // Fail open to SSR if Cache API lookup fails.
      }
    }

    const response = await handle(request, env, context);

    if (cache && cacheKey && shouldStoreInEdgeCache(response)) {
      try {
        context.waitUntil(cache.put(cacheKey, response.clone()));
      } catch {
        // Fail open without blocking the response.
      }
    }

    return response;
  },
};
