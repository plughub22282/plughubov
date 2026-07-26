const RAR4_MAGIC = '526172211a0700'
const RAR5_MAGIC = '526172211a070100'

export const AUDIO_FILE_EXTS = new Set(['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac'])
export const IMAGE_FILE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp'])

export function bufferFromIpc(value: unknown): Buffer | null {
  if (!value) return null
  if (Buffer.isBuffer(value)) return value
  if (value instanceof ArrayBuffer) return Buffer.from(value)
  if (ArrayBuffer.isView(value)) {
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength)
  }
  if (Array.isArray(value)) return Buffer.from(value)
  return null
}

export function contentTypeForExt(ext: string): string | undefined {
  if (ext === 'wav') return 'audio/wav'
  if (ext === 'mp3') return 'audio/mpeg'
  if (ext === 'flac') return 'audio/flac'
  if (ext === 'ogg') return 'audio/ogg'
  if (ext === 'm4a') return 'audio/mp4'
  if (ext === 'aac') return 'audio/aac'
  if (ext === 'zip') return 'application/zip'
  if (ext === 'vstpreset' || ext === 'fxp') return 'application/octet-stream'
  if (ext === 'png') return 'image/png'
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg'
  if (ext === 'webp') return 'image/webp'
  return undefined
}

export function isRarMagic(buffer: Buffer): boolean {
  const hex = buffer.toString('hex')
  return hex.startsWith(RAR4_MAGIC) || hex.startsWith(RAR5_MAGIC)
}

export function isImageMagic(ext: string, buffer: Buffer): boolean {
  if (ext === 'png') return buffer.length >= 8 && buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
  if (ext === 'jpg' || ext === 'jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  if (ext === 'webp') {
    return buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
  }
  return false
}

export function isFlpBuffer(buffer: Buffer): boolean {
  return buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'FLhd'
}

// .vstpreset (VST3) начинается с ASCII-магии «VST3»; .fxp (VST2 preset) — с чанк-ID «CcnK».
export function isVstPresetMagic(buffer: Buffer): boolean {
  return buffer.length >= 4 && buffer.toString('ascii', 0, 4) === 'VST3'
}

export function isFxpMagic(buffer: Buffer): boolean {
  return buffer.length >= 4 && buffer.toString('ascii', 0, 4) === 'CcnK'
}

export function allowedExtsForKind(kind: string): Set<string> {
  if (kind === 'plugin') return new Set(['zip'])
  if (kind === 'flp') return new Set(['flp', 'zip'])
  if (kind === 'template') return new Set(['flp', 'zip'])
  if (kind === 'loop') return new Set([...AUDIO_FILE_EXTS, 'zip'])
  if (kind === 'drumkit') return new Set([...AUDIO_FILE_EXTS, 'zip'])
  if (kind === 'beat') return new Set(AUDIO_FILE_EXTS)
  if (kind === 'preset') return new Set(['vstpreset', 'fxp', 'zip'])
  return new Set()
}
