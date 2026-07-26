export const VST3_WRITE_PERMISSION_ERROR =
  'У приложения нет прав на запись в выбранную папку VST3. Выберите пользовательскую папку VST3 в настройках.'

function isWritePermissionError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error)) return false
  const code = (error as { code?: unknown }).code
  return code === 'EPERM' || code === 'EACCES'
}

export function mapVst3WriteError(error: unknown): unknown {
  return isWritePermissionError(error)
    ? new Error(VST3_WRITE_PERMISSION_ERROR)
    : error
}

export function withVst3WriteError<T>(write: () => T): T {
  try {
    return write()
  } catch (error) {
    throw mapVst3WriteError(error)
  }
}
