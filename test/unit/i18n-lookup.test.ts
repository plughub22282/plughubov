import { describe, expect, it } from 'vitest'
import { resolveTranslation } from '../../src/renderer/src/i18n-lookup'

describe('resolveTranslation', () => {
  it('возвращает строку выбранного словаря', () => {
    expect(resolveTranslation({ greeting: 'Hello' }, 'en', 'greeting', true)).toBe('Hello')
  })

  it('в разработке явно сообщает об отсутствующем переводе', () => {
    expect(() => resolveTranslation({}, 'en', 'greeting', true))
      .toThrow('Отсутствует перевод «greeting» для языка «en».')
  })

  it('в production показывает ключ без подстановки другого языка', () => {
    expect(resolveTranslation({}, 'en', 'greeting', false)).toBe('greeting')
  })
})
