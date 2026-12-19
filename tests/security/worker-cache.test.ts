import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockHandle = vi.fn<(...args: unknown[]) => Promise<Response>>();

vi.mock('@astrojs/cloudflare/handler', () => ({
  handle: (...args: unknown[]) => mockHandle(...args),
}));

import worker from '@/worker';

describe('worker edge caching', () => {
  const store = new Map<string, Response>();
  const mockCache = {
    match: vi.fn(async (req: Request) => store.get(req.url)?.clone()),
    put: vi.fn(async (req: Request, res: Response) => {
      store.set(req.url, res.clone());
    }),
  };
  const originalCaches = (globalThis as Record<string, unknown>).caches;

  beforeEach(() => {
    store.clear();
    mockHandle.mockReset();
    mockCache.match.mockClear();
    mockCache.put.mockClear();
    (globalThis as Record<string, unknown>).caches = { default: mockCache };
  });

  afterEach(() => {
    if (originalCaches === undefined) {
      delete (globalThis as Record<string, unknown>).caches;
    } else {
      (globalThis as Record<string, unknown>).caches = originalCaches;
    }
  });

  function createContext() {
    const pending: Promise<unknown>[] = [];
    return {
      waitUntil: (promise: Promise<unknown>) => {
        pending.push(promise);
      },
      flush: () => Promise.all(pending),
    };
  }

  it('caches public GET / responses and serves subsequent hits without calling handler', async () => {
    mockHandle.mockResolvedValue(
      new Response('<html>home</html>', {
        status: 200,
        headers: { 'Cache-Control': 'public, max-age=0, must-revalidate, s-maxage=60' },
      })
    );

    const ctx = createContext();
    const first = await worker.fetch(new Request('https://pinoka.my.id/'), {} as never, ctx as never);
    await ctx.flush();
    const second = await worker.fetch(new Request('https://pinoka.my.id/'), {} as never, ctx as never);

    expect(await first.text()).toBe('<html>home</html>');
    expect(await second.text()).toBe('<html>home</html>');
    expect(mockHandle).toHaveBeenCalledTimes(1);
    expect(mockCache.put).toHaveBeenCalledTimes(1);
  });

  it('separates mobile and desktop cache keys', async () => {
    mockHandle.mockImplementation(async (req: unknown) => {
      const ua = (req as Request).headers.get('user-agent') || '';
      return new Response(ua.includes('Mobile') ? 'mobile' : 'desktop', {
        status: 200,
        headers: { 'Cache-Control': 'public, s-maxage=300' },
      });
    });

    const ctx = createContext();
    const desktop = await worker.fetch(
      new Request('https://toko.pinoka.my.id/', { headers: { 'user-agent': 'Mozilla/5.0' } }),
      {} as never,
      ctx as never
    );
    const mobile = await worker.fetch(
      new Request('https://toko.pinoka.my.id/', { headers: { 'user-agent': 'Mozilla/5.0 Mobile' } }),
      {} as never,
      ctx as never
    );
    await ctx.flush();

    expect(await desktop.text()).toBe('desktop');
    expect(await mobile.text()).toBe('mobile');
    expect(mockHandle).toHaveBeenCalledTimes(2);
  });

  it('bypasses cache when auth cookie, Set-Cookie, or private/no-store is present', async () => {
    mockHandle.mockResolvedValue(
      new Response('private', {
        status: 200,
        headers: { 'Cache-Control': 'private, no-store' },
      })
    );

    const ctx = createContext();
    await worker.fetch(
      new Request('https://pinoka.my.id/', { headers: { cookie: '__Secure-better-auth.session_token=x' } }),
      {} as never,
      ctx as never
    );
    expect(mockCache.match).not.toHaveBeenCalled();

    await worker.fetch(new Request('https://pinoka.my.id/'), {} as never, ctx as never);
    await ctx.flush();
    expect(mockCache.put).not.toHaveBeenCalled();

    mockHandle.mockResolvedValue(
      new Response('with-cookie', {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=60',
          'Set-Cookie': 'session=abc; HttpOnly',
        },
      })
    );
    await worker.fetch(new Request('https://pinoka.my.id/'), {} as never, ctx as never);
    await ctx.flush();
    expect(mockCache.put).not.toHaveBeenCalled();
  });
});
