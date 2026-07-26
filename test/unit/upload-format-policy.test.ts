import { describe, expect, it } from 'vitest'
import {
  AUDIO_FILE_EXTS,
  IMAGE_FILE_EXTS,
  allowedExtsForKind,
  bufferFromIpc,
  contentTypeForExt,
  isFlpBuffer,
  isFxpMagic,
  isImageMagic,
  isRarMagic,
  isVstPresetMagic
} from '../../src/main/upload-format-policy'

describe('преобразование IPC-буфера', () => {
  it('принимает только поддерживаемые представления байтов', () => {
    const source = Buffer.from([1, 2, 3])
    expect(bufferFromIpc(source)).toBe(source)

    const arrayBuffer = Uint8Array.from([4, 5]).buffer
    expect(bufferFromIpc(arrayBuffer)).toEqual(Buffer.from([4, 5]))
    expect(bufferFromIpc(new ArrayBuffer(0))).toEqual(Buffer.alloc(0))

    const viewSource = Uint8Array.from([8, 9, 10, 11])
    expect(bufferFromIpc(viewSource.subarray(1, 3))).toEqual(Buffer.from([9, 10]))
    expect(bufferFromIpc([12, 13])).toEqual(Buffer.from([12, 13]))
    expect(bufferFromIpc([-1])).toEqual(Buffer.from([255]))
  })

  it('отклоняет значения, которые только притворяются буферами', () => {
    expect(bufferFromIpc(null)).toBeNull()
    expect(bufferFromIpc(false)).toBeNull()
    expect(bufferFromIpc('байты')).toBeNull()
    expect(bufferFromIpc({ length: -1 })).toBeNull()
    expect(bufferFromIpc({
      buffer: new ArrayBuffer(4),
      byteOffset: 0,
      byteLength: 4
    })).toBeNull()
  })
})

describe('MIME-типы и допустимые расширения', () => {
  it.each([
    ['wav', 'audio/wav'],
    ['mp3', 'audio/mpeg'],
    ['flac', 'audio/flac'],
    ['ogg', 'audio/ogg'],
    ['m4a', 'audio/mp4'],
    ['aac', 'audio/aac'],
    ['zip', 'application/zip'],
    ['vstpreset', 'application/octet-stream'],
    ['fxp', 'application/octet-stream'],
    ['png', 'image/png'],
    ['jpg', 'image/jpeg'],
    ['jpeg', 'image/jpeg'],
    ['webp', 'image/webp'],
    ['exe', undefined]
  ])('сопоставляет %s с ожидаемым MIME', (ext, expected) => {
    expect(contentTypeForExt(ext)).toBe(expected)
  })

  it('разделяет форматы по типам контента', () => {
    expect([...allowedExtsForKind('plugin')]).toEqual(['zip'])
    expect([...allowedExtsForKind('flp')]).toEqual(['flp', 'zip'])
    expect([...allowedExtsForKind('template')]).toEqual(['flp', 'zip'])
    expect(allowedExtsForKind('loop')).toEqual(new Set([...AUDIO_FILE_EXTS, 'zip']))
    expect(allowedExtsForKind('drumkit')).toEqual(new Set([...AUDIO_FILE_EXTS, 'zip']))
    expect(allowedExtsForKind('beat')).toEqual(AUDIO_FILE_EXTS)
    expect([...allowedExtsForKind('preset')]).toEqual(['vstpreset', 'fxp', 'zip'])
    expect(allowedExtsForKind('unknown').size).toBe(0)
    expect(IMAGE_FILE_EXTS).toEqual(new Set(['png', 'jpg', 'jpeg', 'webp']))
  })
})

describe('anti-spoofing по магическим байтам', () => {
  it('принимает RAR4 и RAR5, но отклоняет переименованный ZIP', () => {
    expect(isRarMagic(Buffer.from('526172211a0700', 'hex'))).toBe(true)
    expect(isRarMagic(Buffer.from('526172211a070100', 'hex'))).toBe(true)
    expect(isRarMagic(Buffer.from('504b0304', 'hex'))).toBe(false)
  })

  it('принимает настоящий PNG, но отклоняет короткий и переименованный файл', () => {
    expect(isImageMagic('png', Buffer.from('89504e470d0a1a0a', 'hex'))).toBe(true)
    expect(isImageMagic('png', Buffer.from('89504e47', 'hex'))).toBe(false)
    expect(isImageMagic('png', Buffer.from('ffd8ff', 'hex'))).toBe(false)
  })

  it('принимает настоящий JPEG для обоих расширений и отклоняет PNG', () => {
    const jpeg = Buffer.from('ffd8ff', 'hex')
    expect(isImageMagic('jpg', jpeg)).toBe(true)
    expect(isImageMagic('jpeg', jpeg)).toBe(true)
    expect(isImageMagic('jpg', Buffer.from('ffd8', 'hex'))).toBe(false)
    expect(isImageMagic('jpeg', Buffer.from('89504e470d0a1a0a', 'hex'))).toBe(false)
  })

  it('принимает настоящий WEBP и отклоняет подменённые RIFF-заголовки', () => {
    const webp = Buffer.from('RIFF....WEBP', 'ascii')
    expect(isImageMagic('webp', webp)).toBe(true)
    expect(isImageMagic('webp', Buffer.from('RIFFWEBP', 'ascii'))).toBe(false)
    expect(isImageMagic('webp', Buffer.from('FAKE....WEBP', 'ascii'))).toBe(false)
    expect(isImageMagic('webp', Buffer.from('RIFF....WAVE', 'ascii'))).toBe(false)
    expect(isImageMagic('gif', Buffer.from('GIF89a', 'ascii'))).toBe(false)
  })

  it('принимает FL Studio project, но отклоняет короткий и переименованный PNG', () => {
    expect(isFlpBuffer(Buffer.from('FLhd123456789'))).toBe(true)
    expect(isFlpBuffer(Buffer.from('FLhd12345678'))).toBe(false)
    expect(isFlpBuffer(Buffer.from('89504e470d0a1a0a', 'hex'))).toBe(false)
  })

  it('различает VST3 preset, FXP и переименованные данные', () => {
    const vstPreset = Buffer.from('VST3payload')
    const fxp = Buffer.from('CcnKpayload')
    const png = Buffer.from('89504e470d0a1a0a', 'hex')

    expect(isVstPresetMagic(vstPreset)).toBe(true)
    expect(isVstPresetMagic(Buffer.from('VST'))).toBe(false)
    expect(isVstPresetMagic(png)).toBe(false)
    expect(isFxpMagic(fxp)).toBe(true)
    expect(isFxpMagic(Buffer.from('Ccn'))).toBe(false)
    expect(isFxpMagic(png)).toBe(false)
  })
})
