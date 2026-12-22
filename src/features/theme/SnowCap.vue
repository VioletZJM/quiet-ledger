<script setup lang="ts">
withDefaults(defineProps<{
  variant?: 'wide' | 'card' | 'slim'
}>(), {
  variant: 'card',
})
</script>

<template>
  <span class="snow-cap" :class="`snow-cap--${variant}`" aria-hidden="true">
    <svg v-if="variant === 'wide'" viewBox="0 0 640 24" preserveAspectRatio="none">
      <path
        class="snow-cap__shadow"
        d="M0 15C16 15 26 9 48 9C70 9 76 17 108 16C140 15 152 8 186 9C220 10 232 18 272 17C312 16 326 8 364 9C402 10 416 17 456 16C496 15 512 8 548 9C584 10 600 16 640 15L640 10C604 10 588 3 552 3C516 3 500 10 462 10C424 10 408 2 368 2C328 2 314 10 276 10C238 10 222 2 184 2C146 2 132 10 98 10C64 10 52 3 28 4C12 5 4 9 0 10Z"
      />
      <path
        class="snow-cap__body"
        d="M0 10C8 5 18 2 32 2C56 2 66 8 98 8C130 8 144 1 182 1C220 1 236 8 274 8C312 8 328 1 368 1C408 1 424 8 462 8C500 8 516 1 552 1C588 1 604 7 640 10C616 14 598 15 574 14C544 13 528 19 494 18C460 17 444 12 410 13C376 14 358 20 322 19C286 18 268 12 232 13C196 14 176 20 140 19C104 18 86 12 56 13C32 14 16 14 0 10Z"
      />
    </svg>
    <svg v-else-if="variant === 'slim'" viewBox="0 0 320 20" preserveAspectRatio="none">
      <path
        class="snow-cap__shadow"
        d="M0 13C18 13 30 8 62 8C94 8 108 15 148 14C188 13 204 7 242 8C280 9 296 14 320 13L320 9C290 9 272 2 236 2C200 2 182 9 144 9C106 9 90 2 56 3C28 4 12 7 0 9Z"
      />
      <path
        class="snow-cap__body"
        d="M0 9C14 4 30 1 54 1C88 1 104 7 142 7C180 7 196 1 236 1C274 1 292 6 320 9C298 13 278 14 252 13C224 12 206 16 172 15C138 14 120 10 88 11C56 12 28 14 0 9Z"
      />
    </svg>
    <svg v-else viewBox="0 0 360 22" preserveAspectRatio="none">
      <path
        class="snow-cap__shadow"
        d="M0 14C20 14 32 8 66 8C100 8 116 16 160 15C204 14 222 7 262 8C302 9 322 15 360 14L360 10C324 10 304 2 264 2C224 2 206 10 162 10C118 10 100 2 62 3C30 4 14 8 0 10Z"
      />
      <path
        class="snow-cap__body"
        d="M0 10C14 4 30 1 60 1C98 1 116 8 160 8C204 8 224 1 264 1C304 1 326 6 360 10C336 14 314 15 284 14C252 13 232 18 194 17C156 16 136 11 100 12C64 13 32 15 0 10Z"
      />
    </svg>
  </span>
</template>
