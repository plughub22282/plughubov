export const BEAT_PREVIEW_SECONDS = 30

const DROP_SEARCH_MIN_SKIP_SECONDS = 15
const DROP_SEARCH_PREFERRED_SKIP_SECONDS = 30
const DROP_ANALYSIS_BLOCK_SECONDS = 0.5

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function makePreviewFileName(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'beat'
  return `${slug}-preview.wav`
}

export function createAudioContext(errorMessage: string): AudioContext {
  const AudioContextCtor =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext

  if (!AudioContextCtor) {
    throw new Error(errorMessage)
  }

  return new AudioContextCtor()
}

function writeAscii(view: DataView, offset: number, value: string): void {
  for (let i = 0; i < value.length; i++) {
    view.setUint8(offset + i, value.charCodeAt(i))
  }
}

export function encodeWavPreview(buffer: AudioBuffer, startSec: number, durationSec: number): ArrayBuffer {
  const sampleRate = buffer.sampleRate
  const channelCount = Math.max(1, Math.min(2, buffer.numberOfChannels))
  const startFrame = Math.floor(startSec * sampleRate)
  const frameCount = Math.min(Math.round(durationSec * sampleRate), buffer.length - startFrame)
  const bytesPerSample = 2
  const blockAlign = channelCount * bytesPerSample
  const byteRate = sampleRate * blockAlign
  const dataSize = frameCount * blockAlign
  const out = new ArrayBuffer(44 + dataSize)
  const view = new DataView(out)

  writeAscii(view, 0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeAscii(view, 8, 'WAVE')
  writeAscii(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channelCount, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, byteRate, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeAscii(view, 36, 'data')
  view.setUint32(40, dataSize, true)

  const channels = Array.from({ length: channelCount }, (_, ch) => buffer.getChannelData(ch))
  let offset = 44

  for (let frame = 0; frame < frameCount; frame++) {
    for (let ch = 0; ch < channelCount; ch++) {
      const sample = clamp(channels[ch][startFrame + frame] ?? 0, -1, 1)
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += bytesPerSample
    }
  }

  return out
}

function measureBlockEnergy(
  channels: Float32Array[],
  startFrame: number,
  endFrame: number
): { energy: number; peak: number } {
  const frameCount = Math.max(1, endFrame - startFrame)
  const step = Math.max(1, Math.floor(frameCount / 320))
  let sumSquares = 0
  let samples = 0
  let peak = 0

  for (let frame = startFrame; frame < endFrame; frame += step) {
    for (let ch = 0; ch < channels.length; ch++) {
      const value = channels[ch][frame] ?? 0
      const abs = Math.abs(value)
      peak = Math.max(peak, abs)
      sumSquares += value * value
      samples++
    }
  }

  return {
    energy: samples > 0 ? sumSquares / samples : 0,
    peak
  }
}

export function buildWaveformPeaks(buffer: AudioBuffer, barCount = 96): number[] {
  const channelCount = Math.max(1, Math.min(2, buffer.numberOfChannels))
  const channels = Array.from({ length: channelCount }, (_, ch) => buffer.getChannelData(ch))
  const samplesPerBar = Math.max(1, Math.floor(buffer.length / barCount))
  const peaks: number[] = []

  for (let i = 0; i < barCount; i++) {
    const start = i * samplesPerBar
    const end = i === barCount - 1 ? buffer.length : Math.min(buffer.length, start + samplesPerBar)
    const { energy, peak } = measureBlockEnergy(channels, start, end)
    const rms = Math.sqrt(energy)
    peaks.push(Math.pow(rms * 0.82 + peak * 0.18, 0.58))
  }

  const maxPeak = Math.max(...peaks, 0.01)
  return peaks.map((peak) => clamp(peak / maxPeak, 0.08, 1))
}

export function findHighEnergyPreviewStart(buffer: AudioBuffer, durationSec = BEAT_PREVIEW_SECONDS): number {
  const maxStartSec = Math.max(0, buffer.duration - durationSec)
  if (maxStartSec <= 0) return 0

  const searchStartSec = Math.min(DROP_SEARCH_MIN_SKIP_SECONDS, maxStartSec)
  const channelCount = Math.max(1, Math.min(2, buffer.numberOfChannels))
  const channels = Array.from({ length: channelCount }, (_, ch) => buffer.getChannelData(ch))
  const blockFrames = Math.max(1, Math.floor(buffer.sampleRate * DROP_ANALYSIS_BLOCK_SECONDS))
  const blockCount = Math.max(1, Math.ceil(buffer.length / blockFrames))
  const energies = new Float64Array(blockCount)

  for (let block = 0; block < blockCount; block++) {
    const startFrame = block * blockFrames
    const endFrame = Math.min(buffer.length, startFrame + blockFrames)
    const { energy } = measureBlockEnergy(channels, startFrame, endFrame)
    energies[block] = energy
  }

  const prefix = new Float64Array(blockCount + 1)
  for (let i = 0; i < blockCount; i++) {
    prefix[i + 1] = prefix[i] + energies[i]
  }

  const windowBlocks = Math.max(1, Math.round(durationSec / DROP_ANALYSIS_BLOCK_SECONDS))
  const firstBlock = Math.max(0, Math.floor(searchStartSec / DROP_ANALYSIS_BLOCK_SECONDS))
  const lastBlock = Math.max(
    firstBlock,
    Math.min(blockCount - windowBlocks, Math.floor(maxStartSec / DROP_ANALYSIS_BLOCK_SECONDS))
  )
  let bestBlock = firstBlock
  let bestScore = -1

  for (let block = firstBlock; block <= lastBlock; block++) {
    const endBlock = Math.min(blockCount, block + windowBlocks)
    const averageEnergy = (prefix[endBlock] - prefix[block]) / Math.max(1, endBlock - block)
    const blockStartSec = block * DROP_ANALYSIS_BLOCK_SECONDS
    const introPreference = clamp(
      blockStartSec / DROP_SEARCH_PREFERRED_SKIP_SECONDS,
      0.85,
      1
    )
    const score = averageEnergy * introPreference
    if (score > bestScore) {
      bestScore = score
      bestBlock = block
    }
  }

  return clamp(bestBlock * DROP_ANALYSIS_BLOCK_SECONDS, 0, maxStartSec)
}
