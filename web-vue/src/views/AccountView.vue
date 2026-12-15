<script setup lang="ts">
import { useRouter, RouterLink } from 'vue-router';
import { LogOut, KeyRound, ShieldCheck } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import { useAuthStore } from '@/stores/auth';
import InstallCard from './account/InstallCard.vue';
import StudyStats from './account/StudyStats.vue';

const auth = useAuthStore();
const router = useRouter();
const user = auth.user;
const PROVIDER_LABEL: Record<string, string> = { phone: '账号登录', wechat: '微信登录', qq: 'QQ 登录' };
function dateLabel(v: number) { return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(v)); }
function signOut() { auth.signOut(); router.replace('/login'); }
</script>

<template>
  <div v-if="user" class="mx-auto max-w-5xl px-5 pt-9 md:px-10 md:pt-14">
    <p class="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">ACCOUNT</p>
    <h1 class="mt-3 text-[2rem] leading-[1.15] md:text-[2.6rem]">这张<span class="marker">自习桌</span>归你</h1>
    <p class="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">账号、密码和登录方式都在这一页管理。</p>
    <div class="mt-8 rounded-xl border border-border bg-card p-5 md:p-6">
      <div class="flex items-center gap-4">
        <div class="grid size-12 shrink-0 place-items-center rounded-md bg-primary font-serif text-lg text-primary-foreground">{{ user.nickname.slice(0, 1) }}</div>
        <div class="min-w-0">
          <p class="truncate font-serif text-lg text-foreground">{{ user.nickname }}</p>
          <p class="mt-0.5 truncate text-xs text-muted-foreground">{{ PROVIDER_LABEL[user.provider] ?? user.provider }}{{ user.phone ? ` · ${user.phone}` : '' }}</p>
        </div>
      </div>
      <div class="mt-5 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
        <div><p class="text-[11px] text-muted-foreground">注册时间</p><p class="mt-0.5 text-sm font-medium text-foreground">{{ dateLabel(user.createdAt) }}</p></div>
        <div><p class="text-[11px] text-muted-foreground">数据存放</p><p class="mt-0.5 text-sm font-medium text-foreground">跟随账号，换设备也在</p></div>
        <div class="sm:col-span-2"><p class="text-[11px] text-muted-foreground">登录校验</p><p class="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-foreground"><ShieldCheck class="size-3.5 text-primary" />已开启登录保护</p></div>
      </div>
      <div class="mt-6 flex flex-wrap gap-2">
        <RouterLink v-if="user.role === 'super_admin'" to="/admin" class="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"><ShieldCheck class="size-4" />运营后台</RouterLink>
        <RouterLink v-if="user.phone" to="/password" class="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm"><KeyRound class="size-4" />修改密码</RouterLink>
        <Button variant="secondary" @click="signOut"><LogOut class="size-4" />退出登录</Button>
      </div>
      <p v-if="user.role === 'super_admin'" class="mt-3 text-[11px] text-muted-foreground">当前身份：<span class="text-primary">超级管理员</span>，可管理用户、内容与系统。</p>
      <p v-if="!user.phone" class="mt-4 text-[11px] leading-relaxed text-muted-foreground">当前账号通过第三方授权登录，没有设置密码。如需用密码登录，请用账号注册一个。</p>
    </div>
    <StudyStats />
    <InstallCard />
  </div>
</template>
