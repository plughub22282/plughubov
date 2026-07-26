import React, { createContext, useCallback, useContext, useRef, useState } from 'react'
import type { HomeLibraryItem } from '../types'

/** Единая карточка контента для дашборда «Главная» и глобального поиска. */
export type LibraryItem = HomeLibraryItem

interface LibraryCtx {
  items: LibraryItem[]
  loading: boolean
  loaded: boolean
  refresh: () => Promise<void>
  /** Ленивая загрузка: безопасно вызывать из любого компонента, фетч запустится только один раз. */
  ensureLoaded: () => void
}

const Ctx = createContext<LibraryCtx | null>(null)

/**
 * Общий индекс всего каталога (официальные плагины + community-плагины + все виды
 * ассетов), собираемый один раз за сессию — используется дашбордом «Главная»
 * (тренды/лидерборд/подборка) и глобальным поиском, чтобы не дублировать фетчи.
 */
export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<LibraryItem[]>([])
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const fetchingRef = useRef(false)

  const refresh = useCallback(async () => {
    if (fetchingRef.current) return
    fetchingRef.current = true
    setLoading(true)
    try {
      const next = await window.api.listHomeLibrary()
      setItems(next)
      setLoaded(true)
    } catch {
      // best-effort: Home/поиск при ошибке просто останутся пустыми до повторного refresh()
    } finally {
      setLoading(false)
      fetchingRef.current = false
    }
  }, [])

  const ensureLoaded = useCallback(() => {
    if (!loaded && !fetchingRef.current) void refresh()
  }, [loaded, refresh])

  return (
    <Ctx.Provider value={{ items, loading, loaded, refresh, ensureLoaded }}>
      {children}
    </Ctx.Provider>
  )
}

export function useLibraryIndex(): LibraryCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useLibraryIndex must be used within LibraryProvider')
  return ctx
}
