<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { locale } from '../i18n'
import sheet from '../assets/img/tapir-sheet.png'

// 在畫面最下緣散步的馬來貘，素材來自「點點生活」擴充功能（extension/sprites/tapir.png）。
// 圖集每格 68×68、每個動作 21 格，這裡只取用得到的 12 列（tapir-sheet.png）。
// 會走路、發呆、嗅嗅、坐下、趴下睡覺；點牠會開心轉圈、打滾或嚇一跳。偏好減少動態效果時只靜靜站著。
const CELL = 68
const FRAMES = 21
const GROUND = 53 // 腳底在格子裡的 y
const SCALE = 1.25
const SPEED = 13 * SCALE // 跟擴充功能一樣：13 原圖像素／秒

const ROW = { walk: 0, idle: 1, sit: 2, sitidle: 3, sleep: 4, sleeploop: 5, stretch: 6, happy: 7, look: 8, startle: 9, sniff: 10, roll: 11 } as const
type Anim = keyof typeof ROW
const FPS: Partial<Record<Anim, number>> = { walk: 20, idle: 10, sitidle: 8, sleeploop: 8, startle: 18 }

const LINES = {
  zh: ['噗', '慢慢來', '噗噗', '鼻子癢', '好安靜', '白天好睏', '晚上才是我的時間', '最喜歡水！'],
  en: ['Pff', 'Slow and steady', 'Pff pff', 'Itchy nose', 'So quiet', 'Sleepy in the daytime', 'Night is my time', 'I love water!'],
}

const x = ref(0)
const dir = ref<1 | -1>(1)
const frame = ref(0)
const row = ref<number>(ROW.idle)
const say = ref('')

let raf = 0
let last = 0
let sayTimer = 0

// 目前播放中的動作
let anim: Anim = 'idle'
let t = 0 // 這個動作已經播了幾秒
let loop = true
let reverse = false
let fps = 10
let onEnd: (() => void) | null = null
let until = 0 // 迴圈動作要播到什麼時候（秒，從開始算）
let walking = false
let busy = false // 點擊反應播放中

function play(a: Anim, o: { loop?: boolean; reverse?: boolean; fps?: number; then?: () => void; secs?: number } = {}) {
  anim = a
  t = 0
  loop = o.loop ?? false
  reverse = o.reverse ?? false
  fps = o.fps ?? FPS[a] ?? 16
  onEnd = o.then ?? null
  until = o.secs ?? 0
  walking = a === 'walk'
  row.value = ROW[a]
}

function maxX() {
  return Math.max(0, window.innerWidth - CELL * SCALE - 24)
}

// 下一件要做的事，隨機挑；牠是夜行動物，白天比較常睡
function next() {
  busy = false
  const r = Math.random()
  const sleepy = new Date().getHours() >= 7 && new Date().getHours() < 18 ? 0.16 : 0.08
  if (r < 0.42) {
    if (Math.random() < 0.35) dir.value = dir.value === 1 ? -1 : 1
    play('walk', { loop: true, secs: 4 + Math.random() * 7, then: next })
  } else if (r < 0.6) play('idle', { loop: true, secs: 2 + Math.random() * 4, then: next })
  else if (r < 0.72) play('sniff', { then: next })
  else if (r < 0.8) play('look', { then: next })
  else if (r < 0.8 + sleepy) play('sleep', { then: () => play('sleeploop', { loop: true, secs: 12 + Math.random() * 18, then: wake }) })
  else play('sit', { then: () => play('sitidle', { loop: true, secs: 5 + Math.random() * 6, then: () => play('sit', { reverse: true, fps: 22, then: next }) }) })
}
function wake() {
  play('sleep', { reverse: true, fps: 22, then: () => play('stretch', { then: next }) })
}

function step(ts: number) {
  const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0
  last = ts
  t += dt
  const n = Math.floor(t * fps)
  if (loop) {
    frame.value = n % FRAMES
    if (until && t >= until && onEnd) {
      const f = onEnd
      onEnd = null
      f()
    }
  } else if (n >= FRAMES) {
    frame.value = reverse ? 0 : FRAMES - 1
    if (onEnd) {
      const f = onEnd
      onEnd = null
      f()
    }
  } else frame.value = reverse ? FRAMES - 1 - n : n
  if (walking) {
    const max = maxX()
    x.value += dir.value * SPEED * dt
    if (x.value <= 0) {
      x.value = 0
      dir.value = 1
    } else if (x.value >= max) {
      x.value = max
      dir.value = -1
    }
  }
  raf = requestAnimationFrame(step)
}

function poke() {
  const lines = LINES[locale.value]
  say.value = lines[Math.floor(Math.random() * lines.length)]!
  clearTimeout(sayTimer)
  sayTimer = window.setTimeout(() => (say.value = ''), 1800)
  if (!raf || busy) return
  busy = true
  // 睡著時被戳會先醒過來
  if (anim === 'sleeploop' || anim === 'sleep') return play('sleep', { reverse: true, fps: 22, then: () => play('startle', { then: next }) })
  if (anim === 'sitidle' || anim === 'sit') return play('sit', { reverse: true, fps: 22, then: () => play('happy', { then: next }) })
  const r = Math.random()
  play(r < 0.45 ? 'happy' : r < 0.75 ? 'roll' : 'startle', { then: next })
}

onMounted(() => {
  x.value = maxX() * 0.7
  frame.value = 0
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  play('idle', { loop: true, secs: 2, then: next })
  raf = requestAnimationFrame(step)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  clearTimeout(sayTimer)
})
</script>

<template>
  <div
    class="pet"
    :style="{
      transform: `translateX(${x.toFixed(1)}px)`,
      '--c': `${CELL * SCALE}px`,
      '--drop': `${(CELL - GROUND) * SCALE}px`,
    }"
  >
    <span v-if="say" class="pet__say" aria-live="polite">{{ say }}</span>
    <button
      type="button"
      class="pet__body"
      :class="{ 'pet__body--left': dir === -1 }"
      :style="{
        backgroundImage: `url(${sheet})`,
        backgroundPosition: `calc(var(--c) * ${-frame}) calc(var(--c) * ${-row})`,
      }"
      :aria-label="locale === 'zh' ? '馬來貘' : 'Malayan tapir'"
      @click="poke"
    ></button>
  </div>
</template>

<style scoped>
.pet {
  position: fixed;
  left: calc(var(--frame) + 6px);
  bottom: calc(var(--frame) - var(--drop));
  z-index: 70;
  width: var(--c);
  height: var(--c);
  pointer-events: none;
  will-change: transform;
}
.pet__body {
  display: block;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background-color: transparent;
  background-repeat: no-repeat;
  background-size: calc(var(--c) * 21) calc(var(--c) * 12);
  image-rendering: pixelated;
  cursor: pointer;
  pointer-events: auto;
}
.pet__body--left {
  scale: -1 1;
}
.pet__say {
  position: absolute;
  bottom: calc(var(--drop) + 46px);
  left: 50%;
  translate: -50% 0;
  padding: 0.05rem 0.45rem;
  border: 1.5px solid var(--ink);
  border-radius: 4px;
  background: var(--white);
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
  pointer-events: none;
}
</style>
