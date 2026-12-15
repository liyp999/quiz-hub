<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { Download, Smartphone, Check } from 'lucide-vue-next';
import { canInstall, isStandalone, promptInstall, subscribeInstallState } from '@/lib/pwa';
const ready = ref(canInstall());
const docked = ref(isStandalone());
let off: (() => void) | null = null;
onMounted(() => { off = subscribeInstallState(() => { ready.value = canInstall(); docked.value = isStandalone(); }); });
onUnmounted(() => off?.());
function platformHint(): string {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return '在 Safari 里点底部分享按钮，选「添加到主屏幕」，图标和启动画面都会跟着来。';
  if (/Android/i.test(ua)) return '用 Chrome 打开，右上角菜单里选「安装应用」或「添加到主屏幕」。';
  return '用 Chrome / Edge 打开，地址栏右侧会出现安装图标，点它就能装到桌面或任务栏。';
}
</script>

<template>
  <div class="mt-8 glass rounded-xl p-5">
    <div class="flex items-center gap-2"><Smartphone class="size-4 text-primary" /><h2 class="text-sm text-foreground">装成 APP 用</h2></div>
    <p class="mt-2 text-xs leading-relaxed text-muted-foreground">装到桌面后会以独立窗口全屏启动，没有浏览器地址栏，图标是月亮那张。{{ docked ? '当前已经是独立窗口在跑，不用再装了。' : platformHint() }}</p>
    <div class="mt-4">
      <span v-if="docked" class="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs text-muted-foreground"><Check class="size-3.5 text-primary" />正在以 APP 模式运行</span>
      <button v-else type="button" :disabled="!ready" @click="promptInstall()"
        class="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs text-foreground transition-colors hover:border-primary disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:border-border">
        <Download class="size-3.5" />{{ ready ? '一键安装到桌面' : '按上面的方式手动添加' }}
      </button>
    </div>
  </div>
</template>
