import { describe, expect, it } from 'vitest'
import { isAudioBuffer, wavDurationSec } from '../../src/main/audio-format'

function wavBuffer(dataSize = 176_400, junkSize = 0): Buffer {
  const junkLength = junkSize ? 8 + junkSize + (junkSize % 2) : 0
  const buffer = Buffer.alloc(44 + junkLength + dataSize)
  buffer.write('RIFF', 0, 'ascii')
  buffer.writeUInt32LE(buffer.length - 8, 4)
  buffer.write('WAVE', 8, 'ascii')
  let offset = 12
  if (junkSize) {
    buffer.write('JUNK', offset, 'ascii')
    buffer.writeUInt32LE(junkSize, offset + 4)
    offset += junkLength
  }
  buffer.write('fmt ', offset, 'ascii')
  buffer.writeUInt32LE(16, offset + 4)
  buffer.writeUInt16LE(1, offset + 8)
  buffer.writeUInt16LE(2, offset + 10)
  buffer.writeUInt32LE(44_100, offset + 12)
  buffer.writeUInt32LE(176_400, offset + 16)
  buffer.writeUInt16LE(4, offset + 20)
  buffer.writeUInt16LE(16, offset + 22)
  offset += 24
  buffer.write('data', offset, 'ascii')
  buffer.writeUInt32LE(dataSize, offset + 4)
  return buffer
}

describe('проверка формата аудио', () => {
  it('находит fmt и data после служебного WAV-чанка', () => {
    const buffer = wavBuffer(176_400, 128)

    expect(isAudioBuffer('wav', buffer)).toBe(true)
    expect(wavDurationSec(buffer)).toBe(1)
  })

  it('отвергает картинку, переименованную в WAV', () => {
    const renamedImage = Buffer.from('89504e470d0a1a0a0000000000000000', 'hex')

    expect(isAudioBuffer('wav', renamedImage)).toBe(false)
  })

  it.each([
    ['mp3', Buffer.from('ID3\x04\x00\x00\x00\x00', 'binary')],
    ['flac', Buffer.from('fLaC0000', 'ascii')],
    ['ogg', Buffer.from('OggS0000', 'ascii')],
    ['m4a', Buffer.from('\x00\x00\x00\x18ftyp', 'binary')],
    ['aac', Buffer.from([0xff, 0xf1, 0, 0, 0, 0, 0, 0])]
  ])('принимает сигнатуру %s', (ext, buffer) => {
    expect(isAudioBuffer(ext, buffer)).toBe(true)
  })
})
