import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const root = resolve(process.cwd())

describe('CSP собранного renderer', () => {
  beforeAll(() => {
    const npmCli = process.env.npm_execpath
    if (!npmCli) throw new Error('Не найден путь к npm CLI.')
    execFileSync(process.execPath, [npmCli, 'run', 'build'], { cwd: root, stdio: 'pipe' })
  }, 120_000)

  it('встраивает строгую production-политику в index.html', () => {
    const html = readFileSync(join(root, 'out', 'renderer', 'index.html'), 'utf8')
    const content = html.match(
      /<meta[^>]+http-equiv=["']Content-Security-Policy["'][^>]+content=["']([^"']+)["'][^>]*>/i
    )?.[1]

    expect(content, 'В собранном renderer отсутствует meta Content-Security-Policy').toBeDefined()
    const normalized = content
      ?.replaceAll('&#39;', "'")
      .replaceAll('&quot;', '"')
      .replaceAll('&amp;', '&')
    const scriptSrc = normalized?.split(';').find((directive) => directive.trim().startsWith('script-src'))
    expect(scriptSrc?.trim()).toBe("script-src 'self'")
    expect(scriptSrc).not.toContain("'unsafe-inline'")
    expect(scriptSrc).not.toContain("'unsafe-eval'")
  })

  it('собирает редко открываемые разделы в отдельные чанки', () => {
    const files = readdirSync(join(root, 'out', 'renderer', 'assets'))
    expect(files).toEqual(expect.arrayContaining([
      expect.stringMatching(/^AssetMarket-.*\.js$/),
      expect.stringMatching(/^Vladon-.*\.js$/),
      expect.stringMatching(/^UploadPlugin-.*\.js$/),
      expect.stringMatching(/^AdminCatalogUpload-.*\.js$/),
      expect.stringMatching(/^KeyManager-.*\.js$/),
      expect.stringMatching(/^vendor-react-.*\.js$/)
    ]))
    expect(files.some((file) => /^vendor-icons-.*\.js$/.test(file))).toBe(false)
  })
})
