// EXPORTS: useCatalogReady
//
// 让需要题目正文的页面等待题库 chunk 加载完成。
// 首页展示的统计来自轻量索引，不需要等待；刷题/错题页用这个 hook 保证数据到位。

import { useEffect, useState } from 'react';
import { catalogReady, ensureCatalog, onCatalogReady } from '@/data/catalog';

/** 返回题库是否已就绪；首次挂载时触发加载。 */
export function useCatalogReady(): boolean {
  const [ready, setReady] = useState(catalogReady);

  useEffect(() => {
    if (catalogReady()) return;
    const off = onCatalogReady(() => setReady(true));
    void ensureCatalog().then(() => setReady(true)).catch(() => undefined);
    return off;
  }, []);

  return ready;
}
