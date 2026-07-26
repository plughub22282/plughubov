export type SettingsSaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export interface SettingsSaveResult {
  ok: boolean
  error?: string
}

export interface SettingsSaveOutcome {
  status: 'saved' | 'error'
  error: string
}

export function resolveSettingsSaveResult(
  result: SettingsSaveResult,
  fallbackError: string
): SettingsSaveOutcome {
  if (result.ok) return { status: 'saved', error: '' }
  return {
    status: 'error',
    error: result.error?.trim() || fallbackError
  }
}

export async function persistSettings(
  save: () => Promise<SettingsSaveResult>,
  setStatus: (status: SettingsSaveStatus) => void,
  setError: (error: string) => void = () => undefined,
  fallbackError = '',
  onSettled: () => void = () => undefined
): Promise<SettingsSaveOutcome> {
  let outcome: SettingsSaveOutcome
  setStatus('saving')
  setError('')
  try {
    outcome = resolveSettingsSaveResult(await save(), fallbackError)
  } catch {
    outcome = { status: 'error', error: fallbackError }
  } finally {
    onSettled()
  }
  setError(outcome.error)
  setStatus(outcome.status)
  return outcome
}
