<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { RouterLink, RouterView, useRoute } from 'vue-router';
import {
  ArrowLeft, BarChart3, BookOpen, Database, FileClock, Flag, LayoutDashboard,
  Megaphone, MessageSquare, Music2, ShieldCheck, Sparkles, Users,
} from 'lucide-vue-next';
import { useAdminUiStore } from '@/stores/adminUi';
import { useAuthStore } from '@/stores/auth';
import { cn } from '@/lib/utils';

const NAV = [
  { to: '/admin', label: '总览', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: '用户', icon: Users },
  { to: '/admin/content', label: '内容', icon: MessageSquare },
  { to: '/admin/reports', label: '举报', icon: Flag },
  { to: '/admin/announcements', label: '公告', icon: Megaphone },
  { to: '/admin/questions', label: '题目', icon: BookOpen },
  { to: '/admin/question-bank', label: '题库补充', icon: Sparkles },
  { to: '/admin/music', label: '音乐', icon: Music2 },
  { to: '/admin/stats', label: '数据', icon: BarChart3 },
  { to: '/admin/ops', label: '运维', icon: Database },
  { to: '/admin/audit', label: '审计', icon: FileClock },
];
const route = useRoute();
const ui = useAdminUiStore();
const auth = useAuthStore();
const sudoActive = computed(() => ui.sudoUntil > Date.now());
const isActive = (item: typeof NAV[0]) => item.end ? route.path === item.to : route.path.startsWith(item.to);
onMounted(() => ui.init());
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <header class="sticky top-0 z-30 border-b border-border bg-background/92 backdrop-blur">
      <div class="mx-auto flex h-14 max-w-[1180px] items-center gap-3 px-4">
        <RouterLink to="/" class="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft class="size-3.5" />返回前台</RouterLink>
        <span class="h-4 w-px bg-border" />
        <span class="font-serif text-[15px] tracking-wide">运营后台</span>
        <span class="ml-auto flex items-center gap-2 text-[11px] text-muted-foreground">
          <ShieldCheck :class="cn('size-3.5', sudoActive ? 'text-success' : 'text-muted-foreground/60')" />
          {{ sudoActive ? `已验证至 ${ui.formatTime(ui.sudoUntil)}` : '高危操作需二次验证' }}
        </span>
        <span class="hidden text-[11px] text-muted-foreground sm:inline">{{ auth.user?.nickname }}</span>
      </div>
    </header>
    <div class="mx-auto flex max-w-[1180px] gap-6 px-4 py-6">
      <aside class="hidden w-40 shrink-0 md:block">
        <nav class="sticky top-20 grid gap-0.5">
          <RouterLink v-for="item in NAV" :key="item.to" :to="item.to"
            :class="cn('flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px] transition-colors',
              isActive(item) ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground')">
            <component :is="item.icon" class="size-3.5" />{{ item.label }}
          </RouterLink>
        </nav>
      </aside>
      <main class="min-w-0 flex-1 pb-16">
        <div class="-mx-1 mb-5 flex gap-1 overflow-x-auto pb-1 md:hidden">
          <RouterLink v-for="item in NAV" :key="item.to" :to="item.to"
            :class="cn('shrink-0 rounded-full border px-3 py-1.5 text-[12px] transition-colors',
              isActive(item) ? 'border-primary-border bg-primary/12 text-foreground' : 'border-border text-muted-foreground')">{{ item.label }}</RouterLink>
        </div>
        <RouterView />
      </main>
    </div>

    <div v-if="ui.toast" class="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
      <div class="rounded-md border px-3.5 py-2 text-[12px] shadow-lg"
        :class="ui.toast.kind === 'error' ? 'border-destructive-border bg-destructive/15 text-destructive' : 'border-primary-border bg-primary/12 text-foreground'">{{ ui.toast.message }}</div>
    </div>

    <div v-if="ui.sudoOpen" class="fixed inset-0 z-50 grid place-items-center bg-background/80 px-4 backdrop-blur-sm">
      <form @submit.prevent="ui.submitSudo()" class="w-full max-w-sm rounded-xl border border-card-border bg-card p-5 shadow-xl">
        <h2 class="font-serif text-base">确认是本人</h2>
        <p class="mt-1 text-[12px] leading-5 text-muted-foreground">这个操作影响面较大，请输入<strong class="font-medium text-foreground">当前登录账号{{ ui.adminPhone ? `（${ui.adminPhone}）` : '' }}的登录密码</strong>，和登录时用的一样。验证后 15 分钟内不再重复询问。</p>
        <input v-model="ui.password" type="password" name="quizhub-sudo-password" autocomplete="off" data-lpignore="true" placeholder="当前账号的登录密码"
          class="mt-4 h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm outline-none focus-visible:border-ring" />
        <p v-if="ui.sudoError" class="mt-2 text-[11px] text-destructive">{{ ui.sudoError }}</p>
        <div class="mt-4 flex gap-2">
          <button type="button" @click="ui.cancelSudo()" class="flex-1 rounded-md border border-border px-3 py-2 text-sm">取消</button>
          <button type="submit" :disabled="ui.sudoBusy || !ui.password" class="flex-1 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50">{{ ui.sudoBusy ? '验证中…' : '验证' }}</button>
        </div>
      </form>
    </div>
  </div>
</template>
