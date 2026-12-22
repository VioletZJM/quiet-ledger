import type { ThemeDefinition } from './types'

export const DEFAULT_THEME_ID = 'winter-dark'

const registry = new Map<string, ThemeDefinition>()

export function registerTheme(theme: ThemeDefinition) {
  registry.set(theme.id, theme)
}

export function listThemes(): ThemeDefinition[] {
  return [...registry.values()]
}

export function resolveThemeId(id: string | null | undefined): string {
  if (id && registry.has(id)) return id
  return registry.has(DEFAULT_THEME_ID) ? DEFAULT_THEME_ID : (listThemes()[0]?.id ?? DEFAULT_THEME_ID)
}

export function getTheme(id: string | null | undefined): ThemeDefinition {
  const resolved = resolveThemeId(id)
  return registry.get(resolved)!
}

registerTheme({
  id: 'winter-dark',
  label: '夜雪 · 深色极夜',
  shortLabel: '夜雪',
  icon: '☾',
  colorScheme: 'dark',
  surfaceBg: '#0e1624',
  effect: {
    kind: 'snow',
    density: 1 / 14500,
    minParticles: 48,
    maxParticles: 95,
    speedScale: 1,
    driftScale: 1,
    crystalRatio: 0.14,
    colors: ['rgba(235, 245, 255, 0.92)', 'rgba(205, 228, 252, 0.72)', 'rgba(176, 212, 248, 0.52)'],
    crystalColor: 'rgba(222, 239, 255, 0.85)',
  },
})

registerTheme({
  id: 'winter-light',
  label: '晨雪 · 浅色霜雪',
  shortLabel: '晨雪',
  icon: '☀',
  colorScheme: 'light',
  surfaceBg: '#e9f0f7',
  effect: {
    kind: 'snow',
    density: 1 / 15500,
    minParticles: 44,
    maxParticles: 86,
    speedScale: 0.92,
    driftScale: 0.95,
    crystalRatio: 0.16,
    colors: ['rgba(255, 255, 255, 0.96)', 'rgba(220, 235, 250, 0.86)', 'rgba(164, 198, 230, 0.68)'],
    crystalColor: 'rgba(140, 182, 222, 0.78)',
  },
})
