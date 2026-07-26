import { describe, expect, it } from 'vitest'
import { buildRendererCsp, STORAGE_PUBLIC_BASE_URL } from '../../src/shared/renderer-security'

describe('buildRendererCsp', () => {
  it('не разрешает inline/eval-скрипты и внешние подключения в production', () => {
    const csp = buildRendererCsp(false)

    expect(csp).toContain("script-src 'self'")
    expect(csp).toContain("connect-src 'self'")
    expect(csp).not.toContain("'unsafe-eval'")
    expect(csp).not.toContain('localhost')
  })

  it('добавляет только переданный dev server для HMR', () => {
    const csp = buildRendererCsp(true, 'http://127.0.0.1:5173/')

    expect(csp).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval'")
    expect(csp).toContain('http://127.0.0.1:5173')
    expect(csp).toContain('ws://127.0.0.1:*')
  })

  it('использует согласованный публичный адрес хранилища', () => {
    expect(STORAGE_PUBLIC_BASE_URL).toBe('https://plughub.s3.cloud.ru')
    expect(buildRendererCsp(false)).toContain(STORAGE_PUBLIC_BASE_URL)
  })
})
