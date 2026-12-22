export type ThemeEffectKind = 'none' | 'snow'

export interface SnowEffectConfig {
  kind: 'snow'
  density: number
  minParticles: number
  maxParticles: number
  speedScale: number
  driftScale: number
  crystalRatio: number
  colors: string[]
  crystalColor: string
}

export interface NoEffectConfig {
  kind: 'none'
}

export type ThemeEffectConfig = SnowEffectConfig | NoEffectConfig

export interface ThemeDefinition {
  id: string
  label: string
  shortLabel: string
  icon: string
  colorScheme: 'light' | 'dark'
  surfaceBg: string
  effect: ThemeEffectConfig
}
