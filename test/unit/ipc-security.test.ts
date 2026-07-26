import { afterEach, describe, expect, it, vi } from 'vitest'
import type { IpcMainInvokeEvent } from 'electron'

vi.mock('electron', () => ({
  BrowserWindow: {
    fromWebContents: vi.fn()
  }
}))

import { BrowserWindow } from 'electron'
import { isTrustedSender, rejectUntrustedSender } from '../../src/main/ipc-security'

const fromWebContents = vi.mocked(BrowserWindow.fromWebContents)

type FakeWindow = {
  isDestroyed: ReturnType<typeof vi.fn>
  webContents: {
    mainFrame: object
  }
}

type TrustedSenderWithExpectedWindow = (
  event: IpcMainInvokeEvent,
  expectedWindow?: FakeWindow
) => boolean

function makeEvent(senderFrame?: { top: object; url: string }): IpcMainInvokeEvent {
  return {
    sender: { id: 42 },
    senderFrame
  } as unknown as IpcMainInvokeEvent
}

function makeWindow(mainFrame: object, destroyed = false): FakeWindow {
  return {
    isDestroyed: vi.fn(() => destroyed),
    webContents: { mainFrame }
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('isTrustedSender', () => {
  it('доверяет только главному фрейму живого BrowserWindow', () => {
    const mainFrame = {}
    const event = makeEvent({ top: mainFrame, url: 'file:///app/index.html' })
    const win = makeWindow(mainFrame)
    fromWebContents.mockReturnValue(win as never)

    expect(isTrustedSender(event)).toBe(true)
    expect(fromWebContents).toHaveBeenCalledWith(event.sender)
    expect(win.isDestroyed).toHaveBeenCalledOnce()
  })

  it('отклоняет отправителя, который не принадлежит BrowserWindow', () => {
    fromWebContents.mockReturnValue(null)

    expect(isTrustedSender(makeEvent({ top: {}, url: 'https://attacker.example' }))).toBe(false)
  })

  it('отклоняет уничтоженное окно', () => {
    const mainFrame = {}
    fromWebContents.mockReturnValue(makeWindow(mainFrame, true) as never)

    expect(isTrustedSender(makeEvent({ top: mainFrame, url: 'file:///app/index.html' }))).toBe(false)
  })

  it('отклоняет отправителя из другого окна, когда обработчик привязан к ожидаемому окну', () => {
    const senderFrame = {}
    const expectedFrame = {}
    const senderWindow = makeWindow(senderFrame)
    const expectedWindow = makeWindow(expectedFrame)
    fromWebContents.mockReturnValue(senderWindow as never)

    expect((isTrustedSender as TrustedSenderWithExpectedWindow)(
      makeEvent({ top: senderFrame, url: 'file:///other/index.html' }),
      expectedWindow
    )).toBe(false)
  })

  it('отклоняет дочерний или отсутствующий senderFrame', () => {
    const mainFrame = {}
    fromWebContents.mockReturnValue(makeWindow(mainFrame) as never)

    expect(isTrustedSender(makeEvent({ top: {}, url: 'file:///app/frame.html' }))).toBe(false)
    expect(isTrustedSender(makeEvent())).toBe(false)
  })
})

describe('rejectUntrustedSender', () => {
  it('возвращает null для доверенного отправителя и не пишет предупреждение', () => {
    const mainFrame = {}
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    fromWebContents.mockReturnValue(makeWindow(mainFrame) as never)

    expect(rejectUntrustedSender(makeEvent({ top: mainFrame, url: 'file:///app/index.html' }))).toBeNull()
    expect(warn).not.toHaveBeenCalled()
  })

  it('блокирует недоверенный URL точным безопасным ответом', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    fromWebContents.mockReturnValue(null)

    expect(rejectUntrustedSender(makeEvent({ top: {}, url: 'https://attacker.example/frame' }))).toEqual({
      ok: false,
      error: 'Недоверенный источник IPC-вызова.'
    })
    expect(warn).toHaveBeenCalledWith(
      '[security] blocked IPC from untrusted sender:',
      'https://attacker.example/frame'
    )
  })

  it('использует unknown, если URL отправителя отсутствует', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    fromWebContents.mockReturnValue(null)

    expect(rejectUntrustedSender(makeEvent())).toEqual({
      ok: false,
      error: 'Недоверенный источник IPC-вызова.'
    })
    expect(warn).toHaveBeenCalledWith('[security] blocked IPC from untrusted sender:', 'unknown')
  })
})
