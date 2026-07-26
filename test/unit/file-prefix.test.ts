import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, describe, expect, it } from 'vitest'
import { readFilePrefix } from '../../src/main/file-prefix'

const temporaryDirectories: string[] = []

async function temporaryFile(data: Buffer): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'plughub-prefix-'))
  temporaryDirectories.push(directory)
  const filePath = join(directory, 'sample.bin')
  await writeFile(filePath, data)
  return filePath
}

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) =>
    rm(directory, { recursive: true, force: true })
  ))
})

describe('readFilePrefix', () => {
  it('читает только заданное число начальных байтов', async () => {
    const filePath = await temporaryFile(Buffer.from('0123456789'))

    await expect(readFilePrefix(filePath, 4)).resolves.toEqual(Buffer.from('0123'))
  })

  it('возвращает фактическую длину короткого файла', async () => {
    const filePath = await temporaryFile(Buffer.from('abc'))

    await expect(readFilePrefix(filePath, 64)).resolves.toEqual(Buffer.from('abc'))
  })
})
