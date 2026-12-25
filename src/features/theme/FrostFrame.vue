<script setup lang="ts">
import { computed, useId } from 'vue'

type CornerId = 'tl' | 'tr' | 'bl' | 'br'

interface FrostLine {
  d: string
  w: number
  o: number
}

interface FrostDot {
  x: number
  y: number
  r: number
  o: number
}

interface CornerArt {
  id: CornerId
  lines: FrostLine[]
  dots: FrostDot[]
  transform?: string
  intensity: number
}

const props = withDefaults(defineProps<{
  seed?: number
  compact?: boolean
}>(), {
  seed: 1,
  compact: false,
})

const uid = useId()

function createRng(seed: number) {
  let state = (seed >>> 0) || 1
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

function buildCorner(id: CornerId, seedOffset: number, intensity: number): CornerArt {
  const rand = createRng(props.seed * 977 + seedOffset * 131 + (props.compact ? 17 : 0))
  const lines: FrostLine[] = []
  const dots: FrostDot[] = []
  const size = 140
  const maxReach = props.compact ? 48 : 88

  // Short, delicate crystalline frost filaments tucked tightly near the corner rim
  const rayCount = props.compact ? 6 : 11
  for (let i = 0; i < rayCount; i++) {
    const startEdge = rand()
    const x0 = startEdge < 0.5 ? rand() * 14 : rand() * maxReach * 0.45
    const y0 = startEdge < 0.5 ? rand() * maxReach * 0.45 : rand() * 14
    const angle = (rand() * 0.42 + 0.06) * Math.PI
    const len = (props.compact ? 10 : 14) + rand() * (maxReach * 0.42)
    const x1 = x0 + Math.cos(angle) * len
    const y1 = y0 + Math.sin(angle) * len
    lines.push({
      d: `M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}`,
      w: Number((0.35 + rand() * 0.42).toFixed(2)),
      o: Number(((0.14 + rand() * 0.24) * intensity).toFixed(2)),
    })

    if (len > 26 && rand() > 0.4) {
      const branches = 1 + Math.floor(rand() * 2)
      for (let b = 0; b < branches; b++) {
        const t = 0.3 + rand() * 0.45
        const bx = x0 + (x1 - x0) * t
        const by = y0 + (y1 - y0) * t
        const side = rand() > 0.5 ? 1 : -1
        const bAngle = angle + side * (0.42 + rand() * 0.38)
        const bLen = 5 + rand() * 12
        const bx2 = bx + Math.cos(bAngle) * bLen
        const by2 = by + Math.sin(bAngle) * bLen
        lines.push({
          d: `M${bx.toFixed(1)} ${by.toFixed(1)}L${bx2.toFixed(1)} ${by2.toFixed(1)}`,
          w: Number((0.28 + rand() * 0.26).toFixed(2)),
          o: Number(((0.1 + rand() * 0.18) * intensity).toFixed(2)),
        })
      }
    }
  }

  // Fine snowy rime speckles clustered tightly along the outer frosted corner
  const dotCount = props.compact ? 85 : 185
  for (let i = 0; i < dotCount; i++) {
    const dist = Math.pow(rand(), 2.15) * (maxReach * 1.08)
    const theta = rand() * Math.PI * 0.5
    const jitter = (rand() - 0.5) * 9
    const x = Math.min(size, Math.max(0, Math.cos(theta) * dist + jitter))
    const y = Math.min(size, Math.max(0, Math.sin(theta) * dist + jitter * 0.7))
    const edgeFactor = Math.max(0.1, 1 - Math.hypot(x, y) / (maxReach * 1.1))
    dots.push({
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      r: Number((0.36 + Math.pow(rand(), 2.2) * 1.02).toFixed(2)),
      o: Number(((0.18 + rand() * 0.54) * edgeFactor * intensity).toFixed(2)),
    })
  }

  const transforms: Record<CornerId, string | undefined> = {
    tl: undefined,
    tr: 'scale(-1, 1)',
    bl: 'scale(1, -1)',
    br: 'scale(-1, -1)',
  }

  return { id, lines, dots, transform: transforms[id], intensity }
}

const corners = computed<CornerArt[]>(() => {
  return [
    buildCorner('tl', 1, props.compact ? 0.42 : 0.48),
    buildCorner('tr', 2, props.compact ? 0.74 : 0.88),
    buildCorner('bl', 3, props.compact ? 0.62 : 0.7),
    buildCorner('br', 4, props.compact ? 0.76 : 0.84),
  ]
})

function filterId(corner: CornerId) {
  return `${uid}-noise-${corner}`
}

function maskGradId(corner: CornerId) {
  return `${uid}-mgrad-${corner}`
}

function maskId(corner: CornerId) {
  return `${uid}-mask-${corner}`
}

function mistId(corner: CornerId) {
  return `${uid}-mist-${corner}`
}
</script>

<template>
  <span class="frost-frame" :class="{ 'frost-frame--compact': compact }" aria-hidden="true">
    <span class="frost-frame__edge-glow" />
    <svg
      v-for="corner in corners"
      :key="corner.id"
      class="frost-corner"
      :class="`frost-corner--${corner.id}`"
      viewBox="0 0 140 140"
      :style="corner.transform ? { transform: corner.transform } : undefined"
    >
      <defs>
        <radialGradient :id="mistId(corner.id)" cx="0%" cy="0%" r="82%">
          <stop offset="0%" class="frost-stop-strong" :stop-opacity="0.34 * corner.intensity" />
          <stop offset="30%" class="frost-stop-mid" :stop-opacity="0.14 * corner.intensity" />
          <stop offset="68%" class="frost-stop-mid" :stop-opacity="0.03 * corner.intensity" />
          <stop offset="100%" class="frost-stop-mid" stop-opacity="0" />
        </radialGradient>
        <radialGradient :id="maskGradId(corner.id)" cx="0%" cy="0%" r="70%">
          <stop offset="0%" stop-color="#fff" stop-opacity="0.95" />
          <stop offset="40%" stop-color="#fff" stop-opacity="0.46" />
          <stop offset="100%" stop-color="#fff" stop-opacity="0" />
        </radialGradient>
        <mask :id="maskId(corner.id)">
          <rect width="140" height="140" :fill="`url(#${maskGradId(corner.id)})`" />
        </mask>
        <!-- The radial mask above is fully transparent beyond 70% on either axis. -->
        <filter :id="filterId(corner.id)" x="0%" y="0%" width="70%" height="70%">
          <feTurbulence type="fractalNoise" baseFrequency="1.05" numOctaves="3" :seed="Math.round(props.seed * 13 + corner.intensity * 7)" result="noise" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0.86
                    0 0 0 0 0.93
                    0 0 0 0 1
                    0 0 0 1.4 -0.62"
          />
        </filter>
      </defs>

      <!-- Soft radial frost haze -->
      <rect width="140" height="140" :fill="`url(#${mistId(corner.id)})`" />

      <!-- Fine rime grain haze masked to corner -->
      <rect
        class="frost-noise"
        width="140"
        height="140"
        :filter="`url(#${filterId(corner.id)})`"
        :mask="`url(#${maskId(corner.id)})`"
      />

      <!-- Short delicate feathery frost filaments tucked into the corner -->
      <g class="frost-crystals" stroke-linecap="round" fill="none" :mask="`url(#${maskId(corner.id)})`">
        <path
          v-for="(line, idx) in corner.lines"
          :key="idx"
          :d="line.d"
          :stroke-width="line.w"
          :stroke-opacity="line.o"
        />
      </g>

      <!-- Micro ice dust speckles -->
      <g class="frost-specks" :mask="`url(#${maskId(corner.id)})`">
        <circle
          v-for="(dot, idx) in corner.dots"
          :key="idx"
          :cx="dot.x"
          :cy="dot.y"
          :r="dot.r"
          :fill-opacity="dot.o"
        />
      </g>
    </svg>
  </span>
</template>
