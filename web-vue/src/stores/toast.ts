import { defineStore } from 'pinia';
import { ref } from 'vue';

export interface ToastItem {
  id: number;
  message: string;
  description?: string;
  kind: 'default' | 'success' | 'error';
}

export const useToastStore = defineStore('toast', () => {
  const items = ref<ToastItem[]>([]);
  let seq = 0;

  function show(message: string, kind: ToastItem['kind'] = 'default', description?: string) {
    const id = ++seq;
    items.value = [...items.value, { id, message, kind, description }];
    window.setTimeout(() => dismiss(id), 3200);
  }
  function dismiss(id: number) {
    items.value = items.value.filter((t) => t.id !== id);
  }
  return {
    items,
    show,
    dismiss,
    success: (m: string, d?: string) => show(m, 'success', d),
    error: (m: string, d?: string) => show(m, 'error', d),
  };
});
