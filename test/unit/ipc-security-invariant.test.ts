import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import ts from 'typescript'

const root = resolve(process.cwd())
const mainDir = join(root, 'src', 'main')
const securityModule = join(mainDir, 'ipc-security.ts')

function readTypeScriptFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return readTypeScriptFiles(path)
    return entry.isFile() && entry.name.endsWith('.ts') ? [path] : []
  })
}

describe('единственная реализация доверия IPC', () => {
  it('не допускает копий isTrustedSender и rejectUntrustedSender вне ipc-security.ts', () => {
    const duplicates: string[] = []

    for (const path of readTypeScriptFiles(mainDir)) {
      if (path === securityModule) continue
      const sourceFile = ts.createSourceFile(
        path,
        readFileSync(path, 'utf8'),
        ts.ScriptTarget.Latest,
        true
      )

      function visit(node: ts.Node): void {
        if (
          ts.isFunctionDeclaration(node) &&
          node.name &&
          (node.name.text === 'isTrustedSender' || node.name.text === 'rejectUntrustedSender')
        ) {
          const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
          duplicates.push(`${relative(root, path)}:${line} — ${node.name.text}`)
        }
        ts.forEachChild(node, visit)
      }

      visit(sourceFile)
    }

    expect(duplicates, 'Найдена вторая реализация проверки доверенности IPC').toEqual([])
  })
})
