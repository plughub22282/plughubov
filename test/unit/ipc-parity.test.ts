import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import ts from 'typescript'

const root = resolve(process.cwd())
const preloadPath = join(root, 'src', 'preload', 'index.ts')
const mainDir = join(root, 'src', 'main')

function readTypeScriptFiles(dir: string): Array<{ path: string; source: string }> {
  const files: Array<{ path: string; source: string }> = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...readTypeScriptFiles(path))
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      files.push({ path, source: readFileSync(path, 'utf8') })
    }
  }
  return files
}

function extractChannels(
  path: string,
  source: string,
  receiver: 'ipcRenderer' | 'ipcMain',
  method: 'invoke' | 'handle' | 'send' | 'on'
): Set<string> {
  const channels = new Set<string>()
  const sourceFile = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)

  function visit(node: ts.Node): void {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === receiver &&
      node.expression.name.text === method
    ) {
      const channel = node.arguments[0]
      if (channel && ts.isStringLiteralLike(channel)) channels.add(channel.text)
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return channels
}

function difference(left: Set<string>, right: Set<string>): string[] {
  return [...left].filter((channel) => !right.has(channel)).sort()
}

const preloadSource = readFileSync(preloadPath, 'utf8')
const mainSources = readTypeScriptFiles(mainDir)

function mainChannels(method: 'handle' | 'on'): Set<string> {
  const channels = new Set<string>()
  for (const file of mainSources) {
    for (const channel of extractChannels(file.path, file.source, 'ipcMain', method)) {
      channels.add(channel)
    }
  }
  return channels
}

describe('паритет IPC-каналов', () => {
  it('сопоставляет каждый invoke с handle в обе стороны', () => {
    const invoked = extractChannels(preloadPath, preloadSource, 'ipcRenderer', 'invoke')
    const handled = mainChannels('handle')

    expect(difference(invoked, handled), 'invoke без ipcMain.handle').toEqual([])
    expect(difference(handled, invoked), 'ipcMain.handle недостижим из preload').toEqual([])
  })

  it('сопоставляет оконные send с ipcMain.on в обе стороны', () => {
    const sent = extractChannels(preloadPath, preloadSource, 'ipcRenderer', 'send')
    const listened = mainChannels('on')

    expect(difference(sent, listened), 'send без ipcMain.on').toEqual([])
    expect(difference(listened, sent), 'ipcMain.on недостижим из preload').toEqual([])
  })
})
