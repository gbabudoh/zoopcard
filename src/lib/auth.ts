import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { hashToken } from "./tokens";
import { sendWelcomeEmail } from "./mailer";
import { getCurrentRequestMeta, isIpBlocked, recordSecurityEvent } from "./security.server";

const baseAdapter = PrismaAdapter(prisma);

async function generateUniqueUsername(email?: string | null, name?: string | null): Promise<string> {
  const seed = (email?.split("@")[0] || name || "zooper")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 18) || "zooper";

  const existing = await prisma.user.findUnique({ where: { username: seed } });
  if (!existing) return seed;

  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `${seed}_${suffix}`;
}

function toAdapterUser(user: {
  id: string;
  email: string;
  displayName: string;
  avatar: string | null;
  emailVerified: Date | null;
} | null) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.displayName,
    image: user.avatar,
    emailVerified: user.emailVerified,
  };
}

const adapter = {
  ...baseAdapter,
  async createUser(data: {
    email: string;
    name?: string | null;
    image?: string | null;
    emailVerified?: Date | null;
  }) {
    const username = await generateUniqueUsername(data.email, data.name);
    const created = await prisma.user.create({
      data: {
        email: data.email.trim().toLowerCase(),
        username,
        displayName: data.name?.trim() || username,
        avatar: data.image ?? null,
        emailVerified: data.emailVerified ?? new Date(),
      },
    });
    // New OAuth (Google) account — send the welcome email, best-effort.
    sendWelcomeEmail({
      to: created.email,
      displayName: created.displayName,
      appUrl: process.env.NEXTAUTH_URL || "https://zoopcard.com",
    }).catch((err) => console.error("Welcome email error:", err));
    return toAdapterUser(created)!;
  },
  async getUser(id: string) {
    const user = await prisma.user.findUnique({ where: { id } });
    return toAdapterUser(user);
  },
  async getUserByEmail(email: string) {
    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    return toAdapterUser(user);
  },
  async getUserByAccount(provider_providerAccountId: {
    provider: string;
    providerAccountId: string;
  }) {
    const account = await prisma.account.findUnique({
      where: { provider_providerAccountId },
      include: { user: true },
    });
    return toAdapterUser(account?.user ?? null);
  },
  async updateUser(data: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    emailVerified?: Date | null;
  }) {
    const updated = await prisma.user.update({
      where: { id: data.id },
      data: {
        ...(data.name !== undefined && data.name !== null ? { displayName: data.name } : {}),
        ...(data.email !== undefined && data.email !== null
          ? { email: data.email.trim().toLowerCase() }
          : {}),
        ...(data.image !== undefined ? { avatar: data.image } : {}),
        ...(data.emailVerified !== undefined ? { emailVerified: data.emailVerified } : {}),
      },
    });
    return toAdapterUser(updated)!;
  },
  async linkAccount(data: {
    userId: string;
    type: string;
    provider: string;
    providerAccountId: string;
    refresh_token?: string;
    access_token?: string;
    expires_at?: number;
    token_type?: string;
    scope?: string;
    id_token?: string;
    session_state?: string;
  }) {
    await prisma.account.create({
      data: {
        userId: data.userId,
        type: data.type,
        provider: data.provider,
        providerAccountId: data.providerAccountId,
        refresh_token: data.refresh_token ?? null,
        access_token: data.access_token ?? null,
        expires_at: typeof data.expires_at === "number" ? data.expires_at : null,
        token_type: data.token_type ?? null,
        scope: data.scope ?? null,
        id_token: data.id_token ?? null,
        session_state: typeof data.session_state === "string" ? data.session_state : null,
      },
    });
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: adapter as never,
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    newUser: "/register",
    error: "/login",
  },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      allowDangerousEmailAccountLinking: true,
    }),
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        otpCode: { label: "Verification Code", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const meta = await getCurrentRequestMeta();
        if (await isIpBlocked(meta.ipAddress)) {
          return null;
        }

        const normalizedEmail = String(credentials.email).trim().toLowerCase();
        const user = await prisma.user.findUnique({
          where: { email: normalizedEmail },
        });

        if (!user || !user.passwordHash || user.status === "SUSPENDED") {
          await recordSecurityEvent({
            userId: user?.id ?? null,
            email: normalizedEmail,
            eventType: "LOGIN_FAILED",
            meta,
            baseRisk: 20,
            aiSummary: "Sign-in blocked (unknown or suspended account)",
          });
          return null;
        }

        const passwordMatch = await bcrypt.compare(
          String(credentials.password),
          user.passwordHash
        );

        if (!passwordMatch) {
          await recordSecurityEvent({
            userId: user.id,
            email: user.email,
            eventType: "LOGIN_FAILED",
            meta,
            baseRisk: 25,
            aiSummary: "Invalid password attempt",
          });
          return null;
        }

        const otpCode = typeof credentials.otpCode === "string" ? credentials.otpCode.trim() : "";

        // Admin / Super Admin login on /admin/login can authenticate without OTP,
        // while standard USER accounts must verify email + 6-digit OTP.
        if (user.role === "USER") {
          if (!user.emailVerified || !/^\d{6}$/.test(otpCode)) {
            return null;
          }

          const otpRecord = await prisma.loginOtp.findFirst({
            where: { userId: user.id },
            orderBy: { createdAt: "desc" },
          });

          if (!otpRecord || otpRecord.expiresAt < new Date() || otpRecord.attempts >= 5) {
            await recordSecurityEvent({
              userId: user.id,
              email: user.email,
              eventType: "LOGIN_FAILED",
              meta,
              baseRisk: 30,
              aiSummary: "Expired or locked 6-digit OTP attempt",
            });
            return null;
          }

          if (otpRecord.codeHash !== hashToken(otpCode)) {
            await prisma.loginOtp.update({
              where: { id: otpRecord.id },
              data: { attempts: { increment: 1 } },
            });
            await recordSecurityEvent({
              userId: user.id,
              email: user.email,
              eventType: "LOGIN_FAILED",
              meta,
              baseRisk: 25,
              aiSummary: "Incorrect 6-digit OTP entered",
            });
            return null;
          }

          await prisma.loginOtp.deleteMany({ where: { userId: user.id } });
        }

        if (user.status === "DEACTIVATED") {
          await prisma.user.update({
            where: { id: user.id },
            data: { status: "ACTIVE" },
          });
        }

        await recordSecurityEvent({
          userId: user.id,
          email: user.email,
          eventType: "LOGIN_SUCCESS",
          meta,
        });

        return {
          id: user.id,
          email: user.email,
          name: user.displayName,
          image: user.avatar,
          role: user.role,
          status: "ACTIVE",
          permissions: user.permissions,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google" && user?.email) {
        const meta = await getCurrentRequestMeta();
        if (await isIpBlocked(meta.ipAddress)) {
          return false;
        }
        const existing = await prisma.user.findUnique({
          where: { email: user.email.trim().toLowerCase() },
          select: { id: true, status: true, emailVerified: true },
        });
        if (existing?.status === "SUSPENDED") {
          return false;
        }
        if (existing) {
          if (!existing.emailVerified || existing.status === "DEACTIVATED") {
            await prisma.user.update({
              where: { id: existing.id },
              data: {
                ...(existing.emailVerified ? {} : { emailVerified: new Date() }),
                ...(existing.status === "DEACTIVATED" ? { status: "ACTIVE" } : {}),
              },
            });
          }
          await recordSecurityEvent({
            userId: existing.id,
            email: user.email,
            eventType: "LOGIN_SUCCESS",
            meta,
            aiSummary: "Signed in via Google OAuth",
          });
        }
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        const u = user as {
          id: string;
          role?: string;
          status?: string;
          permissions?: string[];
          sessionVersion?: number;
        };
        token.id = u.id;
        if (u.role) {
          token.role = u.role;
          token.status = u.status ?? "ACTIVE";
          token.permissions = u.permissions ?? [];
          token.sessionVersion = u.sessionVersion ?? 1;
        } else if (u.id) {
          const dbUser = await prisma.user.findUnique({
            where: { id: u.id },
            select: { role: true, status: true, permissions: true, sessionVersion: true },
          });
          token.role = dbUser?.role ?? "USER";
          token.status = dbUser?.status ?? "ACTIVE";
          token.permissions = dbUser?.permissions ?? [];
          token.sessionVersion = dbUser?.sessionVersion ?? 1;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token?.id && session.user) {
        const dbCheck = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { status: true, sessionVersion: true, role: true, permissions: true },
        });
        if (
          !dbCheck ||
          dbCheck.status !== "ACTIVE" ||
          (typeof token.sessionVersion === "number" &&
            dbCheck.sessionVersion !== token.sessionVersion)
        ) {
          return { ...session, user: undefined } as unknown as typeof session;
        }

        const sUser = session.user as {
          id: string;
          role?: string;
          status?: string;
          permissions?: string[];
        };
        sUser.id = token.id as string;
        sUser.role = dbCheck.role;
        sUser.status = dbCheck.status;
        sUser.permissions = dbCheck.permissions;
      }
      return session;
    },
  },
});
