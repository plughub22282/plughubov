import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, describe, expect, it } from 'vitest'
import { createCachedJsonFile } from '../../src/main/cached-json-file'

const temporaryDirectories: string[] = []

async function temporaryFile(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'plughub-json-store-'))
  temporaryDirectories.push(directory)
  return join(directory, 'state.json')
}

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) =>
    rm(directory, { recursive: true, force: true })
  ))
})

describe('createCachedJsonFile', () => {
  it('читает файл один раз и возвращает значение из памяти', async () => {
    const filePath = await temporaryFile()
    await writeFile(filePath, JSON.stringify({ value: 1 }), 'utf-8')
    const store = createCachedJsonFile(filePath, () => ({ value: 0 }))

    await expect(store.read()).resolves.toEqual({ value: 1 })
    await writeFile(filePath, JSON.stringify({ value: 2 }), 'utf-8')
    await expect(store.read()).resolves.toEqual({ value: 1 })
  })

  it('после записи возвращает новое значение и не оставляет временный файл', async () => {
    const filePath = await temporaryFile()
    const store = createCachedJsonFile(filePath, () => ({ value: 0 }))

    await store.write({ value: 3 })

    await expect(store.read()).resolves.toEqual({ value: 3 })
    await expect(readFile(filePath, 'utf-8')).resolves.toBe('{\n  "value": 3\n}')
    await expect(readFile(`${filePath}.tmp`, 'utf-8')).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('сохраняет конкурентные обновления последовательно', async () => {
    const filePath = await temporaryFile()
    const store = createCachedJsonFile<Record<string, string>>(filePath, () => ({}))

    await Promise.all([
      store.update((current) => ({ ...current, first: '1' })),
      store.update((current) => ({ ...current, second: '2' }))
    ])

    await expect(store.read()).resolves.toEqual({ first: '1', second: '2' })
    await expect(readFile(filePath, 'utf-8').then(JSON.parse)).resolves.toEqual({
      first: '1',
      second: '2'
    })
  })

  it('использует резервное значение для отсутствующего или повреждённого файла', async () => {
    const missingPath = await temporaryFile()
    const damagedPath = await temporaryFile()
    await writeFile(damagedPath, '{', 'utf-8')

    await expect(createCachedJsonFile(missingPath, () => ({ ok: true })).read())
      .resolves.toEqual({ ok: true })
    await expect(createCachedJsonFile(damagedPath, () => ({ ok: true })).read())
      .resolves.toEqual({ ok: true })
  })
})
