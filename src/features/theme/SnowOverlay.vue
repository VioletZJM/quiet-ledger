<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { SnowEffectConfig } from './types'

interface Flake {
  x: number
  y: number
  r: number
  speed: number
  swayAmp: number
  swayFreq: number
  phase: number
  layer: 0 | 1 | 2
  crystal: boolean
  angle: number
  spin: number
  colorIdx: number
  alpha: number
}

const props = defineProps<{
  enabled: boolean
  config: SnowEffectConfig
}>()

const canvasRef = ref<HTMLCanvasElement>()
let ctx: CanvasRenderingContext2D | null = null
let rafId: number | null = null
let width = 0
let height = 0
const frameInterval = 1000 / 30
const pixelBudget = 2_000_000
let lastTime: number | null = null
let nextFrame = 0
let focused = false
let windTarget = 0
let windCurrent = 0
let flakes: Flake[] = []

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function makeFlake(randomY: boolean): Flake {
  const roll = Math.random()
  const layer: 0 | 1 | 2 = roll < 0.45 ? 0 : roll < 0.84 ? 1 : 2
  const crystal = layer === 2 && Math.random() < props.config.crystalRatio * 3.2
  const r = layer === 0 ? randomBetween(0.9, 1.8) : layer === 1 ? randomBetween(1.8, 3.2) : randomBetween(2.8, 4.6)
  const baseSpeed = layer === 0 ? randomBetween(14, 26) : layer === 1 ? randomBetween(24, 42) : randomBetween(34, 56)
  return {
    x: Math.random() * Math.max(width, 1),
    y: randomY ? Math.random() * Math.max(height, 1) : -12 - Math.random() * 40,
    r,
    speed: baseSpeed * props.config.speedScale,
    swayAmp: (layer === 0 ? randomBetween(8, 16) : layer === 1 ? randomBetween(14, 28) : randomBetween(20, 38)) * props.config.driftScale,
    swayFreq: randomBetween(0.45, 1.15),
    phase: Math.random() * Math.PI * 2,
    layer,
    crystal,
    angle: Math.random() * Math.PI * 2,
    spin: randomBetween(-0.55, 0.55),
    colorIdx: Math.floor(Math.random() * props.config.colors.length),
    alpha: layer === 0 ? randomBetween(0.32, 0.58) : layer === 1 ? randomBetween(0.56, 0.82) : randomBetween(0.7, 0.94),
  }
}

function syncFlakeCount() {
  const area = Math.max(width * height, 1)
  const target = Math.min(props.config.maxParticles, Math.max(props.config.minParticles, Math.round(area * props.config.density)))
  while (flakes.length < target) flakes.push(makeFlake(true))
  if (flakes.length > target) flakes.length = target
}

function resize() {
  const canvas = canvasRef.value
  if (!canvas || !ctx) return
  width = window.innerWidth
  height = window.innerHeight
  // Only the decorative layer trades resolution for a bounded raster cost.
  const scale = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(pixelBudget / Math.max(1, width * height)))
  const w = Math.max(1, Math.floor(width * scale))
  const h = Math.max(1, Math.floor(height * scale))
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  ctx.setTransform(w / Math.max(1, width), 0, 0, h / Math.max(1, height), 0, 0)
  syncFlakeCount()
}

function drawCrystal(target: CanvasRenderingContext2D, flake: Flake) {
  target.save()
  target.translate(flake.x, flake.y)
  target.rotate(flake.angle)
  target.globalAlpha = flake.alpha
  target.strokeStyle = props.config.crystalColor
  target.lineWidth = Math.max(0.9, flake.r * 0.2)
  target.lineCap = 'round'
  const arm = flake.r * 1.45
  const branch = arm * 0.42
  target.beginPath()
  for (let i = 0; i < 6; i++) {
    target.rotate(Math.PI / 3)
    target.moveTo(0, 0)
    target.lineTo(0, -arm)
    target.moveTo(0, -arm * 0.58)
    target.lineTo(-branch * 0.6, -arm * 0.8)
    target.moveTo(0, -arm * 0.58)
    target.lineTo(branch * 0.6, -arm * 0.8)
  }
  target.stroke()
  target.restore()
}

function frame(now: number) {
  if (!ctx || !focused || document.hidden) {
    rafId = null
    return
  }
  rafId = window.requestAnimationFrame(frame)
  // Keep the cadence across fractional refresh intervals without catching up after stalls.
  if (now + 0.5 < nextFrame) return
  nextFrame = lastTime === null || now - nextFrame >= frameInterval
    ? now + frameInterval
    : nextFrame + frameInterval
  const dt = lastTime === null ? 0 : Math.min(0.1, (now - lastTime) / 1000)
  lastTime = now
  windCurrent += (windTarget - windCurrent) * Math.min(1, dt * 1.8)
  ctx.clearRect(0, 0, width, height)

  for (let i = 0; i < flakes.length; i++) {
    const f = flakes[i]
    f.phase += f.swayFreq * dt
    f.y += f.speed * dt
    f.x += (Math.sin(f.phase) * f.swayAmp + windCurrent * (f.layer + 1) * 14) * dt
    f.angle += f.spin * dt

    if (f.y > height + 16) {
      flakes[i] = makeFlake(false)
      continue
    }
    if (f.x < -16) f.x = width + 14
    else if (f.x > width + 16) f.x = -14

    if (f.crystal) {
      drawCrystal(ctx, f)
    } else {
      ctx.globalAlpha = f.alpha
      ctx.fillStyle = props.config.colors[f.colorIdx % props.config.colors.length]
      ctx.beginPath()
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function startLoop() {
  if (!ctx || !props.enabled || !focused || document.hidden || rafId !== null) return
  lastTime = null
  nextFrame = 0
  rafId = window.requestAnimationFrame(frame)
}

function stopLoop() {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId)
    rafId = null
  }
}

function handlePointerMove(event: PointerEvent) {
  if (!width) return
  const ratio = event.clientX / width - 0.5
  windTarget = Math.max(-1, Math.min(1, ratio * 2))
}

function handleFocus() {
  focused = true
  startLoop()
}

function handleBlur() {
  focused = false
  stopLoop()
}

function handleVisibilityChange() {
  focused = document.hasFocus()
  if (document.hidden || !focused) stopLoop()
  else startLoop()
}

function activate() {
  const canvas = canvasRef.value
  if (!canvas) return
  ctx = canvas.getContext('2d')
  if (!ctx) return
  resize()
  window.addEventListener('resize', resize, { passive: true })
  window.addEventListener('pointermove', handlePointerMove, { passive: true })
  window.addEventListener('focus', handleFocus)
  window.addEventListener('blur', handleBlur)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  handleVisibilityChange()
}

function deactivate() {
  stopLoop()
  window.removeEventListener('resize', resize)
  window.removeEventListener('pointermove', handlePointerMove)
  window.removeEventListener('focus', handleFocus)
  window.removeEventListener('blur', handleBlur)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  if (ctx) ctx.canvas.width = 0
  ctx = null
}

watch(
  () => props.enabled,
  enabled => {
    if (enabled) activate()
    else deactivate()
  },
)

watch(
  () => props.config,
  () => {
    flakes = []
    if (ctx) syncFlakeCount()
  },
)

onMounted(() => {
  if (props.enabled) activate()
})

onBeforeUnmount(deactivate)
</script>

<template>
  <canvas v-show="enabled" ref="canvasRef" class="snow-overlay" aria-hidden="true" />
</template>

<style scoped>
.snow-overlay {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 12;
}
</style>
