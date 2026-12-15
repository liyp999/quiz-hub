<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { Database, Download, RefreshCw, ShieldOff } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import ConfirmDialog from '@/components/admin/ConfirmDialog.vue';
import GujiSourceCard from './GujiSourceCard.vue';
import { useAdminUiStore } from '@/stores/adminUi';
import {
  clearLimit, createBackup, downloadBackup, getSystem,
  listBackups, listLimits, restoreBackup,
} from '@/lib/admin';
import { formatBytes, formatTime } from '@/lib/admin-format';

type LimitRow = { key: string; failures: number; locked_until: number; locked: boolean; updated_at: number };
type BackupRow = { name: string; size: number; at: number };

const ui = useAdminUiStore();
const system = ref<any>(null);
const backups = ref<BackupRow[]>([]);
const limits = ref<LimitRow[]>([]);
const busy = ref(false);
const pendingRestore = ref<string | null>(null);

async function load() {
  try {
    const [sys, backupData, limitData] = await Promise.all([getSystem(), listBackups(), listLimits()]);
    system.value = sys.system;
    backups.value = backupData.backups ?? [];
    limits.value = limitData.limits ?? [];
  } catch (e) {
    ui.notify(e instanceof Error ? e.message : '加载失败', 'error');
  }
}
onMounted(() => load());

async function backupNow() {
  busy.value = true;
  const result = await ui.run(() => createBackup());
  busy.value = false;
  if (result?.ok) {
    ui.notify('备份完成');
    load();
  } else if (result && !result.ok) ui.notify(result.message, 'error');
}

async function download(name: string) {
  try {
    await downloadBackup(name);
    ui.notify('已开始下载');
  } catch (e) {
    if (e instanceof Error && e.message === 'sudo_required') {
      ui.notify('下载备份需要二次验证，请先做一次高危操作触发验证', 'error');
    } else {
      ui.notify('下载失败', 'error');
    }
  }
}

async function restore() {
  const name = pendingRestore.value;
  if (!name) return;
  busy.value = true;
  const result = await ui.run(() => restoreBackup(name));
  busy.value = false;
  pendingRestore.value = null;
  if (result?.ok) ui.notify(result.message, 'ok');
  else if (result && !result.ok) ui.notify(result.message, 'error');
}

async function unlock(key: string) {
  const result = await ui.run(() => clearLimit(key));
  if (result?.ok) {
    ui.notify('已解除限制');
    load();
  } else if (result && !result.ok) ui.notify(result.message, 'error');
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="font-serif text-lg">运维</h1>
      <p class="mt-0.5 text-[11px] text-muted-foreground">备份与恢复都在线完成。</p>
    </div>

    <div v-if="system" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="rounded-lg bg-muted px-3.5 py-3">
        <div class="text-[11px] text-muted-foreground">数据体积</div>
        <div class="mt-1 font-mono text-sm tabular-nums">{{ formatBytes(system.dbSize) }}</div>
      </div>
      <div class="rounded-lg bg-muted px-3.5 py-3">
        <div class="text-[11px] text-muted-foreground">SQLite</div>
        <div class="mt-1 font-mono text-sm tabular-nums">{{ system.sqlite }}</div>
      </div>
      <div class="rounded-lg bg-muted px-3.5 py-3">
        <div class="text-[11px] text-muted-foreground">活跃会话</div>
        <div class="mt-1 font-mono text-sm tabular-nums">{{ system.sessions }}</div>
      </div>
      <div class="rounded-lg bg-muted px-3.5 py-3">
        <div class="text-[11px] text-muted-foreground">备份份数</div>
        <div class="mt-1 font-mono text-sm tabular-nums">{{ system.backups }}</div>
      </div>
    </div>

    <GujiSourceCard />

    <section>
      <div class="flex items-center gap-2">
        <h2 class="text-[13px] font-medium">备份</h2>
        <Button size="sm" variant="outline" class="ml-auto h-7 text-[11px]" :disabled="busy" @click="backupNow">
          <Database class="mr-1 size-3" />立即备份
        </Button>
      </div>
      <div class="mt-2 overflow-hidden rounded-lg border border-card-border">
        <p v-if="backups.length === 0" class="px-3 py-3 text-[12px] text-muted-foreground">还没有备份。</p>
        <div v-for="item in backups" :key="item.name"
          class="flex flex-wrap items-center gap-2 border-b border-border/60 px-3 py-2 text-[11px] last:border-b-0">
          <span class="font-mono text-foreground">{{ item.name }}</span>
          <span class="text-muted-foreground">{{ formatBytes(item.size) }}</span>
          <span class="text-muted-foreground">{{ formatTime(item.at) }}</span>
          <div class="ml-auto flex gap-1">
            <Button size="sm" variant="ghost" class="h-7 px-2 text-[11px]" @click="download(item.name)">
              <Download class="mr-1 size-3" />下载
            </Button>
            <Button size="sm" variant="ghost" class="h-7 px-2 text-[11px]" @click="pendingRestore = item.name">
              <RefreshCw class="mr-1 size-3" />恢复
            </Button>
          </div>
        </div>
      </div>
      <p class="mt-1.5 text-[10px] text-muted-foreground">
        下载与恢复需要二次验证：先在任意高危操作里验证一次密码，15 分钟内都有效。
      </p>
    </section>

    <section>
      <h2 class="text-[13px] font-medium">登录限流</h2>
      <div class="mt-2 overflow-hidden rounded-lg border border-card-border">
        <p v-if="limits.length === 0" class="px-3 py-3 text-[12px] text-muted-foreground">没有被限流的记录。</p>
        <div v-for="item in limits" :key="item.key"
          class="flex flex-wrap items-center gap-2 border-b border-border/60 px-3 py-2 text-[11px] last:border-b-0">
          <span class="font-mono text-foreground">{{ item.key }}</span>
          <span class="text-muted-foreground">失败 {{ item.failures }} 次</span>
          <span v-if="item.locked" class="rounded-sm bg-destructive/15 px-1 text-[10px] text-destructive">
            锁定至 {{ formatTime(item.locked_until) }}
          </span>
          <span v-else class="text-muted-foreground/70">未锁定</span>
          <Button size="sm" variant="ghost" class="ml-auto h-7 px-2 text-[11px]" @click="unlock(item.key)">
            <ShieldOff class="mr-1 size-3" />解除
          </Button>
        </div>
      </div>
    </section>

    <ConfirmDialog :open="!!pendingRestore" title="从这份备份恢复？"
      description="会恢复到一个新文件（quizhub-restored-*.db），不会动线上库。确认无误后你需要手动替换并重启服务。"
      confirm-text="恢复" :busy="busy" @cancel="pendingRestore = null" @confirm="restore" />
  </div>
</template>
