import { computed, ref, watchEffect } from 'vue'
import { getTheme, listThemes, resolveThemeId } from './registry'

const STORAGE_THEME_KEY = 'quiet-ledger:theme'
const STORAGE_EFFECTS_KEY = 'quiet-ledger:effects'

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // ignore storage errors in restricted environments
  }
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  } catch {
    return false
  }
}

function readInitialEffects(): boolean {
  const stored = readStorage(STORAGE_EFFECTS_KEY)
  if (stored === 'on') return true
  if (stored === 'off') return false
  return !prefersReducedMotion()
}

export function useTheme() {
  const themes = computed(() => listThemes())
  const themeId = ref<string>(resolveThemeId(readStorage(STORAGE_THEME_KEY)))
  const effectsEnabled = ref<boolean>(readInitialEffects())
  const currentTheme = computed(() => getTheme(themeId.value))

  watchEffect(() => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    const active = currentTheme.value
    root.dataset.theme = active.id
    root.dataset.effects = effectsEnabled.value ? 'on' : 'off'
    root.style.colorScheme = active.colorScheme
  })

  function setTheme(id: string) {
    const resolved = resolveThemeId(id)
    themeId.value = resolved
    writeStorage(STORAGE_THEME_KEY, resolved)
  }

  function cycleTheme() {
    const all = themes.value
    if (all.length < 2) return
    const idx = all.findIndex(t => t.id === themeId.value)
    const next = all[(idx + 1) % all.length]
    setTheme(next.id)
  }

  function setEffects(enabled: boolean) {
    effectsEnabled.value = enabled
    writeStorage(STORAGE_EFFECTS_KEY, enabled ? 'on' : 'off')
  }

  function toggleEffects() {
    setEffects(!effectsEnabled.value)
  }

  return {
    themes,
    themeId,
    currentTheme,
    effectsEnabled,
    setTheme,
    cycleTheme,
    setEffects,
    toggleEffects,
  }
}
