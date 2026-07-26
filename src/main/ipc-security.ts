import { BrowserWindow, type IpcMainInvokeEvent } from 'electron'

/**
 * Проверяет принадлежность отправителя живому главному окну. Если обработчик
 * зарегистрирован для конкретного окна, expectedWindow не позволяет главному
 * фрейму другого BrowserWindow вызвать этот обработчик.
 */
export function isTrustedSender(
  event: IpcMainInvokeEvent,
  expectedWindow?: BrowserWindow
): boolean {
  const senderWindow = BrowserWindow.fromWebContents(event.sender)
  if (!senderWindow || (expectedWindow && senderWindow !== expectedWindow)) return false
  return !senderWindow.isDestroyed() &&
    event.senderFrame?.top === senderWindow.webContents.mainFrame
}

export function rejectUntrustedSender(
  event: IpcMainInvokeEvent,
  expectedWindow?: BrowserWindow
): { ok: false; error: string } | null {
  if (isTrustedSender(event, expectedWindow)) return null
  console.warn('[security] blocked IPC from untrusted sender:', event.senderFrame?.url ?? 'unknown')
  return { ok: false, error: 'Недоверенный источник IPC-вызова.' }
}
