import { existsSync } from "node:fs";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

if (existsSync(".env") && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(".env");
}

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.SUPER_ADMIN_EMAIL || "superadmin@zoopcard.app").trim().toLowerCase();
  const username = (process.env.SUPER_ADMIN_USERNAME || "superadmin").trim().toLowerCase();
  const displayName = process.env.SUPER_ADMIN_NAME || "Zoopcard Super Admin";
  const password = process.env.SUPER_ADMIN_PASSWORD || "ChangeMe123!";

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      passwordHash,
      role: "SUPER_ADMIN",
      status: "ACTIVE",
      verified: true,
    },
    create: {
      email,
      username,
      displayName,
      passwordHash,
      role: "SUPER_ADMIN",
      status: "ACTIVE",
      verified: true,
      permissions: [],
    },
  });

  console.log(`Super Admin ready: ${user.email} (@${user.username})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
