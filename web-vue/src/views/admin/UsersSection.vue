<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue';
import { ChevronDown, KeyRound, LogOut, Search, ShieldCheck, UserMinus, UserX } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import ConfirmDialog from '@/components/admin/ConfirmDialog.vue';
import { useAdminUiStore } from '@/stores/adminUi';
import {
  deleteUser, forceLogout, getUser, listUsers, purgeUser, renameUser,
  resetUserPassword, setUserRole, setUserStatus, type AdminUserRow,
} from '@/lib/admin';
import { formatTime, fromNow } from '@/lib/admin-format';

const ui = useAdminUiStore();
const q = ref('');
const status = ref('all');
const page = ref(1);
const rows = ref<AdminUserRow[]>([]);
const total = ref(0);
const loading = ref(true);
const expanded = ref<string | null>(null);
const detail = ref<any>(null);
const tempPassword = ref<{ nickname: string; password: string } | null>(null);
const pendingReset = ref<AdminUserRow | null>(null);
const pendingBan = ref<AdminUserRow | null>(null);
const pendingDelete = ref<AdminUserRow | null>(null);
const pendingPurge = ref<AdminUserRow | null>(null);
const busy = ref(false);
const renameValue = ref('');

async function load() {
  loading.value = true;
  try {
    const data = await listUsers({ q: q.value, status: status.value, page: page.value });
    rows.value = data.users ?? [];
    total.value = data.total ?? 0;
  } catch (e) {
    ui.notify(e instanceof Error ? e.message : '加载失败', 'error');
  } finally {
    loading.value = false;
  }
}
let debounceTimer = 0;
watch([q, status, page], () => {
  window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(load, q.value ? 300 : 0);
});
onMounted(() => load());
onUnmounted(() => window.clearTimeout(debounceTimer));

async function openDetail(row: AdminUserRow) {
  if (expanded.value === row.id) {
    expanded.value = null;
    detail.value = null;
    return;
  }
  expanded.value = row.id;
  detail.value = null;
  renameValue.value = row.nickname;
  const data = await ui.run(() => getUser(row.id));
  if (data) detail.value = data;
}
async function doStatus(row: AdminUserRow, next: 'active' | 'disabled') {
  const result = await ui.run(() => setUserStatus(row.id, next));
  if (result?.ok) {
    ui.notify(result.message || '已更新');
    load();
  } else if (result && !result.ok) ui.notify(result.message || '操作失败', 'error');
}
async function doReset(row: AdminUserRow) {
  const result = await ui.run(() => resetUserPassword(row.id));
  if (result?.ok) {
    tempPassword.value = { nickname: row.nickname, password: result.password };
    load();
  } else if (result && !result.ok) ui.notify(result.message, 'error');
}
async function doKick(row: AdminUserRow) {
  const result = await ui.run(() => forceLogout(row.id));
  if (result?.ok) ui.notify(result.message);
}
async function doRename(row: AdminUserRow) {
  const result = await ui.run(() => renameUser(row.id, renameValue.value));
  if (result?.ok) { ui.notify('昵称已更新'); load(); }
  else if (result && !result.ok) ui.notify(result.message, 'error');
}
async function doRole(row: AdminUserRow, role: 'user' | 'super_admin') {
  const result = await ui.run(() => setUserRole(row.id, role));
  if (result?.ok) { ui.notify('角色已更新'); load(); }
  else if (result && !result.ok) ui.notify(result.message, 'error');
}

const pageCount = () => Math.max(1, Math.ceil(total.value / 20));

async function confirmReset() {
  const row = pendingReset.value;
  if (!row) return;
  busy.value = true;
  await doReset(row);
  busy.value = false;
  pendingReset.value = null;
}
async function confirmBan() {
  const row = pendingBan.value;
  if (!row) return;
  busy.value = true;
  await doStatus(row, 'disabled');
  busy.value = false;
  pendingBan.value = null;
}
async function confirmDelete() {
  const row = pendingDelete.value;
  if (!row) return;
  busy.value = true;
  const result = await ui.run(() => deleteUser(row.id));
  busy.value = false;
  if (result?.ok) {
    ui.notify('账号已注销');
    pendingDelete.value = null;
    load();
  } else if (result && !result.ok) ui.notify(result.message, 'error');
}
async function confirmPurge() {
  const row = pendingPurge.value;
  if (!row) return;
  busy.value = true;
  const result = await ui.run(() => purgeUser(row.id));
  busy.value = false;
  if (result?.ok) {
    ui.notify('账号及全部数据已彻底删除');
    pendingPurge.value = null;
    expanded.value = null;
    detail.value = null;
    load();
  } else if (result && !result.ok) ui.notify(result.message, 'error');
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-2">
      <div>
        <h1 class="font-serif text-lg">用户</h1>
        <p class="mt-0.5 text-[11px] text-muted-foreground">共 {{ total }} 个账号（不含已注销）</p>
      </div>
      <div class="ml-auto flex items-center gap-2">
        <div class="relative">
          <Search class="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input v-model="q" placeholder="账号 / 昵称 / ID"
            class="h-8 w-52 rounded-md border border-border bg-background pl-8 pr-2.5 py-1 text-[12px] outline-none focus-visible:border-primary-border"
            @update:model-value="page = 1" />
        </div>
        <select v-model="status" class="h-8 rounded-md border border-border bg-background px-2 text-[12px] text-foreground" @change="page = 1">
          <option value="all">全部状态</option>
          <option value="active">正常</option>
          <option value="disabled">已停用</option>
        </select>
      </div>
    </div>

    <p v-if="loading && rows.length === 0" class="text-[13px] text-muted-foreground">载入中…</p>
    <p v-else-if="rows.length === 0" class="text-[13px] text-muted-foreground">没有匹配的账号。</p>
    <div v-else class="overflow-hidden rounded-lg border border-card-border">
      <div v-for="row in rows" :key="row.id" class="border-b border-border/60 last:border-b-0">
        <div class="flex flex-wrap items-center gap-2 px-3 py-2.5 text-[12px]">
          <button type="button" class="flex min-w-0 flex-1 items-center gap-2 text-left" @click="openDetail(row)">
            <ChevronDown class="size-3.5 shrink-0 text-muted-foreground transition-transform" :class="expanded === row.id ? 'rotate-180' : ''" />
            <span class="min-w-0">
              <span class="flex items-center gap-1.5">
                <span class="truncate text-foreground">{{ row.nickname }}</span>
                <ShieldCheck v-if="row.role === 'super_admin'" class="size-3 shrink-0 text-primary" />
                <span v-if="row.status === 'disabled'" class="rounded-sm bg-destructive/15 px-1 text-[10px] text-destructive">已停用</span>
                <span v-if="row.passwordWeak" title="口令强度不达标，该用户下次登录会被强制改密"
                  class="rounded-sm bg-warning/15 px-1 text-[10px] text-warning">弱口令</span>
              </span>
              <span class="mt-0.5 block font-mono text-[10px] text-muted-foreground tabular-nums">
                {{ row.phone }} · 答 {{ row.answers }} 题 · 发 {{ row.posts }} 帖
              </span>
            </span>
          </button>
          <span class="hidden text-[11px] text-muted-foreground sm:block">注册 {{ formatTime(row.createdAt).slice(0, 10) }}</span>
          <span class="hidden w-20 text-right text-[11px] text-muted-foreground md:block">{{ fromNow(row.lastLoginAt) }}</span>
          <div class="flex items-center gap-1">
            <Button v-if="row.status === 'disabled'" size="sm" variant="outline" class="h-7 px-2 text-[11px]" @click="doStatus(row, 'active')">恢复</Button>
            <Button v-else size="sm" variant="outline" class="h-7 px-2 text-[11px]" @click="pendingBan = row">
              <UserX class="mr-1 size-3" />停用
            </Button>
            <Button size="sm" variant="ghost" class="h-7 px-2 text-[11px]"
              title="注销账号：标记为已注销、账号名释放，内容保留但作者显示「已注销用户」" @click="pendingDelete = row">
              <UserMinus class="mr-1 size-3" />注销
            </Button>
            <Button size="sm" variant="ghost" class="h-7 px-2 text-[11px]"
              title="重置密码：当前密码立即失效，会生成新的临时密码（需要二次验证）" @click="pendingReset = row">
              <KeyRound class="mr-1 size-3" />重置密码
            </Button>
            <Button size="sm" variant="ghost" class="h-7 px-2 text-[11px]" title="强制下线" @click="doKick(row)">
              <LogOut class="size-3" />
            </Button>
          </div>
        </div>

        <div v-if="expanded === row.id" class="border-t border-border/60 bg-muted/40 px-3 py-3 text-[12px]">
          <p v-if="!detail" class="text-muted-foreground">载入中…</p>
          <div v-else class="space-y-3">
            <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div class="rounded-md bg-background/60 px-2.5 py-1.5">
                <div class="text-[10px] text-muted-foreground">答题</div>
                <div class="font-mono text-[13px] tabular-nums">{{ detail.stats.answers }}</div>
              </div>
              <div class="rounded-md bg-background/60 px-2.5 py-1.5">
                <div class="text-[10px] text-muted-foreground">正确率</div>
                <div class="font-mono text-[13px] tabular-nums">{{ detail.stats.accuracy }}%</div>
              </div>
              <div class="rounded-md bg-background/60 px-2.5 py-1.5">
                <div class="text-[10px] text-muted-foreground">错题</div>
                <div class="font-mono text-[13px] tabular-nums">{{ detail.stats.wrong }}</div>
              </div>
              <div class="rounded-md bg-background/60 px-2.5 py-1.5">
                <div class="text-[10px] text-muted-foreground">回复</div>
                <div class="font-mono text-[13px] tabular-nums">{{ detail.stats.replies }}</div>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <input v-model="renameValue" placeholder="新昵称"
                class="h-7 w-40 rounded-md border border-input bg-background px-2.5 py-1 text-[11px] outline-none focus-visible:border-primary-border" />
              <Button size="sm" variant="outline" class="h-7 text-[11px]" @click="doRename(row)">改昵称</Button>
              <Button v-if="row.role === 'super_admin'" size="sm" variant="outline" class="h-7 text-[11px]" @click="doRole(row, 'user')">取消超管</Button>
              <Button v-else size="sm" variant="outline" class="h-7 text-[11px]" @click="doRole(row, 'super_admin')">设为超管</Button>
              <Button size="sm" variant="destructive" class="h-7 text-[11px]" title="不可逆：连同该用户全部数据和发帖一起删除" @click="pendingPurge = row">彻底删除</Button>
            </div>
            <div v-if="detail.recentPosts?.length">
              <p class="text-[11px] text-muted-foreground">最近发帖</p>
              <ul class="mt-1 space-y-0.5">
                <li v-for="post in detail.recentPosts" :key="post.id" class="truncate text-[11px] text-muted-foreground">
                  {{ formatTime(post.at).slice(5) }} · {{ post.title }}{{ post.hidden ? '（已隐藏）' : '' }}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="flex items-center justify-between text-[11px] text-muted-foreground">
      <span>第 {{ page }} / {{ pageCount() }} 页</span>
      <div class="flex gap-1.5">
        <Button size="sm" variant="outline" class="h-7 text-[11px]" :disabled="page <= 1" @click="page = page - 1">上一页</Button>
        <Button size="sm" variant="outline" class="h-7 text-[11px]" :disabled="page >= pageCount()" @click="page = page + 1">下一页</Button>
      </div>
    </div>

    <ConfirmDialog :open="!!pendingReset" title="重置这个账号的密码？"
      :description="pendingReset ? `${pendingReset.nickname}（${pendingReset.phone}）当前密码会立即失效，并生成一个新临时密码（只显示这一次）。该账号会被踢下线，请确认后线下告知本人。` : ''"
      confirm-text="确认重置密码" danger :require-text="pendingReset?.nickname ?? ''" :busy="busy"
      @cancel="pendingReset = null" @confirm="confirmReset" />

    <ConfirmDialog :open="!!pendingBan" title="停用这个账号？"
      :description="pendingBan ? `${pendingBan.nickname}（${pendingBan.phone}）将立即被踢下线，无法登录。内容保留。注意：没有「定时封禁」入口时这里就是永久停用。` : ''"
      confirm-text="停用" danger :busy="busy" @cancel="pendingBan = null" @confirm="confirmBan" />

    <ConfirmDialog :open="!!pendingDelete" title="注销这个账号？"
      description="账号会被标记为已注销，账号名释放，内容保留但作者显示「已注销用户」。此操作不可撤销。"
      confirm-text="注销" danger :require-text="pendingDelete?.phone.slice(-4) ?? ''" :busy="busy"
      @cancel="pendingDelete = null" @confirm="confirmDelete" />

    <ConfirmDialog :open="!!pendingPurge" title="彻底删除这个账号？"
      :description="pendingPurge ? `⚠️ 不可逆！${pendingPurge.nickname}（${pendingPurge.phone}）的账号、答题记录、错题、设置、发帖与回复、通知等将全部从数据库永久删除，无法恢复。请原样输入昵称「${pendingPurge.nickname}」确认。` : ''"
      confirm-text="永久删除" danger :require-text="pendingPurge?.nickname ?? ''" :busy="busy"
      @cancel="pendingPurge = null" @confirm="confirmPurge" />

    <div v-if="tempPassword" class="fixed inset-0 z-50 grid place-items-center bg-background/80 px-4 backdrop-blur-sm">
      <div class="w-full max-w-sm rounded-xl border border-card-border bg-card p-5 shadow-xl">
        <h2 class="font-serif text-base">临时密码（只显示这一次）</h2>
        <p class="mt-1.5 text-[12px] text-muted-foreground">
          {{ tempPassword.nickname }} 的密码已重置，请线下告知用户，让对方登录后立即修改。
        </p>
        <div class="mt-3 rounded-md bg-muted px-3 py-2.5 font-mono text-sm tracking-wider">{{ tempPassword.password }}</div>
        <Button class="mt-4 w-full" @click="tempPassword = null">我已记下</Button>
      </div>
    </div>
  </div>
</template>
