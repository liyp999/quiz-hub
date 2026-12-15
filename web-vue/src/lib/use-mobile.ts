import { ref, onMounted, onUnmounted } from 'vue';

export function useIsMobile() {
  const MOBILE = 768;
  const isMobile = ref(typeof window !== 'undefined' && window.innerWidth < MOBILE);
  const onChange = () => (isMobile.value = window.innerWidth < MOBILE);
  onMounted(() => {
    onChange();
    const mql = window.matchMedia(`(max-width: ${MOBILE - 1}px)`);
    mql.addEventListener('change', onChange);
    (window as any).__mq = mql;
  });
  onUnmounted(() => (window as any).__mq?.removeEventListener?.('change', onChange));
  return isMobile;
}
