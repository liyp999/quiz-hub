import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';

// Vue3 正式前端：独立 dev 端口 27343，/api 代理到同一 Python 后端 27342。
// 静态资源（音频/图片/文案）复用上级 public 目录，零拷贝共享。
// 产物直接落在项目根 dist/，与 React 版共用妙搭部署协议与既有 nginx / 打包脚本，
// 因此切换前端技术栈不需要改动服务器配置。
const projectRoot = path.resolve(import.meta.dirname, '..');
const distDir = path.join(projectRoot, 'dist');

// 清理目录：优先直接删除；某些环境（沙箱、回收站不可用）会拦截大批量删除，
// 此时把旧目录整体重命名进 node_modules/.cache（已被 git 忽略），效果等同清理。
function clearDir(dir: string): void {
  if (!fs.existsSync(dir)) return;
  try {
    fs.rmSync(dir, { recursive: true, force: true });
    return;
  } catch {
    // 某些环境（沙箱、回收站不可用）拦截整目录删除，先试整体改名
  }
  try {
    const cache = path.join(projectRoot, 'node_modules/.cache');
    fs.mkdirSync(cache, { recursive: true });
    fs.renameSync(dir, path.join(cache, `vue-build-old-${Date.now()}-${path.basename(dir)}`));
    return;
  } catch {
    // 改名同样被拦截时才逐文件清理
  }
  const removeInside = (target: string): void => {
    for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
      const targetPath = path.join(target, entry.name);
      if (entry.isDirectory()) removeInside(targetPath);
      else {
        try {
          fs.unlinkSync(targetPath);
        } catch {
          // 单个文件删不掉不影响其余文件
        }
      }
    }
    try {
      fs.rmdirSync(target);
    } catch {
      // 仍非空则保留
    }
  };
  try {
    removeInside(dir);
  } catch (error) {
    console.warn('[vue-output] 逐文件清理失败:', error);
  }
  // 最后兜底：仍有残留就把整个目录改名移出产物路径
  if (fs.existsSync(dir)) {
    try {
      const cache = path.join(projectRoot, 'node_modules/.cache');
      fs.mkdirSync(cache, { recursive: true });
      fs.renameSync(dir, path.join(cache, `vue-build-old-${Date.now()}-${path.basename(dir)}`));
    } catch (error) {
      console.warn('[vue-output] 清理目录失败，改为覆盖写入:', error);
    }
  }
}

// ── 妙搭部署协议（与根 vite.config.ts 保持一致）─────────────────────────
//   MIAODA_CLIENT_BASE_PATH     应用路由根目录，如 /app/app_xxx
//   MIAODA_RESOURCE_CDN_PREFIX  JS/CSS 静态资源 CDN 前缀
const basePath = process.env.MIAODA_CLIENT_BASE_PATH || '/';
const cdnPrefix = process.env.MIAODA_RESOURCE_CDN_PREFIX;

// 产物分层（与根 vite.config.ts 的最终目录一致，但避免中间产物反复复制）：
//   dist/output/           Vite 直接写入：index.html + public 同源资源 + routes.json
//   dist/output_resource/  assets JS/CSS（推 CDN，公开），由 output/assets 整体移出
// public/audio 等大文件只写一次，构建期不再做整目录复制。
function miaodaVueOutputPlugin(): Plugin {
  return {
    name: 'miaoda-vue-output',
    apply: 'build',
    buildStart() {
      clearDir(path.join(distDir, 'output'));
      clearDir(path.join(distDir, 'output_resource'));
    },
    closeBundle() {
      const output = path.join(distDir, 'output');
      const resourceAssets = path.join(distDir, 'output_resource', 'assets');
      const builtAssets = path.join(output, 'assets');
      fs.mkdirSync(path.dirname(resourceAssets), { recursive: true });
      // 同盘整体改名，比逐文件复制快得多；失败时退化为复制
      if (fs.existsSync(builtAssets)) {
        try {
          fs.renameSync(builtAssets, resourceAssets);
        } catch {
          fs.cpSync(builtAssets, resourceAssets, { recursive: true });
          clearDir(builtAssets);
        }
      }
      // routes.json：扫描 Vue Router 的 path 声明生成路由枚举；
      // SPA 场景各路由均由 index.html 服务。
      const routes = collectVueRoutePaths(
        path.resolve(import.meta.dirname, 'src/router/index.ts'),
      ).map((p) => ({ path: p, file: 'index.html' }));
      fs.writeFileSync(
        path.join(output, 'routes.json'),
        JSON.stringify(routes, null, 2) + '\n',
      );
    },
  };
}

// 本地开发自描述端点（协议 v0.4）：GET /spark.json 返回项目根声明文件
function sparkJsonPlugin(): Plugin {
  return {
    name: 'vue-spark-json-endpoint',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/spark.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Cache-Control', 'no-store');
        res.end(fs.readFileSync(path.join(projectRoot, 'spark.json')));
      });
    },
  };
}

// 从 Vue Router 路由表收集完整路径。
// 依赖路由文件的缩进层级：父路由 path 行缩进比 children 内浅，
// 用缩进栈把相对子路径拼成完整路径；参数路由与通配路由不进送审枚举。
function collectVueRoutePaths(routerFile: string): string[] {
  const paths = new Set<string>(['/']);
  const stack: { indent: number; full: string }[] = [];
  // 兼容 `  { path: '/x'` 与块级对象里的 `    path: '/x'` 两种写法
  const lineRe = /^(\s*)\{?\s*path:\s*['"]([^'"]+)['"]/;
  for (const line of fs.readFileSync(routerFile, 'utf-8').split(/\r?\n/)) {
    const match = lineRe.exec(line);
    if (!match) continue;
    const indent = match[1].length;
    const segment = match[2];
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    const parent = stack.length ? stack[stack.length - 1].full : '';
    let full: string;
    if (segment.startsWith('/')) full = segment;
    else if (segment === '') full = parent || '/';
    else full = `${parent.replace(/\/$/, '')}/${segment}`;
    if (!full.includes('*') && !full.includes(':')) paths.add(full);
    stack.push({ indent, full });
  }
  return [...paths];
}

export default defineConfig(({ command }) => ({
  plugins: [vue(), tailwindcss(), miaodaVueOutputPlugin(), sparkJsonPlugin()],
  publicDir: path.join(projectRoot, 'public'),
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  server: {
    port: 27343,
    strictPort: true,
    proxy: {
      '/api': {
        target: process.env.QUIZ_HUB_API_TARGET || 'http://127.0.0.1:27342',
        changeOrigin: true,
      },
    },
  },
  base: command === 'build' ? cdnPrefix || basePath : '/',
  define: {
    'import.meta.env.MIAODA_CLIENT_BASE_PATH': JSON.stringify(basePath),
  },
  build: {
    outDir: path.join(distDir, 'output'),
    // 清理由 miaoda-vue-output 统一负责（带重命名兜底），
    // 避免 Vite 内置 emptyOutDir 在受限环境里删除失败。
    emptyOutDir: false,
  },
}));
