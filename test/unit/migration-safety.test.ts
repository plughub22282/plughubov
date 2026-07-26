import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const schema = readFileSync(resolve('supabase/schema.sql'), 'utf8')
const baseline = readFileSync(
  resolve('supabase/migrations/20260727000000_baseline.sql'),
  'utf8'
)
const comparisonScript = readFileSync(
  resolve('supabase/test/compare-baseline.ps1'),
  'utf8'
)

const destructiveSql = /^\s*(drop|truncate)\b|^\s*alter\b.*\bdrop\b/i

describe('безопасность baseline-миграции', () => {
  it('не содержит деструктивных операций', () => {
    expect(baseline.split(/\r?\n/).filter((line) => destructiveSql.test(line))).toEqual([])
  })

  it('совпадает со schema.sql после исключения деструктивных строк', () => {
    const expected = schema
      .split(/\r?\n/)
      .filter((line) => !destructiveSql.test(line))
      .join('\n')
    expect(baseline.replace(/\r\n/g, '\n').trimEnd()).toBe(expected.trimEnd())
  })
})

describe('read-only сверка production', () => {
  it('читает только обязательные системные каталоги в read-only транзакциях', () => {
    for (const catalog of ['pg_tables', 'pg_indexes', 'pg_proc', 'pg_policies']) {
      expect(comparisonScript).toContain(catalog)
    }
    expect(comparisonScript).toContain('begin transaction read only;')
    expect(comparisonScript).toContain('rollback;')
  })

  it('не содержит SQL-команд изменения данных или структуры', () => {
    expect(comparisonScript).not.toMatch(
      /\b(insert|update|delete|drop|truncate|alter|create|grant|revoke)\b/i
    )
  })
})
