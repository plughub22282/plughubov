export function buildReferralInviteLink(siteUrlValue: string | undefined, code: string | undefined): string | undefined {
  if (!siteUrlValue?.trim() || !code?.trim()) return undefined
  try {
    const url = new URL(siteUrlValue)
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.pathname !== '/' && url.pathname !== '')
    ) {
      return undefined
    }
    return `${url.origin}/r/${encodeURIComponent(code.trim())}`
  } catch {
    return undefined
  }
}
