<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import { ArrowLeft, AudioLines } from 'lucide-vue-next';
import * as catalog from '@/data/catalog';
import type { StageId } from '@/data/catalog';
import type { IQuestion } from '@/data/types';
import { recordAttempt, wrongList } from '@/lib/progress';
import { useCatalogReady } from '@/lib/use-catalog';
import { cn } from '@/lib/utils';
import QuestionCard from './practice/QuestionCard.vue';
import SessionResult from './practice/SessionResult.vue';

const route = useRoute();
const catalogReady = useCatalogReady();
const stageParam = computed(() => route.query.stage as string | undefined);
const subjectParam = computed(() => route.query.subject as string | undefined);
const grade = computed(() => route.query.grade as string | undefined);
const topic = computed(() => route.query.topic as string | undefined);
const isWrongDrill = computed(() => route.query.source === 'wrong');
const wrongIds = ref<string[]>(isWrongDrill.value ? wrongList().map((w) => w.id) : []);

const stage = computed(() => catalog.stageMeta((stageParam.value ?? 'primary') as StageId));
const subject = computed(() => catalog.subjectMeta(stage.value.id, subjectParam.value ?? ''));
const valid = computed(() => Boolean(subjectParam.value && subject.value));
const questions = computed<IQuestion[]>(() => {
  if (isWrongDrill.value) return wrongIds.value.map((id) => catalog.QUESTION_MAP[id]).filter((q): q is IQuestion => Boolean(q));
  if (valid.value) return catalog.questionsOf(stage.value.id, subjectParam.value!, grade.value, topic.value);
  return [];
});

const index = ref(0);
const answers = ref<Record<string, number>>({});
const pick = ref<number | null>(null);
const finished = ref(false);
const current = computed(() => questions.value[index.value]);
const recorded = computed(() => current.value ? answers.value[current.value.id] : undefined);
const revealed = computed(() => recorded.value !== undefined);
const shown = computed(() => revealed.value ? recorded.value : pick.value);
const gradeName = computed(() => grade.value && subject.value ? (subject.value.grades.find((g) => g.id === grade.value)?.name ?? grade.value) : null);
const heading = computed(() => isWrongDrill.value ? '错题重做' : subject.value ? `${stage.value.name} · ${gradeName.value ?? '全部年级'} · ${subject.value.name}` : '练习');
const scope = computed(() => topic.value ? `知识点：${catalog.topicLabel(topic.value)}` : '');
const gradeRows = computed(() => valid.value && subject.value ? catalog.gradeGroups(stage.value.id, subject.value.id) : []);
const scopeLink = (g?: string) => {
  const q = new URLSearchParams({ stage: stage.value.id, subject: subjectParam.value ?? '' });
  if (g) q.set('grade', g);
  if (topic.value) q.set('topic', topic.value);
  return `/practice?${q.toString()}`;
};

function confirm() {
  if (!current.value || pick.value === null || revealed.value) return;
  answers.value = { ...answers.value, [current.value.id]: pick.value };
  recordAttempt(current.value.id, pick.value, pick.value === current.value.answer);
}
function goNext() {
  pick.value = null;
  if (index.value + 1 >= questions.value.length) { finished.value = true; return; }
  index.value += 1;
}
function restart() { answers.value = {}; pick.value = null; index.value = 0; finished.value = false; }

function onKey(e: KeyboardEvent) {
  if (finished.value || !current.value) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target as HTMLElement | null;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.closest('button, a, [role="button"]'))) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    if (revealed.value) {
      pick.value = null;
      if (index.value + 1 >= questions.value.length) finished.value = true;
      else index.value += 1;
    } else if (pick.value !== null) {
      answers.value = { ...answers.value, [current.value.id]: pick.value };
      recordAttempt(current.value.id, pick.value, pick.value === current.value.answer);
    }
    return;
  }
  if (revealed.value) return;
  const digit = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : null;
  const letter = /^[a-fA-F]$/.test(e.key) ? e.key.toUpperCase().charCodeAt(0) - 65 : null;
  const opt = digit ?? letter;
  if (opt !== null && opt < current.value.options.length) { e.preventDefault(); pick.value = opt; }
}
onMounted(() => window.addEventListener('keydown', onKey));
onUnmounted(() => window.removeEventListener('keydown', onKey));
// 路由参数变化（选年级）时重置进度
watch(() => route.fullPath, () => { index.value = 0; answers.value = {}; pick.value = null; finished.value = false; wrongIds.value = isWrongDrill.value ? wrongList().map((w) => w.id) : []; });

function barClass(q: IQuestion, i: number) {
  const answered = answers.value[q.id] !== undefined;
  const right = answered && answers.value[q.id] === q.answer;
  return answered ? (right ? 'bg-primary' : 'bg-destructive') : i === index.value ? 'bg-accent' : 'bg-border';
}
</script>

<template>
  <div v-if="!catalogReady" class="grid min-h-[60vh] place-items-center px-5">
    <div class="flex flex-col items-center gap-3">
      <span class="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <span class="font-mono text-[11px] tracking-widest text-muted-foreground">题库加载中</span>
    </div>
  </div>
  <div v-else class="mx-auto max-w-3xl px-5 pt-8 md:px-8 md:pt-12">
    <div class="flex items-center justify-between">
      <RouterLink to="/" class="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft class="size-3.5" />返回题库</RouterLink>
      <RouterLink to="/music" class="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"><AudioLines class="size-3.5" />电台</RouterLink>
    </div>

    <div v-if="questions.length === 0" class="mt-12 rounded-xl border border-dashed border-border p-8 text-center">
      <p class="font-serif text-xl text-foreground">这里还没有题目</p>
      <p class="mt-2 text-sm text-muted-foreground">{{ isWrongDrill ? '错题本是空的——先去刷几道，答错的题会自动记下来。' : '换一个科目，或者回到题库首页重新选学段与年级。' }}</p>
      <RouterLink to="/" class="mt-5 inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">回到题库</RouterLink>
    </div>
    <SessionResult v-else-if="finished" :title="heading" :questions="questions" :answers="answers" @restart="restart" />
    <template v-else>
      <div class="mt-6">
        <div class="flex flex-wrap items-center gap-2">
          <span class="rounded-sm bg-secondary px-2 py-0.5 font-mono text-[10px] tracking-[0.1em] text-muted-foreground">{{ stage.name }}</span>
          <span v-if="gradeName" class="rounded-sm bg-primary/12 px-2 py-0.5 text-[11px] text-primary">{{ gradeName }}</span>
          <span v-if="subject" class="text-[13px] text-foreground">{{ subject.name }}</span>
          <span class="ml-auto font-mono text-[11px] text-muted-foreground">{{ questions.length }} 题</span>
        </div>
        <h1 class="mt-2.5 text-xl leading-snug text-foreground md:text-2xl">{{ heading }}</h1>
        <p v-if="scope" class="mt-1.5 font-mono text-[11px] text-muted-foreground">{{ scope }}</p>
        <div v-if="!isWrongDrill && gradeRows.length > 1" class="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto pb-1">
          <RouterLink :to="scopeLink()" :class="cn('shrink-0 rounded-full border px-3 py-1 text-[11.5px] transition-colors', !grade ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:border-primary hover:text-foreground')">全部年级</RouterLink>
          <RouterLink v-for="row in gradeRows" :key="row.grade.id" :to="scopeLink(row.grade.id)"
            :class="cn('shrink-0 rounded-full border px-3 py-1 text-[11.5px] transition-colors', grade === row.grade.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:border-primary hover:text-foreground')">
            {{ row.grade.name }}<span class="ml-1 font-mono text-[10px] opacity-70">{{ row.total }}</span>
          </RouterLink>
        </div>
        <div class="mt-5 flex gap-1">
          <span v-for="(q, i) in questions" :key="q.id" class="h-1.5 flex-1 rounded-full transition-colors" :class="barClass(q, i)" />
        </div>
      </div>
      <QuestionCard v-if="current" :key="current.id" :question="current" :order="index + 1" :total="questions.length"
        :selected="shown ?? null" :revealed="revealed" :is-last="index + 1 >= questions.length"
        @pick="(o) => { if (!revealed) pick = o; }" @confirm="confirm" @next="goNext" />
    </template>
  </div>
</template>
