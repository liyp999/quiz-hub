<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter, useRoute, RouterLink } from 'vue-router';
import { ShieldAlert } from 'lucide-vue-next';
import AuthShell from '@/components/auth/AuthShell.vue';
import CaptchaField from '@/components/auth/CaptchaField.vue';
import PasswordStrength from '@/components/auth/PasswordStrength.vue';
import Button from '@/components/ui/Button.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import { useAuthStore } from '@/stores/auth';
import { PASSWORD_MAX, PASSWORD_MIN, checkPassword } from '@/lib/password-policy';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
const forced = computed(() => route.query.force === '1' || Boolean(auth.user?.passwordWeak));
const phone = ref(auth.user?.phone ?? '');
const oldPassword = ref('');
const newPassword = ref('');
const confirm = ref('');
const ticket = ref({ code: '', id: '' });
const error = ref('');
const done = ref('');

async function submit() {
  error.value = ''; done.value = '';
  const strength = checkPassword(newPassword.value, phone.value);
  if (!strength.ok) { error.value = strength.message; return; }
  if (newPassword.value !== confirm.value) { error.value = '两次输入的新密码不一致'; return; }
  const result = await auth.updatePassword(phone.value, oldPassword.value, newPassword.value, ticket.value.id, ticket.value.code);
  if (!result.ok) { error.value = result.message; return; }
  oldPassword.value = ''; newPassword.value = ''; confirm.value = '';
  done.value = '密码已更新，下次用新密码登录';
  await auth.refreshUser();
  window.setTimeout(() => router.replace(auth.user ? '/' : '/login'), 900);
}
</script>

<template>
  <AuthShell kicker="PASSWORD"
    :subtitle="forced ? '请先设置一个强度更高的密码，再继续使用。' : '填写账号与原密码，设置新密码并完成图片验证即可。'">
    <template #title>换一把<span class="marker">新钥匙</span></template>
    <template #footer><p>想起来了？<RouterLink to="/login" class="text-foreground underline underline-offset-4">回登录页</RouterLink></p></template>
    <form @submit.prevent="submit" class="space-y-4">
      <div v-if="forced" class="flex gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-[11px] leading-relaxed text-destructive">
        <ShieldAlert class="mt-0.5 size-3.5 shrink-0" />
        <p>检测到弱口令，必须修改后才能继续使用。新密码要求 {{ PASSWORD_MIN }}–{{ PASSWORD_MAX }} 位，且包含大写、小写、数字、符号中的至少三类。</p>
      </div>
      <div class="space-y-1.5"><Label class="text-xs text-muted-foreground">账号</Label><Input v-model="phone" autocomplete="username" placeholder="手机号或用户名" /></div>
      <div class="space-y-1.5"><Label class="text-xs text-muted-foreground">原密码</Label><Input v-model="oldPassword" type="password" autocomplete="current-password" placeholder="现在在用的密码" /></div>
      <div class="space-y-1.5">
        <Label class="text-xs text-muted-foreground">新密码</Label>
        <Input v-model="newPassword" type="password" autocomplete="new-password"
          :placeholder="`${PASSWORD_MIN}–${PASSWORD_MAX} 位，含字母、数字或符号`" :maxlength="PASSWORD_MAX" />
        <PasswordStrength :password="newPassword" :phone="phone" class="pt-1.5" />
      </div>
      <div class="space-y-1.5">
        <Label class="text-xs text-muted-foreground">确认新密码</Label>
        <Input v-model="confirm" type="password" autocomplete="new-password" placeholder="再输一遍" :maxlength="PASSWORD_MAX" />
        <p v-if="confirm && confirm !== newPassword" class="text-[11px] text-destructive">两次输入的新密码不一致</p>
      </div>
      <div class="space-y-1.5"><Label class="text-xs text-muted-foreground">图片验证码</Label><CaptchaField v-model="ticket" input-id="password-captcha" /></div>
      <p v-if="error" class="text-xs text-destructive">{{ error }}</p>
      <p v-if="done" class="text-xs text-primary">{{ done }}</p>
      <Button type="submit" class="w-full" :disabled="ticket.code.length < 4">保存新密码</Button>
    </form>
  </AuthShell>
</template>
