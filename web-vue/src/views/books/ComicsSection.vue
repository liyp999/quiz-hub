<script setup lang="ts">
import { ExternalLink, Info, ShieldCheck } from 'lucide-vue-next';
import { COMIC_GROUPS, type IComicSource } from '@/data/comics';
import { cn } from '@/lib/utils';
const BADGE_STYLE: Record<string, string> = { 推荐: 'border-primary/60 text-primary', 官方: 'border-accent/60 text-accent', 繁中: 'border-accent/60 text-accent', 免费专区: 'border-primary/50 text-primary' };
const host = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');
</script>

<template>
  <div>
    <div class="glass flex items-start gap-2.5 rounded-xl border-primary/30 p-4">
      <ShieldCheck class="mt-0.5 size-4 shrink-0 text-primary" />
      <p class="text-[12.5px] leading-relaxed text-muted-foreground">漫画版权归各平台与作者所有，本站不转载正文。下方均为<strong class="font-medium text-foreground">正版平台的官方入口</strong>，点击在新标签页打开；免费范围与地区限制以平台页面为准。</p>
    </div>
    <section v-for="group in COMIC_GROUPS" :key="group.id" class="mt-8">
      <p class="font-mono text-[10px] tracking-[0.16em] text-muted-foreground">COMIC · {{ group.id.toUpperCase() }}</p>
      <h2 class="mt-1 text-[1.15rem] text-foreground">{{ group.title }}</h2>
      <p class="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{{ group.subtitle }}</p>
      <div class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <article v-for="source in group.sources" :key="source.id" class="glass flex flex-col rounded-2xl p-5 transition-colors hover:border-primary/40">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0"><p class="text-[15px] leading-snug text-foreground">{{ source.name }}</p><p class="mt-1 font-mono text-[10.5px] text-muted-foreground">{{ host(source.url) }}</p></div>
            <span class="shrink-0 rounded-full border px-2 py-0.5 text-[10.5px]" :class="BADGE_STYLE[source.badge] ?? 'border-border text-muted-foreground'">{{ source.badge }}</span>
          </div>
          <p class="mt-3 text-[12.5px] leading-relaxed text-muted-foreground">{{ source.desc }}</p>
          <div class="mt-3 flex flex-wrap gap-1.5"><span v-for="tag in source.tags" :key="tag" class="rounded-md bg-card/60 px-2 py-1 text-[11.5px] text-foreground/80">{{ tag }}</span></div>
          <p class="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground/80"><Info class="mt-0.5 size-3 shrink-0" />{{ source.note }}</p>
          <a :href="source.url" target="_blank" rel="noreferrer noopener" class="mt-auto flex items-center justify-between gap-2 border-t border-border/50 pt-3 text-[11.5px] text-primary/90 transition-colors hover:text-primary">前往平台阅读<ExternalLink class="size-3.5" /></a>
        </article>
      </div>
    </section>
  </div>
</template>
