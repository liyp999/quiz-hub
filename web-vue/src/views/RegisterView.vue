<script setup lang="ts">
import { ref } from 'vue';
import { useRouter, RouterLink } from 'vue-router';
import AuthShell from '@/components/auth/AuthShell.vue';
import PasswordStrength from '@/components/auth/PasswordStrength.vue';
import Button from '@/components/ui/Button.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import { useAuthStore } from '@/stores/auth';
import { PASSWORD_MAX, PASSWORD_MIN, checkPassword } from '@/lib/password-policy';

const auth = useAuthStore();
const router = useRouter();
const phone = ref('');
const nickname = ref('');
const password = ref('');
const confirm = ref('');
const error = ref('');

async function submit() {
  error.value = '';
  const strength = checkPassword(password.value, phone.value);
  if (!strength.ok) { error.value = strength.message; return; }
  if (password.value !== confirm.value) { error.value = '两次输入的密码不一致'; return; }
  const result = await auth.register(phone.value, nickname.value, password.value);
  if (result.ok) { router.replace('/'); return; }
  error.value = result.message;
}
</script>

<template>
  <AuthShell kicker="SIGN UP" subtitle="用手机号或用户名注册，填写密码即可开始。昵称可以留空。">
    <template #title>占一张<span class="marker">自习桌</span></template>
    <template #footer><p>已经有账号了？<RouterLink to="/login" class="text-foreground underline underline-offset-4">去登录</RouterLink></p></template>
    <form @submit.prevent="submit" class="space-y-4">
      <div class="space-y-1.5">
        <Label class="text-xs text-muted-foreground">账号</Label>
        <Input v-model="phone" autocomplete="username" placeholder="手机号或用户名（字母开头）" />
      </div>
      <div class="space-y-1.5">
        <Label class="text-xs text-muted-foreground">昵称（可选）</Label>
        <Input v-model="nickname" placeholder="比如：夜读 9527" />
      </div>
      <div class="space-y-1.5">
        <Label class="text-xs text-muted-foreground">密码</Label>
        <Input v-model="password" type="password" autocomplete="new-password"
          :placeholder="`${PASSWORD_MIN}–${PASSWORD_MAX} 位，含字母、数字或符号`" :maxlength="PASSWORD_MAX" />
        <PasswordStrength :password="password" :phone="phone" class="pt-1.5" />
      </div>
      <div class="space-y-1.5">
        <Label class="text-xs text-muted-foreground">确认密码</Label>
        <Input v-model="confirm" type="password" autocomplete="new-password" placeholder="再输一遍" :maxlength="PASSWORD_MAX" />
        <p v-if="confirm && confirm !== password" class="text-[11px] text-destructive">两次输入的密码不一致</p>
      </div>
      <p v-if="error" class="text-xs text-destructive">{{ error }}</p>
      <Button type="submit" class="w-full">注册并进入</Button>
    </form>
  </AuthShell>
</template>
