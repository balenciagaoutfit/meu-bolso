/* ============================================================================
   Proteções de transporte: CSRF (Origin/Host) e IP da Vercel.
   ============================================================================ */

/** Em mutações, exige Origin igual ao domínio configurado (ou Host). */
export function assertSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // chamadas sem Origin (ex.: curl) — a sessão ainda é exigida

  let expected: string;
  try {
    expected = new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").origin;
  } catch {
    return false;
  }

  try {
    return new URL(origin).origin === expected;
  } catch {
    return false;
  }
}

/** IP real fornecido pela Vercel (nunca confiar em header arbitrário do cliente). */
export function getClientIp(request: Request): string {
  const real = request.headers.get("x-real-ip");
  if (real) return real.trim().slice(0, 64);
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim().slice(0, 64);
  return "unknown";
}
