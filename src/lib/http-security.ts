/* ============================================================================
   Proteções de transporte: CSRF (Origin x Host da própria requisição) e IP.
   Funciona em produção, preview e localhost sem depender de URL configurada.
   ============================================================================ */

/**
 * Em rotas que alteram dados, exige que o Origin seja exatamente a origem
 * da própria requisição (scheme do proxy + header Host).
 * Origin ausente ou diferente => rejeitado.
 */
export function assertSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;

  // A Vercel define x-forwarded-proto; em localhost usamos http.
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0].trim() || "http";

  try {
    const received = new URL(origin);
    const expected = new URL(`${proto}://${host}`);
    return received.origin === expected.origin;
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
