<script setup lang="ts">
import { RouterLink } from 'vue-router';
</script>

<template>
  <div class="grid min-h-[70vh] place-items-center px-5 text-center text-foreground">
    <div>
      <p class="font-mono text-[11px] tracking-[0.2em] text-muted-foreground">404 · LOST IN SPACE</p>
      <h1 class="mt-3 text-3xl">这一页<span class="marker">没有题目</span></h1>
      <p class="mt-3 text-sm text-muted-foreground">地址可能写错了，回到题库继续今天的练习吧。</p>
      <RouterLink to="/" class="mt-6 inline-flex rounded-md border border-primary-border bg-primary px-4 py-2 text-sm text-primary-foreground">回到首页</RouterLink>
    </div>
  </div>
</template>
