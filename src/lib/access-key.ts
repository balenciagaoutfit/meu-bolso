/* ============================================================================
   Código de acesso -> HMAC-SHA256 (nunca texto puro, never logs)
   O pepper é segredo somente do servidor (ACCESS_PEPPER).
   ============================================================================ */

import crypto from "node:crypto";

export function getAccessPepper(): string {
  const pepper = process.env.ACCESS_PEPPER;
  if (!pepper || pepper.length < 32) {
    throw new Error("ACCESS_PEPPER não configurado ou muito curto");
  }
  return pepper;
}

/** Hash HMAC idêntico ao da função SQL mb_migrate_legacy(). */
export function hashAccessCode(code: string): string {
  return crypto
    .createHmac("sha256", getAccessPepper())
    .update(code, "utf8")
    .digest("hex");
}

/** Comparação em tempo constante de dois hashes hex. */
export function safeHashCompare(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

/** Comparação em tempo constante para senhas de admin. */
export function safeTextCompare(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

/** Código novo com 16 caracteres alfanuméricos (~95 bits de entropia). */
export function generateAccessCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(16);
  let out = "";
  for (let i = 0; i < 16; i++) out += chars[bytes[i] % chars.length];
  return out;
}
