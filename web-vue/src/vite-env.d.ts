/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 妙搭托管应用路由根目录，构建期由 vite.config.ts 注入 */
  readonly MIAODA_CLIENT_BASE_PATH?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
