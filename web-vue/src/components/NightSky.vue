<script setup lang="ts">
const GLYPH_POOL = ['∑', '∫', 'λ', 'π', '♪', '√', 'x²', 'f(x)', 'A+', '101', '∞', 'φ', 'θ', '÷'];
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const stars = Array.from({ length: 96 }, (_, i) => ({
  id: i, x: rand(0, 100), y: rand(0, 88), size: rand(1, 2.6), delay: rand(0, 6), duration: rand(2.6, 6.5),
}));
const glyphs = Array.from({ length: 16 }, (_, i) => ({
  id: i, char: GLYPH_POOL[i % GLYPH_POOL.length], x: rand(4, 92), delay: rand(0, 30), duration: rand(24, 42), size: rand(11, 24),
}));
const beams = Array.from({ length: 5 }, (_, i) => ({
  id: i, x: rand(6, 94), top: rand(0, 18), delay: rand(0, 9), height: rand(18, 38),
}));
</script>

<template>
  <div aria-hidden class="night-sky pointer-events-none fixed inset-0 -z-10 overflow-hidden">
    <div class="aurora aurora-a" />
    <div class="aurora aurora-b" />
    <div class="aurora-arc" />
    <div class="aurora-band" />
    <div class="aurora aurora-c" />
    <div class="tech-grid" />
    <span v-for="b in beams" :key="'b'+b.id" class="light-beam"
      :style="{ left: `${b.x}%`, top: `${b.top}%`, height: `${b.height}vh`, animationDelay: `${b.delay}s` }" />
    <span v-for="s in stars" :key="'s'+s.id" class="star"
      :style="{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.size}px`, height: `${s.size}px`, animationDelay: `${s.delay}s`, animationDuration: `${s.duration}s` }" />
    <span v-for="g in glyphs" :key="'g'+g.id" class="study-glyph"
      :style="{ left: `${g.x}%`, bottom: '0%', fontSize: `${g.size}px`, animationDelay: `${g.delay}s`, animationDuration: `${g.duration}s` }">{{ g.char }}</span>
    <span class="shooting-star" style="top:14%;animation-delay:4s" />
    <span class="shooting-star" style="top:38%;animation-delay:17s" />
    <div class="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/15 to-transparent" />
  </div>
</template>
