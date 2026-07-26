import { readFile, rename, rm, writeFile } from 'node:fs/promises'

export interface CachedJsonFile<T> {
  read: () => Promise<T>
  write: (value: T) => Promise<void>
  update: (updater: (current: T) => T) => Promise<T>
}

export function createCachedJsonFile<T>(
  filePath: string,
  fallback: () => T,
  normalize: (value: unknown) => T = (value) => value as T
): CachedJsonFile<T> {
  let cached: T | undefined
  let readInFlight: Promise<T> | null = null
  let writeQueue = Promise.resolve()

  const readCurrent = (): Promise<T> => {
    if (cached !== undefined) return Promise.resolve(cached)
    if (readInFlight) return readInFlight

    readInFlight = readFile(filePath, 'utf-8')
      .then((raw) => normalize(JSON.parse(raw)))
      .catch(() => fallback())
      .then((value) => {
        cached = value
        return value
      })
      .finally(() => {
        readInFlight = null
      })
    return readInFlight
  }

  const enqueue = <R>(operation: () => Promise<R>): Promise<R> => {
    const pending = writeQueue.then(operation)
    writeQueue = pending.then(() => undefined, () => undefined)
    return pending
  }

  const writeAtomic = async (value: T): Promise<void> => {
    const temporaryPath = `${filePath}.tmp`
    if (readInFlight) await readInFlight
    cached = undefined
    try {
      await writeFile(temporaryPath, JSON.stringify(value, null, 2), 'utf-8')
      await rename(temporaryPath, filePath)
      cached = value
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => undefined)
      throw error
    }
  }

  return {
    async read() {
      await writeQueue
      return readCurrent()
    },
    write(value) {
      return enqueue(() => writeAtomic(value))
    },
    update(updater) {
      return enqueue(async () => {
        const current = await readCurrent()
        const next = updater(current)
        await writeAtomic(next)
        return next
      })
    }
  }
}
