import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { stores } from '@/db/schema';
import { canManageStore, type AuthenticatedUser } from '@/lib/auth';
import { isStoreFullyOnboarded } from './store.service';

type ManagedStoreResult =
  | {
      store: NonNullable<Awaited<ReturnType<typeof findStoreWithOwner>>>;
      redirectTo: null;
    }
  | {
      store: null;
      redirectTo: string;
    };

async function findStoreWithOwner(whereClause: ReturnType<typeof and>) {
  return db.query.stores.findFirst({
    where: whereClause,
    with: {
      owner: {
        columns: { registeredBy: true },
      },
    },
  });
}

function getFallbackRedirect(user: AuthenticatedUser): string {
  if (user.role === 'superadmin') return '/superadmin';
  if (user.role === 'admin') return '/admin/merchants';
  return '/dashboard';
}

/**
 * Resolves and authorizes the store managed by the current tenant or assisting admin.
 */
export async function resolveManagedStore(
  user: AuthenticatedUser,
  storeIdParam: string | null,
  options: { requireOnboarded?: boolean } = {}
): Promise<ManagedStoreResult> {
  const { requireOnboarded = true } = options;
  if (!storeIdParam && user.role !== 'tenant') {
    return { store: null, redirectTo: getFallbackRedirect(user) };
  }

  const whereClause = storeIdParam
    ? and(eq(stores.id, storeIdParam), isNull(stores.deletedAt))
    : and(eq(stores.userId, user.id), isNull(stores.deletedAt));

  const store = await findStoreWithOwner(whereClause);
  if (!store) {
    return {
      store: null,
      redirectTo: storeIdParam ? getFallbackRedirect(user) : '/onboarding',
    };
  }

  const allowed = canManageStore(user, {
    userId: store.userId,
    registeredBy: store.registeredBy,
    ownerRegisteredBy: store.owner?.registeredBy ?? null,
  });

  if (!allowed) {
    return { store: null, redirectTo: getFallbackRedirect(user) };
  }

  if (requireOnboarded && !isStoreFullyOnboarded(store)) {
    return {
      store: null,
      redirectTo: storeIdParam ? `/onboarding?storeId=${store.id}` : '/onboarding',
    };
  }

  return { store, redirectTo: null };
}
