import { describe, expect, it } from 'vitest'
import { gradientFor } from '../../src/renderer/src/utils/placeholderArt'

describe('gradientFor', () => {
  it('возвращает одинаковый градиент для одного seed', () => {
    expect(gradientFor('asset-42')).toBe(gradientFor('asset-42'))
  })

  it('возвращает градиент только из палитры тёмных плейсхолдеров', () => {
    const allowed = new Set([
      'linear-gradient(160deg, #3b3350, #211d2e)',
      'linear-gradient(160deg, #2b3a45, #181f26)',
      'linear-gradient(160deg, #402e35, #231a1e)',
      'linear-gradient(160deg, #2f3a34, #1a211d)',
      'linear-gradient(160deg, #3a3228, #211c17)',
      'linear-gradient(160deg, #33303f, #1c1a22)'
    ])

    for (const seed of ['', 'plugin', 'asset-42', 'луп-808']) {
      expect(allowed.has(gradientFor(seed))).toBe(true)
    }
  })
})
