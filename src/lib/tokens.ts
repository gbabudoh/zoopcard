import { createHash, randomBytes, randomInt } from "node:crypto";

export function hashToken(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function generateVerificationToken(): { raw: string; hash: string } {
  const raw = randomBytes(32).toString("hex");
  return { raw, hash: hashToken(raw) };
}

export function generateSixDigitOtp(): { code: string; hash: string } {
  const code = String(randomInt(100000, 1000000));
  return { code, hash: hashToken(code) };
}
