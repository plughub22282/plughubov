import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyTheme, THEMES } from '../../src/renderer/src/utils/theme'

afterEach(() => {
  vi.unstubAllGlobals()
})

function fakeDocument(dataset: Record<string, string>): void {
  vi.stubGlobal('document', { documentElement: { dataset } })
}

describe('applyTheme', () => {
  it('устанавливает выбранную тему в dataset корневого элемента', () => {
    const dataset: Record<string, string> = {}
    fakeDocument(dataset)

    applyTheme('pearl')

    expect(dataset.theme).toBe('pearl')
  })

  it.each(['carbon', ''])('удаляет атрибут для базовой темы %j', (theme) => {
    const dataset = { theme: 'pearl' }
    fakeDocument(dataset)

    applyTheme(theme)

    expect(dataset).not.toHaveProperty('theme')
  })
})

describe('THEMES', () => {
  it('содержит темы, которые понимает applyTheme', () => {
    expect(THEMES.map((theme) => theme.id)).toEqual(['carbon', 'pearl'])
    expect(THEMES.every((theme) => theme.preview.length > 0 && theme.accent.startsWith('#'))).toBe(true)
  })
})
