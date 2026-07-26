import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import ts from 'typescript'

const root = resolve(process.cwd())
const schemaPath = join(root, 'supabase', 'schema.sql')
const sourceRoots = [
  join(root, 'src', 'main'),
  join(root, 'supabase', 'functions')
]

type DatabaseReference = {
  file: string
  line: number
  table: string
  column?: string
}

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

function splitTopLevel(value: string): string[] {
  const parts: string[] = []
  let start = 0
  let depth = 0
  let quote = ''

  for (let index = 0; index < value.length; index += 1) {
    const character = value[index]
    if (quote) {
      if (character === quote && value[index - 1] !== '\\') quote = ''
      continue
    }
    if (character === "'" || character === '"') {
      quote = character
    } else if (character === '(') {
      depth += 1
    } else if (character === ')') {
      depth -= 1
    } else if (character === ',' && depth === 0) {
      parts.push(value.slice(start, index))
      start = index + 1
    }
  }

  parts.push(value.slice(start))
  return parts
}

function findClosingParenthesis(source: string, openingIndex: number): number {
  let depth = 0
  let quote = ''

  for (let index = openingIndex; index < source.length; index += 1) {
    const character = source[index]
    if (quote) {
      if (character === quote && source[index - 1] !== '\\') quote = ''
      continue
    }
    if (character === "'" || character === '"') {
      quote = character
    } else if (character === '(') {
      depth += 1
    } else if (character === ')') {
      depth -= 1
      if (depth === 0) return index
    }
  }

  throw new Error('В schema.sql не найдена закрывающая скобка CREATE TABLE.')
}

function parseSchema(source: string): Map<string, Set<string>> {
  const tables = new Map<string, Set<string>>()
  const createTable = /create\s+table\s+if\s+not\s+exists\s+public\.([a-z_][a-z0-9_]*)\s*\(/gi
  const ignoredDefinitions = new Set(['constraint', 'primary', 'unique', 'check', 'foreign', 'exclude'])

  for (const match of source.matchAll(createTable)) {
    const table = match[1]
    const openingIndex = match.index + match[0].lastIndexOf('(')
    const closingIndex = findClosingParenthesis(source, openingIndex)
    const columns = new Set<string>()

    const body = source.slice(openingIndex + 1, closingIndex).replace(/--.*$/gm, '')
    for (const definition of splitTopLevel(body)) {
      const column = definition.trim().match(/^"?([a-z_][a-z0-9_]*)"?\s+/i)?.[1]
      if (column && !ignoredDefinitions.has(column.toLowerCase())) columns.add(column)
    }
    tables.set(table, columns)
  }

  const alterTable = /alter\s+table\s+public\.([a-z_][a-z0-9_]*)\s+([\s\S]*?);/gi
  for (const match of source.matchAll(alterTable)) {
    const columns = tables.get(match[1])
    if (!columns) continue
    for (const columnMatch of match[2].matchAll(/add\s+column\s+if\s+not\s+exists\s+"?([a-z_][a-z0-9_]*)"?/gi)) {
      columns.add(columnMatch[1])
    }
  }

  return tables
}

function databaseTableFromExpression(expression: ts.Expression): string | undefined {
  if (
    ts.isCallExpression(expression) &&
    ts.isPropertyAccessExpression(expression.expression) &&
    expression.expression.name.text === 'from'
  ) {
    const receiver = expression.expression.expression
    const table = expression.arguments[0]
    if (
      ts.isIdentifier(receiver) &&
      receiver.text !== 'Array' &&
      receiver.text !== 'Buffer' &&
      table &&
      ts.isStringLiteralLike(table)
    ) {
      return table.text
    }
  }

  if (ts.isCallExpression(expression)) return databaseTableFromExpression(expression.expression)
  if (ts.isPropertyAccessExpression(expression)) return databaseTableFromExpression(expression.expression)
  return undefined
}

function addColumnsFromObject(
  references: DatabaseReference[],
  sourceFile: ts.SourceFile,
  path: string,
  table: string,
  expression: ts.Expression | undefined
): void {
  if (!expression || !ts.isObjectLiteralExpression(expression)) return
  for (const property of expression.properties) {
    if (!ts.isPropertyAssignment(property) && !ts.isShorthandPropertyAssignment(property)) continue
    const name = property.name
    const column = ts.isIdentifier(name) || ts.isStringLiteralLike(name) ? name.text : undefined
    if (!column) continue
    const line = sourceFile.getLineAndCharacterOfPosition(property.getStart(sourceFile)).line + 1
    references.push({ file: relative(root, path), line, table, column })
  }
}

function extractDatabaseReferences(path: string, source: string): DatabaseReference[] {
  const references: DatabaseReference[] = []
  const sourceFile = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  const columnMethods = new Set([
    'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'is', 'in',
    'contains', 'containedBy', 'overlaps', 'order'
  ])

  function visit(node: ts.Node): void {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text
      const table = databaseTableFromExpression(node.expression.expression)
      if (table) {
        const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
        if (method === 'from') {
          references.push({ file: relative(root, path), line, table })
        } else if (method === 'select') {
          const selection = node.arguments[0]
          if (selection && ts.isStringLiteralLike(selection) && selection.text !== '*') {
            for (const part of splitTopLevel(selection.text)) {
              const column = part.trim().match(/^(?:[a-z_][a-z0-9_]*:)?([a-z_][a-z0-9_]*)/i)?.[1]
              if (column) references.push({ file: relative(root, path), line, table, column })
            }
          }
        } else if (method === 'or') {
          const filter = node.arguments[0]
          if (filter && ts.isStringLiteralLike(filter)) {
            for (const part of splitTopLevel(filter.text)) {
              const column = part.trim().match(/^([a-z_][a-z0-9_]*)\./i)?.[1]
              if (column) references.push({ file: relative(root, path), line, table, column })
            }
          }
        } else if (columnMethods.has(method)) {
          const column = node.arguments[0]
          if (column && ts.isStringLiteralLike(column)) {
            references.push({ file: relative(root, path), line, table, column: column.text })
          }
        } else if (method === 'insert' || method === 'update' || method === 'upsert') {
          const payload = node.arguments[0]
          if (payload && ts.isArrayLiteralExpression(payload)) {
            for (const element of payload.elements) {
              addColumnsFromObject(references, sourceFile, path, table, element)
            }
          } else {
            addColumnsFromObject(references, sourceFile, path, table, payload)
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return references
}

describe('контракт кода с schema.sql', () => {
  it('не обращается к отсутствующим таблицам и колонкам', () => {
    const schema = parseSchema(readFileSync(schemaPath, 'utf8'))
    const references = sourceRoots.flatMap((dir) =>
      readTypeScriptFiles(dir).flatMap(({ path, source }) => extractDatabaseReferences(path, source))
    )
    const missing = references.flatMap((reference) => {
      const columns = schema.get(reference.table)
      if (!columns) return [`${reference.file}:${reference.line} — таблица ${reference.table}`]
      if (reference.column && !columns.has(reference.column)) {
        return [`${reference.file}:${reference.line} — колонка ${reference.table}.${reference.column}`]
      }
      return []
    })

    expect([...new Set(missing)].sort(), 'Ссылки на объекты, которых нет в supabase/schema.sql').toEqual([])
  })
})
