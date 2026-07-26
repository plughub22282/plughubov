import { describe, expect, it } from 'vitest'
import {
  MAX_HASHTAGS,
  appendHashtagsToText,
  extractHashtagsFromText,
  formatHashtags,
  normalizeHashtags,
  stripTrailingHashtagLine
} from '../../src/shared/hashtags'

describe('normalizeHashtags', () => {
  it('нормализует строку, массив, разделители и дубликаты', () => {
    expect(normalizeHashtags('  ##House, БАСЫ; house  ')).toEqual({
      ok: true,
      tags: ['house', 'басы']
    })
    expect(normalizeHashtags(['#Lo-Fi', ' DRUMS '])).toEqual({
      ok: true,
      tags: ['lo-fi', 'drums']
    })
  })

  it.each([undefined, null, '', []])('возвращает пустой список для пустого ввода %j', (input) => {
    expect(normalizeHashtags(input)).toEqual({ ok: true, tags: [] })
  })

  it('удаляет недопустимые символы, сохраняя буквы, цифры, дефис и подчёркивание', () => {
    expect(normalizeHashtags('#D&B #кик_808 #Lo-Fi!')).toEqual({
      ok: true,
      tags: ['db', 'кик_808', 'lo-fi']
    })
  })

  it('отклоняет хештег из одного символа', () => {
    expect(normalizeHashtags('#a')).toEqual({
      ok: false,
      tags: [],
      error: 'Хештег должен быть длиннее одного символа.'
    })
  })

  it('отклоняет хештег длиннее 24 символов', () => {
    expect(normalizeHashtags('a'.repeat(25))).toEqual({
      ok: false,
      tags: [],
      error: 'Хештег не должен быть длиннее 24 символов.'
    })
  })

  it('отклоняет запрещённые слова после удаления разделителей и подмен символов', () => {
    expect(normalizeHashtags('s.h.$.i.t')).toEqual({
      ok: false,
      tags: [],
      error: 'В хештегах нельзя использовать запрещённые слова.'
    })
  })

  it('отклоняет больше пяти уникальных хештегов', () => {
    const input = Array.from({ length: MAX_HASHTAGS + 1 }, (_, index) => `tag${index}`).join(' ')

    expect(normalizeHashtags(input)).toEqual({
      ok: false,
      tags: [],
      error: `Можно добавить не больше ${MAX_HASHTAGS} хештегов.`
    })
  })
})

describe('форматирование хештегов в тексте', () => {
  it('форматирует список и извлекает хештеги из текста', () => {
    expect(formatHashtags(['house', 'кик_808'])).toBe('#house #кик_808')
    expect(extractHashtagsFromText('Трек #House и #кик_808, повтор #house')).toEqual(['house', 'кик_808'])
    expect(extractHashtagsFromText(null)).toEqual([])
  })

  it('добавляет новую строку хештегов и заменяет прежнюю хвостовую строку', () => {
    expect(appendHashtagsToText('Описание', ['house', 'bass'])).toBe('Описание\n\n#house #bass')
    expect(appendHashtagsToText('Описание\n\n#old #tags', ['new', 'tags'])).toBe('Описание\n\n#new #tags')
  })

  it('не меняет текст при пустом списке и удаляет только хвостовую строку', () => {
    expect(appendHashtagsToText('Описание  ', [])).toBe('Описание  ')
    expect(stripTrailingHashtagLine('Описание #внутри\nещё текст\n#tail #tag')).toBe('Описание #внутри\nещё текст')
    expect(stripTrailingHashtagLine('Текст без тегов')).toBe('Текст без тегов')
  })
})
