// EXPORTS: IPost, IReply, readPosts, addPost, toggleLike, addReply, removePost, hydrateCommunity, resetCommunityMirror
//
// 交流区：服务端 SQLite 为准，所有人共享；浏览器保留镜像供同步函数即时读取。
// 写操作先更新镜像再后台打 API；登录后 hydrateCommunity() 拉取全量。
// 首次离线时用种子数据兜底，保证页面不空。

import { apiGet, apiPost, apiDelete } from '@/lib/api';
import { queueWrite } from '@/lib/sync-queue';

const NS = 'quiz-hub';
const MIRROR_KEY = `${NS}:community-mirror`;

export interface IReply {
  id: string;
  author: string;
  body: string;
  at: number;
  ownerId?: string;
}

export interface IPost {
  id: string;
  author: string;
  title: string;
  body: string;
  at: number;
  likes: number;
  liked: boolean;
  replies: IReply[];
  ownerId?: string;
  /** 管理员置顶 */
  pinned?: boolean;
  /** 管理员锁定评论 */
  locked?: boolean;
}

function seed(): IPost[] {
  const now = Date.now();
  return [
    {
      id: 'seed-1', author: '夜读 0512', title: '资料分析有没有提速的笨办法？',
      body: '一套资料分析我总要 25 分钟，正确率还行但严重拖时间。试过先看题干再看材料，感觉反而更乱。有没有人练到 15 分钟以内的，是怎么分配时间的？',
      at: now - 1000 * 60 * 60 * 20, likes: 12, liked: false,
      replies: [{ id: 'seed-1-r1', author: '夜读 7788', body: '先扫一遍材料把「时间、单位、主体」标出来，再看题，能省一半回看。', at: now - 1000 * 60 * 60 * 19 }],
    },
    {
      id: 'seed-2', author: '夜读 3301', title: '六级听力跟不上，求一个能坚持的练法',
      body: '精听一篇要花一小时，坚持了三天就断了。有没有那种每天 20 分钟、但确实能提分的做法？',
      at: now - 1000 * 60 * 60 * 9, likes: 8, liked: false, replies: [],
    },
    {
      id: 'seed-3', author: '夜读 2046', title: '错题本按「错误类型」分，比按科目分好用',
      body: '我把错题重新打标：概念不清 / 算错 / 看错题 / 蒙对。两周后发现「看错题」占了一半，先改这个习惯，正确率立刻上来了。',
      at: now - 1000 * 60 * 60 * 3, likes: 21, liked: false,
      replies: [
        { id: 'seed-3-r1', author: '夜读 0512', body: '这个分类思路好，比单纯刷题数量有用多了。', at: now - 1000 * 60 * 60 * 2 },
        { id: 'seed-3-r2', author: '夜读 7788', body: '我加了一类「知识点没学过」，一眼能看出该回去补哪一章。', at: now - 1000 * 60 },
      ],
    },
    {
      id: 'seed-4', author: '夜读 9902', title: '晚上 22 点以后脑子就锈了，要不要改成早起？',
      body: '熬夜刷题效率越来越低，但早上起不来。想听听真实体验，早起真的比熬夜划算吗？',
      at: now - 1000 * 60 * 45, likes: 5, liked: false, replies: [],
    },
  ];
}

let mirror: IPost[] = loadMirror();

function loadMirror(): IPost[] {
  try {
    const raw = localStorage.getItem(MIRROR_KEY);
    if (raw) return JSON.parse(raw) as IPost[];
  } catch {
    /* ignore */
  }
  return seed();
}

function persist() {
  try {
    localStorage.setItem(MIRROR_KEY, JSON.stringify(mirror));
  } catch {
    /* 隐私模式静默降级 */
  }
}

/** 从服务端拉取全部帖子覆盖本地镜像。登录成功后调用。 */
export async function hydrateCommunity(): Promise<void> {
  try {
    const data = await apiGet<{ posts: IPost[] }>('/community/posts');
    mirror = data.posts ?? [];
    persist();
  } catch {
    /* 离线时保留本地镜像 */
  }
}

export function resetCommunityMirror() {
  mirror = seed();
  persist();
}

export function readPosts(): IPost[] {
  return mirror;
}

export function addPost(author: string, title: string, body: string): IPost[] {
  const post: IPost = {
    id: `p-local-${Date.now().toString(36)}`,
    author, title: title.trim(), body: body.trim(), at: Date.now(),
    likes: 0, liked: false, replies: [],
  };
  mirror = [post, ...mirror];
  persist();
  // client_id 用本地生成的 ID，服务端据此幂等，重试不会产生重复帖
  const payload = { title: post.title, body: post.body, client_id: post.id };
  void apiPost('/community/posts', payload).catch(() => {
    queueWrite({ method: 'POST', path: '/community/posts', body: payload, label: '发帖' });
  });
  return mirror;
}

export function toggleLike(postId: string): IPost[] {
  let nextLiked = false;
  mirror = mirror.map((post) => {
    if (post.id !== postId) return post;
    nextLiked = !post.liked;
    return { ...post, liked: nextLiked, likes: post.likes + (post.liked ? -1 : 1) };
  });
  persist();
  // 传目标状态而非 toggle，重试重放不会翻转两次
  const path = `/community/posts/${encodeURIComponent(postId)}/like`;
  const body = { liked: nextLiked };
  void apiPost(path, body).catch(() => {
    queueWrite({ method: 'POST', path, body, label: '点赞' });
  });
  return mirror;
}

export function addReply(postId: string, author: string, body: string): IPost[] {
  const reply: IReply = { id: `r-local-${Date.now().toString(36)}`, author, body: body.trim(), at: Date.now() };
  mirror = mirror.map((post) =>
    post.id === postId ? { ...post, replies: [...post.replies, reply] } : post,
  );
  persist();
  const path = `/community/posts/${encodeURIComponent(postId)}/replies`;
  const payload = { body: body.trim(), client_id: reply.id };
  void apiPost(path, payload).catch(() => {
    queueWrite({ method: 'POST', path, body: payload, label: '回复' });
  });
  return mirror;
}

export function removePost(postId: string): IPost[] {
  mirror = mirror.filter((post) => post.id !== postId);
  persist();
  const path = `/community/posts/${encodeURIComponent(postId)}`;
  void apiDelete(path).catch(() => {
    queueWrite({ method: 'DELETE', path, label: '删除帖子' });
  });
  return mirror;
}
