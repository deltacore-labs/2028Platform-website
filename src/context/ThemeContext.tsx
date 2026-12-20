import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'
import { fetchDioceses } from '../api/dioceses'
import { useAuth } from './AuthContext'
import {
  DEFAULT_SETTINGS,
  THEME_IDS,
  applyTheme,
  isUsableAccent,
  loadColorScheme,
  loadSettings,
  resolveScheme,
  saveColorScheme,
  saveSettings,
  type ColorScheme,
  type ColorSchemePreference,
  type ThemeSettings,
} from '../theme/themes'

interface ThemeContextValue {
  /** Design, das für die angemeldete Person gilt (Design ihres Bistums) – ohne Vorschau. */
  settings: ThemeSettings
  /** Zeigt ein noch nicht gespeichertes Design probeweise an; `null` beendet die Vorschau. */
  setPreview: (preview: ThemeSettings | null) => void
  /** Wahl der Person: dem Gerät folgen („system“) oder fest hell/dunkel. Gilt pro Gerät. */
  colorSchemePreference: ColorSchemePreference
  setColorSchemePreference: (preference: ColorSchemePreference) => void
  /** Das Farbschema, das gerade tatsächlich angezeigt wird. */
  colorScheme: ColorScheme
}

const DARK_QUERY = '(prefers-color-scheme: dark)'

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function sanitize(theme: { theme: string; accent: string | null } | null | undefined): ThemeSettings {
  if (!theme || !THEME_IDS.includes(theme.theme as ThemeSettings['theme'])) return DEFAULT_SETTINGS
  return {
    theme: theme.theme as ThemeSettings['theme'],
    accent: theme.accent && isUsableAccent(theme.accent) ? theme.accent.toLowerCase() : null,
  }
}

/**
 * Das Design gehört zum Bistum: Alle Personen eines Bistums sehen dasselbe Design, gesetzt vom
 * Bistums-Admin. Der globale Admin hat kein Bistum und bekommt das Standard-Design.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { appUser, firebaseUser, loading } = useAuth()
  const { pathname } = useLocation()
  const [preview, setPreview] = useState<ThemeSettings | null>(null)
  // Zuletzt angewandtes Design aus dem Zwischenspeicher, bis die Bistumsdaten geladen sind (kein Aufblitzen).
  const [cached] = useState(() => loadSettings())
  const [colorSchemePreference, setPreference] = useState<ColorSchemePreference>(() => loadColorScheme())
  const [prefersDark, setPrefersDark] = useState(systemPrefersDark)

  // Folgt die Seite dem Gerät, gilt dessen Einstellung auch live (z. B. Umschalten am Abend).
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia(DARK_QUERY)
    const onChange = () => setPrefersDark(query.matches)
    onChange()
    query.addEventListener?.('change', onChange)
    return () => query.removeEventListener?.('change', onChange)
  }, [])

  const colorScheme = resolveScheme(colorSchemePreference, prefersDark)

  const dioceseId = appUser?.dioceseId ?? null
  const { data: dioceses } = useQuery({
    queryKey: ['dioceses'],
    queryFn: fetchDioceses,
    enabled: dioceseId !== null,
  })

  const loggedOut = !loading && !firebaseUser
  const dioceseSettings = useMemo<ThemeSettings | null>(() => {
    if (loggedOut || (!loading && dioceseId === null)) return DEFAULT_SETTINGS
    const diocese = dioceses?.find(d => d.id === dioceseId)
    return diocese ? sanitize(diocese.theme) : null // null = noch unbekannt
  }, [loggedOut, loading, dioceseId, dioceses])

  const settings = dioceseSettings ?? cached

  // Die öffentliche Startseite hat ein festes eigenes Design und bleibt davon unberührt.
  const effective = pathname === '/' ? DEFAULT_SETTINGS : (preview ?? settings)

  useLayoutEffect(() => {
    applyTheme(effective.theme, effective.accent, document.documentElement, colorScheme)
  }, [effective.theme, effective.accent, colorScheme])

  // Nur echte (nicht Vorschau-)Werte zwischenspeichern.
  useLayoutEffect(() => {
    if (dioceseSettings) saveSettings(dioceseSettings)
  }, [dioceseSettings])

  const setPreviewStable = useCallback((next: ThemeSettings | null) => setPreview(next), [])
  const setColorSchemePreference = useCallback((next: ColorSchemePreference) => {
    setPreference(next)
    saveColorScheme(next)
  }, [])
  const value = useMemo<ThemeContextValue>(
    () => ({ settings, setPreview: setPreviewStable, colorSchemePreference, setColorSchemePreference, colorScheme }),
    [settings, setPreviewStable, colorSchemePreference, setColorSchemePreference, colorScheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme muss innerhalb von ThemeProvider verwendet werden')
  return ctx
}
