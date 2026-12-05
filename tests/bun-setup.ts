// Ensure bun test never connects to a real external database, matching vitest.config.ts
process.env.DATABASE_URL = 'postgresql://mock:mock@localhost:5432/mock';

// Preserve unmocked auth helpers before any test file overrides '@/lib/auth' in Bun's shared registry
import { auth, getAuth, getAuthenticatedUser } from '../src/lib/auth';

(globalThis as Record<string, unknown>).__PINOKA_REAL_AUTH__ = {
  auth,
  getAuth,
  getAuthenticatedUser,
};
