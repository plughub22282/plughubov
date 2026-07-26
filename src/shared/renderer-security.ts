export const STORAGE_PUBLIC_BASE_URL =
  process.env.STORAGE_PUBLIC_BASE_URL?.replace(/\/+$/, '') || 'https://plughub.s3.cloud.ru'

export function buildRendererCsp(isDev: boolean, devServerUrl?: string): string {
  const supabaseOrigin = 'https://*.supabase.co'
  const discordCdn = 'https://cdn.discordapp.com'
  const storageOrigin = new URL(STORAGE_PUBLIC_BASE_URL).origin
  const devConnect = isDev
    ? ` ${devServerUrl ? new URL(devServerUrl).origin : 'http://127.0.0.1:5173'} ws://127.0.0.1:* http://127.0.0.1:*`
    : ''
  const scriptSrc = isDev ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'" : "script-src 'self'"

  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabaseOrigin} ${storageOrigin} ${discordCdn}`,
    `media-src 'self' blob: ${supabaseOrigin} ${storageOrigin}`,
    `connect-src 'self'${devConnect}`,
    "font-src 'self' data:",
    "object-src 'none'",
    "frame-src 'none'",
    "worker-src 'self' blob:",
    "base-uri 'none'",
    "form-action 'none'"
  ].join('; ')
}
