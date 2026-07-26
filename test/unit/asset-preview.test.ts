import { describe, expect, it } from 'vitest'
import {
  buildWaveformPeaks,
  encodeWavPreview,
  findHighEnergyPreviewStart,
  makePreviewFileName
} from '../../src/renderer/src/components/asset-preview'

function audioBuffer(channels: Float32Array[], sampleRate: number): AudioBuffer {
  return {
    duration: channels[0].length / sampleRate,
    length: channels[0].length,
    numberOfChannels: channels.length,
    sampleRate,
    getChannelData: (channel: number) => channels[channel]
  } as AudioBuffer
}

describe('подготовка аудиопревью', () => {
  it('кодирует выбранный отрезок в PCM WAV', () => {
    const source = audioBuffer([new Float32Array([0, 0.5, -0.5, 1])], 4)
    const wav = encodeWavPreview(source, 0.25, 0.5)
    const view = new DataView(wav)

    expect(new TextDecoder().decode(wav.slice(0, 4))).toBe('RIFF')
    expect(new TextDecoder().decode(wav.slice(8, 12))).toBe('WAVE')
    expect(view.getUint32(24, true)).toBe(4)
    expect(view.getUint32(40, true)).toBe(4)
    expect(view.getInt16(44, true)).toBe(16383)
    expect(view.getInt16(46, true)).toBe(-16384)
  })

  it('нормализует амплитуды волны и выбирает энергичный участок после вступления', () => {
    const samples = new Float32Array(600)
    samples.fill(0.05, 0, 300)
    samples.fill(0.8, 300)
    const source = audioBuffer([samples], 10)

    expect(buildWaveformPeaks(source, 6)).toHaveLength(6)
    expect(Math.max(...buildWaveformPeaks(source, 6))).toBe(1)
    expect(findHighEnergyPreviewStart(source, 10)).toBeGreaterThanOrEqual(30)
  })

  it('формирует безопасное имя файла превью', () => {
    expect(makePreviewFileName('Night Beat 808!')).toBe('night-beat-808-preview.wav')
    expect(makePreviewFileName('Бит')).toBe('beat-preview.wav')
  })
})
