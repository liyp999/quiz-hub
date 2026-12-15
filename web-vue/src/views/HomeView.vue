<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter, RouterLink } from 'vue-router';
import { ArrowRight, ArrowUpRight, ChevronDown, Layers, Radio } from 'lucide-vue-next';
import * as catalog from '@/data/catalog';
import type { StageId } from '@/data/catalog';
import AnnouncementBar from '@/components/AnnouncementBar.vue';
import StageTabs from '@/components/StageTabs.vue';
import SubjectCard from '@/components/SubjectCard.vue';
import { readAnswers, todayStats, wrongList } from '@/lib/progress';
import { readPosts } from '@/lib/community';

const router = useRouter();
const today = todayStats();
const wrong = ref(wrongList());
const answers = readAnswers();
const posts = readPosts();
const stage = ref<StageId>('primary');
const bankReady = ref(false);

onMounted(async () => {
  const stages = [...new Set(wrong.value.slice(0, 3).map((e) => catalog.stageOfQuestionId(e.id)).filter((s): s is StageId => s !== null))];
  if (!stages.length) return;
  if (stages.every(catalog.stageLoaded)) { bankReady.value = true; return; }
  try { await catalog.ensureStages(stages); bankReady.value = true; } catch { /* 忽略 */ }
});

const rate = computed(() => today.answered > 0 ? Math.round((today.correct / today.answered) * 100) : null);
const stageInfo = computed(() => catalog.stageMeta(stage.value));
const subjects = computed(() => catalog.subjectTotals(stage.value));
const subjectCount = catalog.STAGES.reduce((a, s) => a + s.subjects.length, 0);
const pairs = computed(() => subjects.value.reduce((a, item) => a + item.grades, 0));
const recentWrong = computed(() => wrong.value.slice(0, 3).map((entry) => ({ entry, question: catalog.QUESTION_MAP[entry.id] })).filter((x) => x.question));

function open(subject: string, grade?: string) {
  const query = new URLSearchParams({ stage: stage.value, subject });
  if (grade) query.set('grade', grade);
  router.push(`/practice?${query.toString()}`);
}
function metaOf(q: any) { return catalog.questionMeta(q); }
</script>

<template>
  <div class="mx-auto max-w-5xl px-5 md:px-10">
    <section class="relative -mx-5 overflow-hidden px-5 pb-16 pt-9 md:-mx-10 md:px-10 md:pt-14">
      <div class="pointer-events-none absolute inset-x-8 top-0 h-px hairline-glow" />
      <div class="pointer-events-none absolute -left-16 top-4 size-[560px] rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--primary)_14%,transparent),transparent_72%)] blur-2xl" />
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] text-foreground/80">
          <span class="size-1.5 animate-pulse rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" />NIGHT STUDY · 自习室
        </p>
        <RouterLink to="/music" class="glass flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground">
          <Radio class="size-3.5 text-primary" />边做题边听点声音
        </RouterLink>
      </div>
      <h1 class="mt-8 max-w-2xl text-[2.15rem] leading-[1.16] text-foreground md:text-[3.35rem] md:leading-[1.12]">
        先选学段，<br />再挑<span class="text-aurora">科目和年级</span>
      </h1>
      <p class="mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground">
        学前到高三按教材分年级编排，大学四六级、考研、行测与技术面试另成两块。每一科都能看清自己练的是几年级、哪一块知识点。
      </p>
      <div class="mt-6 flex flex-wrap items-center gap-2">
        <span class="glass flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80"><Layers class="size-3 text-primary" />{{ catalog.STAGES.length }} 个学段</span>
        <span class="glass rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">{{ subjectCount }} 个科目</span>
        <span class="glass rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">{{ catalog.TOTAL }} 道题</span>
        <span class="glass rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">{{ wrong.length }} 道待复习</span>
      </div>
      <div class="mt-9 flex items-end justify-between gap-4 border-t border-border/50 pt-5">
        <div>
          <p class="font-serif text-[15px] leading-relaxed text-foreground/85">「星光不问赶路人，时光不负有心人。」</p>
          <p class="mt-1 font-mono text-[10px] tracking-[0.16em] text-muted-foreground">DAILY LINE · 每日一句</p>
        </div>
        <a href="#subjects" class="hidden shrink-0 flex-col items-center gap-1 text-[10px] tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground sm:flex">
          向下滚动<ChevronDown class="size-4 animate-bounce text-primary" />
        </a>
      </div>
      <div class="pointer-events-none absolute inset-x-0 bottom-0 h-16 overflow-hidden">
        <svg viewBox="0 0 1440 90" preserveAspectRatio="none" class="h-full w-full">
          <path d="M0,44 C220,92 420,4 720,30 C1010,55 1210,92 1440,38 L1440,90 L0,90 Z" class="fill-card/25" />
          <path d="M0,44 C220,92 420,4 720,30 C1010,55 1210,92 1440,38" fill="none" class="stroke-primary/30" stroke-width="1.2" />
        </svg>
      </div>
    </section>

    <div class="glass grid grid-cols-3 divide-x divide-border/60 rounded-2xl">
      <div class="px-4 py-4"><p class="font-mono text-2xl text-foreground md:text-3xl">{{ today.answered }}</p><p class="mt-1 text-[11px] text-muted-foreground">今日已答</p></div>
      <div class="px-4 py-4 md:px-6"><p class="font-mono text-2xl text-primary md:text-3xl">{{ rate === null ? '—' : `${rate}%` }}</p><p class="mt-1 text-[11px] text-muted-foreground">今日正确率</p></div>
      <div class="px-4 py-4 md:px-6"><p class="font-mono text-2xl text-accent md:text-3xl">{{ wrong.length }}</p><p class="mt-1 text-[11px] text-muted-foreground">待复习错题</p></div>
    </div>

    <AnnouncementBar />

    <section id="subjects" class="mt-10">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="font-mono text-[11px] tracking-[0.16em] text-muted-foreground">STAGE · SUBJECT · GRADE</p>
          <h2 class="mt-1.5 text-2xl text-foreground">按学段挑科目</h2>
        </div>
        <p class="text-xs text-muted-foreground">点年级直接进对应练习，只练这一册</p>
      </div>
      <div class="mt-5"><StageTabs :active="stage" @change="stage = $event" /></div>
      <div class="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-l-2 border-primary/60 pl-3.5">
        <p class="text-lg text-foreground">{{ stageInfo.name }}</p>
        <p class="font-mono text-[11px] text-muted-foreground">{{ stageInfo.tag }}</p>
        <p class="text-xs leading-relaxed text-muted-foreground">{{ stageInfo.intro }}</p>
        <p class="ml-auto font-mono text-[11px] text-primary/85">{{ catalog.stageTotal(stage) }} 道题</p>
      </div>
      <div class="mt-4 grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SubjectCard v-for="item in subjects" :key="`${stage}-${item.subject.id}`"
          :stage="stage" :subject="item.subject" :total="item.total"
          :grade-rows="catalog.gradeGroups(stage, item.subject.id).map((row) => ({ id: row.grade.id, name: row.grade.name, total: row.total }))"
          :done-ids="answers" @open="open(item.subject.id, $event)" />
      </div>
      <p class="mt-3 font-mono text-[10.5px] tracking-[0.06em] text-muted-foreground">{{ subjects.length }} 个科目 · 覆盖 {{ pairs }} 个「科目 × 年级」组合</p>
    </section>

    <section v-if="bankReady && recentWrong.length" class="mt-12">
      <div class="flex items-end justify-between">
        <h2 class="text-xl text-foreground">最近错的三道</h2>
        <RouterLink to="/review" class="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">进错题本 <ArrowUpRight class="size-3.5" /></RouterLink>
      </div>
      <ul class="glass mt-3 divide-y divide-border/60 rounded-2xl px-5">
        <li v-for="row in recentWrong" :key="row.entry.id">
          <RouterLink to="/review" class="group flex items-center gap-4 py-3.5">
            <span class="w-[136px] shrink-0 truncate font-mono text-[10px] text-muted-foreground">{{ metaOf(row.question).stageName }}·{{ metaOf(row.question).gradeName }}·{{ metaOf(row.question).subjectName }}</span>
            <span class="min-w-0 flex-1 truncate text-sm text-foreground transition-colors group-hover:text-primary">{{ row.question.stem }}</span>
            <ArrowRight class="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
          </RouterLink>
        </li>
      </ul>
    </section>

    <section class="mt-12">
      <div class="flex items-end justify-between">
        <div>
          <h2 class="text-xl text-foreground">交流区在聊什么</h2>
          <p class="mt-1 text-xs text-muted-foreground">方法、错题归因、作息安排，都可以摆到桌面上聊。</p>
        </div>
        <RouterLink to="/community" class="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">进交流区 <ArrowUpRight class="size-3.5" /></RouterLink>
      </div>
      <ul class="glass mt-3 divide-y divide-border/60 rounded-2xl px-5">
        <li v-for="post in posts.slice(0, 3)" :key="post.id">
          <RouterLink to="/community" class="group flex items-center gap-4 py-3.5">
            <span class="font-mono text-[10px] text-muted-foreground">{{ post.author }}</span>
            <span class="min-w-0 flex-1 truncate text-sm text-foreground transition-colors group-hover:text-primary">{{ post.title }}</span>
            <span class="font-mono text-[10px] text-muted-foreground">{{ post.replies.length }} 回复</span>
          </RouterLink>
        </li>
      </ul>
    </section>
    <p class="mt-12 border-t border-border/50 pt-4 text-[11px] leading-relaxed text-muted-foreground">答题记录与错题本跟着账号走，换设备登录也能接着练。</p>
  </div>
</template>
