// Vue 版：等待题库 chunk 加载完成
import { ref, onMounted, type Ref } from 'vue';
import { catalogReady, ensureCatalog, onCatalogReady } from '@/data/catalog';

export function useCatalogReady(): Ref<boolean> {
  const ready = ref(catalogReady());
  onMounted(() => {
    if (catalogReady()) return;
    onCatalogReady(() => (ready.value = true));
    void ensureCatalog()
      .then(() => (ready.value = true))
      .catch(() => undefined);
  });
  return ready;
}
