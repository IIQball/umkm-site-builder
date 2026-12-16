import type { APIRoute } from 'astro';
import { db, users, sessions, tenantInvitations, activityLogs, adminWhitelist, designers, wallets } from '@/db/index';
import { getAuthenticatedUser, isAuthorizedAdmin, auth } from '@/lib/auth';
import { attachInternalSignupRole } from '@/lib/auth/internal-role';
import { manualUserRegistrationSchema } from '@/schemas/admin';
import { handleApiRoute, jsonSuccess, validate, AppError } from '@/lib/utils';
import { and, eq, isNull } from 'drizzle-orm';

export const POST: APIRoute = async (context): Promise<Response> => {
  return handleApiRoute(async () => {
    const user = await getAuthenticatedUser(context.request);
    
    // Only Admin or Superadmin can manually register users
    if (!user || !isAuthorizedAdmin(user)) {
      throw new AppError('Admin access required', 403);
    }

    const body = await context.request.json().catch(() => ({}));
    const validated = validate(manualUserRegistrationSchema, body);

    // Prevent Admin from registering another Admin or Designer
    if (user.role === 'admin' && validated.role !== 'tenant') {
      throw new AppError(`Sebagai Admin, Anda hanya diizinkan untuk mendaftarkan merchant (tenant). Hanya Superadmin yang dapat mendaftarkan role ${validated.role}.`, 403);
    }

    // Tenant registration by Admin/Superadmin: immediately active via phone number (no email/password verification required)
    if (validated.role === 'tenant') {
      const existingPhone = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.phone, validated.phone), isNull(users.deletedAt)))
        .limit(1);

      if (existingPhone.length > 0) {
        throw new AppError('Nomor HP sudah terdaftar di sistem', 400);
      }

      const newUserId = crypto.randomUUID();
      await db.insert(users).values({
        id: newUserId,
        name: validated.name,
        phone: validated.phone,
        email: null,
        emailVerified: false,
        role: 'tenant',
        status: 'active',
        registeredBy: user.id,
      });

      await db.insert(activityLogs).values({
        id: crypto.randomUUID(),
        userId: user.id,
        action: 'Register Merchant',
        details: {
          phone: validated.phone,
          name: validated.name,
          targetRole: 'tenant',
          registrationMode: 'phone_direct_active',
        },
      });

      return jsonSuccess(
        {
          id: newUserId,
          name: validated.name,
          phone: validated.phone,
          status: 'active',
        },
        200,
        'Akun merchant berhasil didaftarkan dan langsung aktif'
      );
    }

    // Check if email already exists (Admin / Designer invitation flow)
    const existing = await db.select().from(users).where(eq(users.email, validated.email)).limit(1);
    if (existing.length > 0) {
      throw new AppError('Email is already registered in the system', 400);
    }

    // For all roles created by admin/superadmin, generate a secure random password
    const finalPassword = crypto.randomUUID() + crypto.randomUUID()

    // Create user via BetterAuth API so password is encrypted correctly.
    // IMPORTANT: Do NOT include `registeredBy` in the signUpEmail body.
    // If present, the user.create.before hook will set status='pending', which
    // then causes the session.create.before hook to throw ACCOUNT_PENDING_ACTIVATION
    // before we can delete the session — resulting in a 500 error.
    // We set registeredBy, role, and status manually via DB update immediately after.
    let newUserId = '';
    try {
      const res = await auth.api.signUpEmail({
        body: {
          name: validated.name,
          email: validated.email,
          password: finalPassword as string,
        },
        // Empty Headers so it doesn't set cookies on the admin's browser session
        headers: attachInternalSignupRole(new Headers(), validated.role),
      }) as unknown as { user?: { id: string } };
      
      if (res && res.user) {
        newUserId = res.user.id;

        // Immediately set status=pending and registeredBy BEFORE the session is used
        await db.update(users).set({ 
          role: validated.role,
          status: 'pending',
          registeredBy: user.id
        }).where(eq(users.id, newUserId));

        if (validated.role === 'designer') {
          await db.insert(designers).values({ userId: newUserId, isVerified: true }).onConflictDoNothing();
          await db.insert(wallets).values({ id: `wal_${crypto.randomUUID()}`, userId: newUserId, balance: 0 }).onConflictDoNothing();
        }

        // Delete any session created by signUpEmail to prevent auto-login
        await db.delete(sessions).where(eq(sessions.userId, newUserId));

        // Clean up any orphaned invitations for this email to prevent duplicates
        await db.delete(tenantInvitations).where(eq(tenantInvitations.email, validated.email));

        // Insert invitation record so it appears in the pending dashboard
        const invId = crypto.randomUUID();
        const token = crypto.randomUUID();
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 24);

        await db.insert(tenantInvitations).values({
          id: invId,
          name: validated.name,
          email: validated.email,
          token: token,
          invitedBy: user.id,
          expiresAt: expiresAt,
        });

        // If registered user is an admin, also insert into adminWhitelist table
        if (validated.role === 'admin') {
          const existingWhitelist = await db
            .select()
            .from(adminWhitelist)
            .where(eq(adminWhitelist.email, validated.email))
            .limit(1);

          if (existingWhitelist.length === 0) {
            await db.insert(adminWhitelist).values({
              id: crypto.randomUUID(),
              email: validated.email,
              role: 'admin',
              addedBy: user.id,
            });
          }
        }

        // Add activity log
        await db.insert(activityLogs).values({
          id: crypto.randomUUID(),
          userId: user.id,
          action: `Register ${validated.role === 'admin' ? 'Admin' : validated.role === 'designer' ? 'Designer' : 'Merchant'}`,
          details: { email: validated.email, targetRole: validated.role },
        });

        // Activation email is triggered client-side after this response succeeds
      } else {
        throw new AppError('Failed to create user account', 500);
      }
    } catch (e: unknown) {
      if (e instanceof AppError) throw e;
      throw e;
    }

    return jsonSuccess({ id: newUserId, email: validated.email });
  });
};
