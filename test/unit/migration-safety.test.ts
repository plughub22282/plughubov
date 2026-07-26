import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const schema = readFileSync(resolve('supabase/schema.sql'), 'utf8')
const baseline = readFileSync(
  resolve('supabase/migrations/20260727000000_baseline.sql'),
  'utf8'
)
const dropRedundantKindIndex = readFileSync(
  resolve('supabase/migrations/20260727000100_drop_redundant_community_kind_index.sql'),
  'utf8'
)
const comparisonScript = readFileSync(
  resolve('supabase/test/compare-baseline.ps1'),
  'utf8'
)
const migrationSmokeScript = readFileSync(
  resolve('supabase/test/migration-smoke.ps1'),
  'utf8'
)
const ciWorkflow = readFileSync(resolve('.github/workflows/ci.yml'), 'utf8')

const destructiveSql = /^\s*(drop|truncate)\b|^\s*alter\b.*\bdrop\b/i

describe('безопасность baseline-миграции', () => {
  it('не содержит деструктивных операций', () => {
    expect(baseline.split(/\r?\n/).filter((line) => destructiveSql.test(line))).toEqual([])
  })

  it('сохраняет исходный индекс, который удаляется только следующей миграцией', () => {
    expect(baseline).toContain('create index if not exists community_plugins_kind_idx')
    expect(dropRedundantKindIndex.trim()).toBe(
      'drop index if exists public.community_plugins_kind_idx;'
    )
    expect(schema).toContain('drop index if exists public.community_plugins_kind_idx;')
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

describe('проверка миграций в CI', () => {
  it('применяет все SQL-миграции по имени на чистой базе', () => {
    expect(migrationSmokeScript).toContain("Get-ChildItem -LiteralPath $migrationsPath -Filter '*.sql'")
    expect(migrationSmokeScript).toContain('Sort-Object Name')
    expect(migrationSmokeScript).toContain('/workspace/supabase/test/bootstrap.sql')
    expect(migrationSmokeScript).toContain("foreach ($migration in $migrations)")
  })

  it('запускается в CI вместе с прежней проверкой schema.sql', () => {
    expect(ciWorkflow).toContain('./supabase/test/schema-smoke.ps1')
    expect(ciWorkflow).toContain('./supabase/test/migration-smoke.ps1')
  })
})
