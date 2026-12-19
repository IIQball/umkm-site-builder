import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('astro:middleware', () => ({ defineMiddleware: (handler: unknown) => handler }));
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: vi.fn().mockResolvedValue(null) } }, getAuth: vi.fn() }));
vi.mock('@/services/stores/store.service', () => ({ isStoreFullyOnboarded: vi.fn() }));

let onRequest: typeof import('@/middleware').onRequest;

beforeAll(async () => {
  ({ onRequest } = await import('@/middleware'));
});

describe('public hostname routing', () => {
  it.each([
    ['pinoka.my.id', null],
    ['kopi.pinoka.my.id', 'kopi'],
  ])('routes %s directly through / with locals.subdomain=%s and no /storefront rewrite', async (host, expectedSubdomain) => {
    const request = new Request(`https://${host}/`);
    const locals: Record<string, unknown> = {};
    const rewrite = vi.fn();
    const next = vi.fn(async () => new Response('OK'));

    const response = await onRequest({ url: new URL(request.url), request, locals, rewrite } as never, next);

    expect((response as Response).status).toBe(200);
    expect(rewrite).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
    expect(locals.subdomain).toBe(expectedSubdomain);
  });

  it.each(['/storefront/kopi', '/storefront', '/dashboard', '/admin', '/unknown'])(
    'returns 404 on tenant subdomain for non-root path %s',
    async (path) => {
      const request = new Request(`https://kopi.pinoka.my.id${path}`);
      const locals: Record<string, unknown> = {};
      const next = vi.fn(async () => new Response('OK'));

      const response = await onRequest({ url: new URL(request.url), request, locals } as never, next);

      expect((response as Response).status).toBe(404);
      expect(next).not.toHaveBeenCalled();
    }
  );

  it.each(['/_astro/app.js', '/api/storefront/catalog?subdomain=kopi', '/favicon.svg'])(
    'allows asset and API path %s on tenant subdomain',
    async (path) => {
      const request = new Request(`https://kopi.pinoka.my.id${path}`);
      const locals: Record<string, unknown> = {};
      const next = vi.fn(async () => new Response('OK'));

      const response = await onRequest({ url: new URL(request.url), request, locals } as never, next);

      expect((response as Response).status).toBe(200);
      expect(next).toHaveBeenCalledTimes(1);
    }
  );
});

describe('framework response caching', () => {
  it.each(['/_server-islands/example', '/_actions/example', '/_image'])('preserves the framework cache policy for %s', async path => {
    const request = new Request(`https://example.test${path}`);
    const response = await onRequest({ url: new URL(request.url), request, locals: {} } as never, async () => new Response('dynamic', { headers: { 'Cache-Control': 'private, no-store' } }));
    expect((response as Response).headers.get('cache-control')).toBe('private, no-store');
  });
});

describe('anonymous session lookup bypass', () => {
  it('skips auth.api.getSession when no better-auth cookie is present, and checks when present', async () => {
    const { auth } = await import('@/lib/auth');
    const getSessionMock = auth.api.getSession as unknown as ReturnType<typeof vi.fn>;
    getSessionMock.mockClear();

    const anonReq = new Request('https://pinoka.my.id/');
    const anonLocals: Record<string, unknown> = {};
    await onRequest({ url: new URL(anonReq.url), request: anonReq, locals: anonLocals } as never, async () => new Response('OK'));
    expect(getSessionMock).not.toHaveBeenCalled();
    expect(anonLocals.user).toBeNull();

    const authReq = new Request('https://pinoka.my.id/', {
      headers: { cookie: '__Secure-better-auth.session_token=abc' },
    });
    const authLocals: Record<string, unknown> = {};
    await onRequest({ url: new URL(authReq.url), request: authReq, locals: authLocals } as never, async () => new Response('OK'));
    expect(getSessionMock).toHaveBeenCalledTimes(1);
  });
});
