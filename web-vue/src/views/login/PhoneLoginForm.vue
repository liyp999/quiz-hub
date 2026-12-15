<script setup lang="ts">
import { ref } from 'vue';
import Button from '@/components/ui/Button.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import { useAuthStore } from '@/stores/auth';
import type { IUser } from '@/lib/auth';

const emit = defineEmits<{ challenge: [user: IUser] }>();
const auth = useAuthStore();
const phone = ref('');
const password = ref('');
const error = ref('');

async function submit() {
  error.value = '';
  const result = await auth.verifyPassword(phone.value, password.value);
  if (result.ok && result.user) { emit('challenge', result.user); return; }
  error.value = result.message;
}
</script>

<template>
  <form @submit.prevent="submit" class="space-y-4">
    <div class="space-y-1.5">
      <Label class="text-xs text-muted-foreground">账号</Label>
      <Input v-model="phone" autocomplete="username" placeholder="手机号或用户名" />
    </div>
    <div class="space-y-1.5">
      <Label class="text-xs text-muted-foreground">密码</Label>
      <Input v-model="password" type="password" autocomplete="current-password" placeholder="注册时设置的密码" />
    </div>
    <p v-if="error" class="text-xs text-destructive">{{ error }}</p>
    <Button type="submit" class="w-full">登录</Button>
  </form>
</template>
