import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { hashToken } from "./tokens";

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
    return {
      id: created.id,
      email: created.email,
      name: created.displayName,
      image: created.avatar,
      emailVerified: created.emailVerified,
    };
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: adapter as never,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    newUser: "/register",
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

        const normalizedEmail = String(credentials.email).trim().toLowerCase();
        const user = await prisma.user.findUnique({
          where: { email: normalizedEmail },
        });

        if (!user || !user.passwordHash || user.status === "SUSPENDED") return null;

        const passwordMatch = await bcrypt.compare(
          String(credentials.password),
          user.passwordHash
        );

        if (!passwordMatch) return null;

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
            return null;
          }

          if (otpRecord.codeHash !== hashToken(otpCode)) {
            await prisma.loginOtp.update({
              where: { id: otpRecord.id },
              data: { attempts: { increment: 1 } },
            });
            return null;
          }

          await prisma.loginOtp.deleteMany({ where: { userId: user.id } });
        }

        return {
          id: user.id,
          email: user.email,
          name: user.displayName,
          image: user.avatar,
          role: user.role,
          status: user.status,
          permissions: user.permissions,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google" && user?.email) {
        const existing = await prisma.user.findUnique({
          where: { email: user.email.trim().toLowerCase() },
          select: { id: true, status: true, emailVerified: true },
        });
        if (existing?.status === "SUSPENDED") {
          return false;
        }
        if (existing && !existing.emailVerified) {
          await prisma.user.update({
            where: { id: existing.id },
            data: { emailVerified: new Date() },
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
        };
        token.id = u.id;
        if (u.role) {
          token.role = u.role;
          token.status = u.status ?? "ACTIVE";
          token.permissions = u.permissions ?? [];
        } else if (u.id) {
          const dbUser = await prisma.user.findUnique({
            where: { id: u.id },
            select: { role: true, status: true, permissions: true },
          });
          token.role = dbUser?.role ?? "USER";
          token.status = dbUser?.status ?? "ACTIVE";
          token.permissions = dbUser?.permissions ?? [];
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token?.id && session.user) {
        const sUser = session.user as {
          id: string;
          role?: string;
          status?: string;
          permissions?: string[];
        };
        sUser.id = token.id as string;
        sUser.role = (token.role as string) ?? "USER";
        sUser.status = (token.status as string) ?? "ACTIVE";
        sUser.permissions = Array.isArray(token.permissions)
          ? (token.permissions as string[])
          : [];
      }
      return session;
    },
  },
});
