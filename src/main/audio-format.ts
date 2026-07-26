export function wavDurationSec(buffer: Buffer): number | null {
  if (buffer.length < 44) return null
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    return null
  }

  let offset = 12
  let byteRate = 0
  let dataSize = 0

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString('ascii', offset, offset + 4)
    const chunkSize = buffer.readUInt32LE(offset + 4)
    const dataOffset = offset + 8

    if (chunkId === 'fmt ' && chunkSize >= 16 && dataOffset + 16 <= buffer.length) {
      byteRate = buffer.readUInt32LE(dataOffset + 8)
    } else if (chunkId === 'data') {
      dataSize = Math.min(chunkSize, buffer.length - dataOffset)
      break
    }

    offset = dataOffset + chunkSize + (chunkSize % 2)
  }

  if (!byteRate || !dataSize) return null
  return dataSize / byteRate
}

export function isAudioBuffer(ext: string, buffer: Buffer): boolean {
  if (buffer.length < 8) return false
  if (ext === 'wav') return wavDurationSec(buffer) !== null
  if (ext === 'mp3') {
    return buffer.toString('ascii', 0, 3) === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
  }
  if (ext === 'flac') return buffer.toString('ascii', 0, 4) === 'fLaC'
  if (ext === 'ogg') return buffer.toString('ascii', 0, 4) === 'OggS'
  if (ext === 'm4a') return buffer.toString('ascii', 4, 8) === 'ftyp'
  if (ext === 'aac') return buffer[0] === 0xff && (buffer[1] & 0xf0) === 0xf0
  return false
}
