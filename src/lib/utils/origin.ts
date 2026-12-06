/**
 * Resolves the active request origin (protocol + host) safely across local dev and Vercel proxies.
 */
export function resolveOriginFromHeaders(
  headerGetter: { get(name: string): string | null },
  fallbackUrl?: string
): string {
  const forwardedHost = headerGetter.get('x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || headerGetter.get('host')?.split(',')[0]?.trim()
  const forwardedProto = headerGetter.get('x-forwarded-proto')?.split(',')[0]?.trim()
  const originHeader = headerGetter.get('origin')

  if (originHeader && !originHeader.includes('null')) {
    return originHeader.replace(/\/$/, '')
  }

  if (host) {
    const proto = forwardedProto || (host.includes('localhost') || host.startsWith('127.') ? 'http' : 'https')
    return `${proto}://${host}`
  }

  if (fallbackUrl) {
    try {
      return new URL(fallbackUrl).origin
    } catch {
      // ignore invalid URL
    }
  }

  return (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')
}
