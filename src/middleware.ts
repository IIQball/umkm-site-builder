import { defineMiddleware } from "astro:middleware";
import { InMemoryRateLimiter, extractClientIp } from "@/lib/utils/rate-limiter";
import { extractSubdomain } from "@/lib/domain";
import { errorLog } from "@/lib/utils/logger";

// Inisialisasi Rate Limiter untuk API:
// 1. Read (GET): Longgar untuk memuat data (30 request / menit)
const apiReadLimiter = new InMemoryRateLimiter(30, 60 * 1000);
// 2. Write (POST/PUT/DELETE): Ketat untuk mencegah spam klik (5 request / menit)
const apiWriteLimiter = new InMemoryRateLimiter(5, 60 * 1000);
// 3. Subdomain Check: Live availability check saat mengetik (60 request / menit)
const apiCheckSubdomainLimiter = new InMemoryRateLimiter(60, 60 * 1000);

const ROLE_MAP = [
  // Superadmin-only: platform settings, master categories, kurasi template, whitelist, user management
  { prefix: '/admin/settings', roles: ['superadmin'] },
  { prefix: '/admin/template-categories', roles: ['superadmin'] },
  { prefix: '/admin/business-categories', roles: ['superadmin'] },
  { prefix: '/admin/templates', roles: ['superadmin'] },
  { prefix: '/admin/whitelist', roles: ['superadmin'] },
  { prefix: '/admin/users', roles: ['superadmin', 'admin'] },
  { prefix: '/api/admin/settings', roles: ['superadmin'] },
  { prefix: '/api/admin/template-categories', roles: ['superadmin'] },
  { prefix: '/api/admin/business-categories', roles: ['superadmin'] },
  { prefix: '/api/admin/templates', roles: ['superadmin'] },
  { prefix: '/api/admin/whitelist', roles: ['superadmin'] },
  { prefix: '/api/admin/users', roles: ['superadmin', 'admin'] },

  // Admin & Superadmin general access
  { prefix: '/admin', roles: ['admin', 'superadmin'] },
  { prefix: '/api/admin', roles: ['admin', 'superadmin'] },

  // Superadmin specific prefix
  { prefix: '/superadmin', roles: ['superadmin'] },
  { prefix: '/api/superadmin', roles: ['superadmin'] },

  // Role-specific protected routes
  { prefix: '/dashboard', roles: ['tenant', 'admin', 'superadmin'] },
  { prefix: '/onboarding', roles: ['tenant', 'admin', 'superadmin'] },
  { prefix: '/builder', roles: ['designer', 'tenant', 'admin', 'superadmin'] },
  { prefix: '/designer', roles: ['designer', 'admin', 'superadmin'] },
  { prefix: '/checkout', roles: ['tenant', 'admin', 'superadmin'] },
  { prefix: '/settings', roles: ['tenant', 'designer', 'admin', 'superadmin'] },
];

async function apiJsonError(
  message: string,
  status = 500,
  details?: unknown,
  code?: string
): Promise<Response> {
  const { jsonError } = await import('@/lib/utils/api-handler');
  return jsonError(message, status, details, code);
}

function renderServiceUnavailableHtml(status: number, message: string): Response {
  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Layanan Sementara Terganggu - Pinoka</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#faf8f5;color:#1b1d1c;padding:24px}
    .card{max-width:440px;width:100%;background:#fff;border:1px solid #e7e2da;border-radius:16px;padding:28px;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.05)}
    h1{font-size:1.25rem;margin:0 0 8px}
    p{font-size:.9375rem;color:#555;line-height:1.5;margin:0 0 20px}
    a{display:inline-block;padding:10px 18px;border-radius:9999px;background:#1b1d1c;color:#fff;text-decoration:none;font-size:.875rem;font-weight:600}
  </style>
</head>
<body>
  <main class="card">
    <h1>Layanan Sedang Terganggu (${status})</h1>
    <p>${message}</p>
    <a href="/">Kembali ke Beranda</a>
  </main>
</body>
</html>`;

  return new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

function finalizeResponse(pathname: string, response: Response): Response {
  if (
    pathname.startsWith('/_astro/') ||
    pathname.startsWith('/images/') ||
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/fonts/')
  ) {
    response.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  }

  return response;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;

  try {
    if (import.meta.env.PROD && pathname.startsWith('/api/auth/')) {
      try {
        const { getAuth } = await import('@/lib/auth');
        await getAuth();
      } catch {
        return pathname.startsWith('/api/')
          ? apiJsonError('Layanan autentikasi tidak tersedia.', 503, undefined, 'SERVICE_UNAVAILABLE')
          : new Response('Layanan autentikasi tidak tersedia.', { status: 503 });
      }
    }
    // --- SUBDOMAIN DIRECT ROUTING ---
    // Toko publik hanya diakses langsung melalui subdomain.main-domain (tanpa prefix /storefront/)
    const host = context.request.headers.get('host') || context.url.host;
    const subdomain = extractSubdomain(host);
    context.locals.subdomain = subdomain;

    if (subdomain) {
      const isAssetOrFrameworkPath =
        pathname.includes('.') ||
        pathname.startsWith('/_astro/') ||
        pathname.startsWith('/_server-islands/') ||
        pathname.startsWith('/_actions/') ||
        pathname === '/_image' ||
        pathname.startsWith('/@');

      if (!pathname.startsWith('/api/') && !isAssetOrFrameworkPath) {
        if (pathname !== '/' && pathname !== '') {
          return new Response(null, { status: 404, statusText: 'Not Found' });
        }

        context.locals.user = null;
        context.locals.session = null;
        return finalizeResponse(pathname, await next());
      }
    }

    // --- RATE LIMITING LOGIC ---
    const method = context.request.method;
    if (pathname.startsWith('/api/') && method !== 'OPTIONS') {
      let socketAddress: string | undefined;
      try {
        socketAddress = context.clientAddress;
      } catch {
        socketAddress = undefined;
      }
      const clientIp = extractClientIp(context.request, socketAddress);

      let isAllowed = true;
      if (pathname === '/api/stores/check-subdomain') {
        isAllowed = apiCheckSubdomainLimiter.check(clientIp);
      } else if (method === 'GET') {
        isAllowed = apiReadLimiter.check(clientIp);
      } else {
        isAllowed = apiWriteLimiter.check(clientIp);
      }

      if (!isAllowed) {
        const res = await apiJsonError('Terlalu banyak permintaan. Silakan tunggu beberapa saat.', 429, undefined, 'RATE_LIMITED');
        res.headers.set('Retry-After', '60');
        return res;
      }
    }

    // --- AUTHENTICATION LOGIC ---
    const cookieHeader = context.request.headers.get('cookie') || '';
    if (!cookieHeader.includes('better-auth.')) {
      context.locals.user = null;
      context.locals.session = null;
    } else {
      try {
        const { auth } = await import('@/lib/auth');
        const session = await auth.api.getSession({
          headers: context.request.headers,
        });

        if (session?.user) {
          const [{ db, users }, { eq }] = await Promise.all([
            import('@/db'),
            import('drizzle-orm'),
          ]);
          const dbUser = await db.query.users.findFirst({
            where: eq(users.id, session.user.id),
            columns: { role: true, status: true },
          });
          if (dbUser?.status === 'active') {
            context.locals.user = { ...session.user, role: dbUser.role, status: dbUser.status } as App.User;
            context.locals.session = session.session;
          } else {
            context.locals.user = null;
            context.locals.session = null;
          }
        } else {
          context.locals.user = null;
          context.locals.session = null;
        }
      } catch (authError) {
        context.locals.user = null;
        context.locals.session = null;
        const { classifyServerError } = await import('@/lib/utils/error-sanitizer');
        const classifiedAuth = classifyServerError(authError);
        if (classifiedAuth.status >= 500) {
          errorLog('MIDDLEWARE_AUTH', {
            pathname,
            code: classifiedAuth.code,
            message: classifiedAuth.internalMessage,
          });
        }
      }
    }

    const user = context.locals.user;

    // Redirect legacy /superadmin/whitelist to unified user management
    if (pathname === '/superadmin/whitelist' || pathname === '/superadmin/whitelist/') {
      return context.redirect('/superadmin/users');
    }

    // Redirect privileged or designer users from general entry point /dashboard to their respective role homes
    if (pathname === '/dashboard' || pathname === '/dashboard/') {
      if (user?.role === 'superadmin') return context.redirect('/superadmin');
      if (user?.role === 'admin') return context.redirect('/admin');
      if (user?.role === 'designer') return context.redirect('/designer');
      if (user?.role === 'tenant') {
        const [{ db, stores }, { eq, and, isNull }, { isStoreFullyOnboarded }] = await Promise.all([
          import('@/db'),
          import('drizzle-orm'),
          import('@/services/stores/store.service'),
        ]);
        const tenantStore = await db.query.stores.findFirst({
          where: and(eq(stores.userId, user.id), isNull(stores.deletedAt)),
          columns: { id: true, subdomain: true, templateId: true, status: true },
        });
        if (!isStoreFullyOnboarded(tenantStore)) {
          return context.redirect('/onboarding');
        }
      }
    }

    // 2. Cek apakah rute saat ini termasuk dalam daftar proteksi
    const protectedRoute = ROLE_MAP.find(route => pathname.startsWith(route.prefix));

    if (protectedRoute) {
      if (!user) {
        if (pathname.startsWith('/api/')) {
          return apiJsonError('Silakan masuk terlebih dahulu untuk melanjutkan.', 401, undefined, 'UNAUTHORIZED');
        }
        if (pathname.startsWith('/builder/preview')) {
          const targetUrl = `${pathname}${context.url.search}`;
          return context.redirect(`/auth/login?redirect=${encodeURIComponent(targetUrl)}`);
        }
        return context.redirect('/401');
      }

      if ((user as { status?: string }).status === 'suspended') {
        if (pathname.startsWith('/api/')) {
          return apiJsonError('Akun Anda ditangguhkan.', 403, undefined, 'FORBIDDEN');
        }
        return context.redirect('/auth/login?error=account_suspended');
      }

      if (!protectedRoute.roles.includes(user.role as string)) {
        if (pathname.startsWith('/api/')) {
          return apiJsonError('Anda tidak memiliki izin mengakses sumber daya ini.', 403, undefined, 'FORBIDDEN');
        }
        return context.redirect('/403');
      }
    }

    // Jika bukan rute yang diproteksi, biarkan Astro yang menangani (termasuk 404)
    return finalizeResponse(pathname, await next());
  } catch (error) {
    const { classifyServerError } = await import('@/lib/utils/error-sanitizer');
    const classified = classifyServerError(error);
    errorLog('MIDDLEWARE', {
      pathname,
      method: context.request.method,
      status: classified.status,
      code: classified.code,
      message: classified.internalMessage,
      stack: classified.stack,
    });

    if (pathname.startsWith('/api/')) {
      return apiJsonError(classified.clientMessage, classified.status, classified.details, classified.code);
    }

    return renderServiceUnavailableHtml(classified.status, classified.clientMessage);
  }
});
