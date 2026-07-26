import {
  MAX_EXTRACTED_FILES,
  MAX_SINGLE_FILE_BYTES,
  MAX_TOTAL_UNCOMPRESSED_BYTES
} from './zip-validation'

export interface ZipEntryLike {
  fileName: string
  uncompressedSize: number
  externalFileAttributes: number
}

function isSymlinkEntry(entry: ZipEntryLike): boolean {
  const mode = (entry.externalFileAttributes >> 16) & 0xffff
  return (mode & 0xf000) === 0xa000
}

export function makeZipExtractionGuard(): (entry: ZipEntryLike) => void {
  let entryCount = 0
  let totalBytes = 0
  return (entry: ZipEntryLike): void => {
    const isDirectory = entry.fileName.endsWith('/')
    if (!isDirectory && isSymlinkEntry(entry)) {
      throw new Error('Символические ссылки внутри ZIP-архива запрещены.')
    }
    // extract-zip создаёт каталог до onEntry, поэтому лимит должен учитывать
    // каждую запись central directory, а не только обычные файлы.
    entryCount += 1
    if (entryCount > MAX_EXTRACTED_FILES) {
      throw new Error('В архиве слишком много файлов.')
    }
    if (isDirectory) return
    const size = Number(entry.uncompressedSize) || 0
    if (size > MAX_SINGLE_FILE_BYTES) {
      throw new Error('Файл внутри архива слишком большой.')
    }
    totalBytes += size
    if (totalBytes > MAX_TOTAL_UNCOMPRESSED_BYTES) {
      throw new Error('Содержимое архива превышает допустимый размер.')
    }
  }
}
