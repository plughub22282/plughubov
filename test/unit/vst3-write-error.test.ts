import { describe, expect, it } from 'vitest'
import {
  VST3_WRITE_PERMISSION_ERROR,
  mapVst3WriteError
} from '../../src/main/vst3-write-error'
import { toSafeError } from '../../src/main/errors'

describe('mapVst3WriteError', () => {
  it.each(['EPERM', 'EACCES'])('заменяет %s на понятное сообщение', (code) => {
    const source = Object.assign(new Error(`${code}: access denied`), { code })

    const mapped = mapVst3WriteError(source)

    expect(mapped).toBeInstanceOf(Error)
    expect((mapped as Error).message).toBe(VST3_WRITE_PERMISSION_ERROR)
    expect(toSafeError(mapped, 'Не удалось установить плагин.')).toBe(VST3_WRITE_PERMISSION_ERROR)
  })

  it('не изменяет ошибки, не связанные с правами записи', () => {
    const source = Object.assign(new Error('ENOSPC: no space left'), { code: 'ENOSPC' })

    expect(mapVst3WriteError(source)).toBe(source)
  })
})
