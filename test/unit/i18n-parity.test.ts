import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import ts from 'typescript'

const i18nPath = join(resolve(process.cwd()), 'src', 'renderer', 'src', 'i18n.tsx')

function dictionaryKeys(source: string): { ru: Set<string>; en: Set<string> } {
  const sourceFile = ts.createSourceFile(i18nPath, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  let dictionary: ts.ObjectLiteralExpression | undefined

  function visit(node: ts.Node): void {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'dictionaries' &&
      node.initializer &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      dictionary = node.initializer
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  if (!dictionary) throw new Error('В i18n.tsx не найден объект dictionaries.')

  function readLanguage(language: 'ru' | 'en'): Set<string> {
    const property = dictionary.properties.find((candidate) =>
      ts.isPropertyAssignment(candidate) &&
      ((ts.isIdentifier(candidate.name) && candidate.name.text === language) ||
        (ts.isStringLiteralLike(candidate.name) && candidate.name.text === language))
    )
    if (!property || !ts.isPropertyAssignment(property) || !ts.isObjectLiteralExpression(property.initializer)) {
      throw new Error(`В i18n.tsx не найден словарь ${language}.`)
    }
    return new Set(property.initializer.properties.flatMap((candidate) => {
      if (!ts.isPropertyAssignment(candidate)) return []
      const name = candidate.name
      return ts.isIdentifier(name) || ts.isStringLiteralLike(name) ? [name.text] : []
    }))
  }

  return { ru: readLanguage('ru'), en: readLanguage('en') }
}

function difference(left: Set<string>, right: Set<string>): string[] {
  return [...left].filter((key) => !right.has(key)).sort()
}

describe('полнота словарей i18n', () => {
  it('содержит одинаковые множества русских и английских ключей', () => {
    const { ru, en } = dictionaryKeys(readFileSync(i18nPath, 'utf8'))

    expect(difference(ru, en), 'Ключи без английского перевода').toEqual([])
    expect(difference(en, ru), 'Ключи без русского перевода').toEqual([])
  })
})
