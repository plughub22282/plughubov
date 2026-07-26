import { describe, expect, it, vi } from 'vitest'
import { persistSettings } from '../../src/renderer/src/utils/settings-save'

describe('persistSettings', () => {
  it('показывает ошибку и не показывает успешное сохранение при отказе main', async () => {
    const statuses: string[] = []
    const errors: string[] = []
    const save = vi.fn().mockResolvedValue({
      ok: false,
      error: 'Некорректный путь к папке VST3.'
    })

    await persistSettings(
      save,
      (status) => statuses.push(status),
      (error) => errors.push(error),
      'Не удалось сохранить'
    )

    expect(statuses).toEqual(['saving', 'error'])
    expect(statuses).not.toContain('saved')
    expect(errors).toEqual(['', 'Некорректный путь к папке VST3.'])
  })

  it('показывает ошибку и не показывает успешное сохранение при отказе IPC', async () => {
    const statuses: string[] = []
    const errors: string[] = []
    const save = vi.fn().mockRejectedValue(new Error('IPC недоступен'))

    await persistSettings(
      save,
      (status) => statuses.push(status),
      (error) => errors.push(error),
      'Не удалось сохранить'
    )

    expect(statuses).toEqual(['saving', 'error'])
    expect(statuses).not.toContain('saved')
    expect(errors).toEqual(['', 'Не удалось сохранить'])
  })
})
