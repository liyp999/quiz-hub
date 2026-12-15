<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { Flag, Heart, Lock, MessageSquare, Send, Trash2 } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Textarea from '@/components/ui/Textarea.vue';
import ReportDialog from './community/ReportDialog.vue';
import { useAuthStore } from '@/stores/auth';
import { readPosts, addPost, toggleLike, addReply, removePost, type IPost } from '@/lib/community';
import { cn } from '@/lib/utils';

const auth = useAuthStore();
const me = computed(() => auth.user?.nickname ?? '匿名同学');
const posts = ref<IPost[]>(readPosts());
const title = ref('');
const body = ref('');
const error = ref('');
const replyingTo = ref<string | null>(null);
const replyDraft = ref('');
const focusedId = ref<string | null>(null);
const reportTarget = ref<{ type: 'post' | 'reply'; id: string } | null>(null);
const notice = ref('');

function timeLabel(at: number): string {
  const diff = Date.now() - at;
  const minute = 60 * 1000;
  if (diff < minute) return '刚刚';
  if (diff < 60 * minute) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))} 小时前`;
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(new Date(at));
}
function flash(m: string) { notice.value = m; window.setTimeout(() => (notice.value = ''), 3000); }

function focusPost() {
  let raw: string | null = null;
  try { raw = sessionStorage.getItem('quiz-hub:focus-post'); if (raw) sessionStorage.removeItem('quiz-hub:focus-post'); } catch { return; }
  if (!raw) return;
  let target: { id: string; reply: boolean };
  try { target = JSON.parse(raw); } catch { return; }
  if (!target?.id) return;
  window.setTimeout(() => {
    const el = document.getElementById(`post-${target.id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    focusedId.value = target.id;
    if (target.reply) replyingTo.value = target.id;
    window.setTimeout(() => (focusedId.value = null), 4000);
  }, 80);
}
onMounted(() => { focusPost(); window.addEventListener('quiz-hub:focus-post', focusPost); });
onUnmounted(() => window.removeEventListener('quiz-hub:focus-post', focusPost));

function publish() {
  error.value = '';
  if (title.value.trim().length < 4) { error.value = '标题至少 4 个字，写清你想聊什么'; return; }
  if (body.value.trim().length < 8) { error.value = '正文至少 8 个字，说清楚背景和你的困惑'; return; }
  posts.value = addPost(me.value, title.value, body.value);
  title.value = ''; body.value = '';
}
function like(id: string) { posts.value = toggleLike(id); }
function reply(id: string) {
  if (replyDraft.value.trim().length < 2) return;
  posts.value = addReply(id, me.value, replyDraft.value);
  replyDraft.value = ''; replyingTo.value = null;
}
function remove(id: string) { posts.value = removePost(id); }
function onReplyKey(e: Event, id: string) {
  if ((e as KeyboardEvent).key === 'Enter') { e.preventDefault(); reply(id); }
}
</script>

<template>
  <div class="mx-auto max-w-3xl px-5 pt-9 md:px-8 md:pt-14">
    <p class="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">LOUNGE</p>
    <h1 class="mt-3 text-[2rem] leading-[1.15] md:text-[2.6rem]">自习室的<span class="marker">交流区</span></h1>
    <p class="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">聊聊刷题方法、错题归因和时间安排。发帖、点赞、回复都在这里，所有同学共享同一个自习室。</p>

    <form @submit.prevent="publish" class="mt-8 rounded-xl border border-border bg-card p-4 md:p-5">
      <div class="flex items-center gap-2 text-xs text-muted-foreground">
        <span class="grid size-8 shrink-0 place-items-center rounded-full bg-primary font-serif text-[11px] text-primary-foreground">{{ me.slice(0, 1) }}</span>
        <span>以 <span class="text-foreground">{{ me }}</span> 的名义发一条</span>
      </div>
      <div class="mt-4 space-y-3">
        <div class="space-y-1.5"><Label class="text-xs text-muted-foreground">标题</Label><Input v-model="title" placeholder="比如：资料分析怎么提速？" /></div>
        <div class="space-y-1.5"><Label class="text-xs text-muted-foreground">正文</Label><Textarea v-model="body" :rows="3" placeholder="说清你的情况、试过什么、卡在哪一步" /></div>
      </div>
      <p v-if="error" class="mt-2 text-xs text-destructive">{{ error }}</p>
      <div class="mt-3 flex justify-end"><Button type="submit" size="sm"><Send class="size-3.5" />发帖</Button></div>
    </form>

    <div class="mt-8 flex items-baseline justify-between"><h2 class="text-xl text-foreground">最新话题</h2><span class="text-[11px] text-muted-foreground">共 {{ posts.length }} 条</span></div>
    <p v-if="posts.length === 0" class="mt-4 rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">还没有人开口，发第一条吧。</p>
    <ul v-else class="mt-3 space-y-3">
      <li v-for="post in posts" :key="post.id" :id="`post-${post.id}`"
        class="scroll-mt-24 rounded-xl border bg-card p-4 transition-all md:p-5"
        :class="focusedId === post.id ? 'border-primary ring-2 ring-primary/50' : 'border-border'">
        <div class="flex items-start gap-3">
          <span class="grid size-8 shrink-0 place-items-center rounded-full bg-primary font-serif text-[11px] text-primary-foreground">{{ post.author.slice(0, 1) }}</span>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-baseline gap-x-2">
              <span class="text-xs text-foreground">{{ post.author }}</span>
              <span class="font-mono text-[11px] text-muted-foreground">{{ timeLabel(post.at) }}</span>
            </div>
            <h3 class="mt-1.5 text-base text-foreground">{{ post.title }}</h3>
            <p class="mt-1.5 text-sm leading-relaxed text-muted-foreground">{{ post.body }}</p>
            <div class="mt-3 flex flex-wrap items-center gap-3 text-[11px]">
              <button type="button" @click="like(post.id)"
                :class="cn('inline-flex items-center gap-1 transition-colors', post.liked ? 'text-accent-foreground' : 'text-muted-foreground hover:text-foreground')">
                <Heart :class="cn('size-3.5', post.liked ? 'text-accent-foreground' : '')" />{{ post.likes }}
              </button>
              <button type="button" :disabled="post.locked" @click="replyingTo = replyingTo === post.id ? null : post.id"
                :class="cn('inline-flex items-center gap-1 transition-colors', post.locked ? 'cursor-not-allowed text-muted-foreground/60' : 'text-muted-foreground hover:text-foreground')">
                <Lock v-if="post.locked" class="size-3.5" /><MessageSquare v-else class="size-3.5" />
                {{ post.locked ? '已锁定' : `${post.replies.length} 条回复` }}
              </button>
              <button v-if="post.ownerId !== auth.user?.id" type="button" @click="reportTarget = { type: 'post', id: post.id }"
                class="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"><Flag class="size-3.5" />举报</button>
              <button v-if="post.author === me" type="button" @click="remove(post.id)"
                class="ml-auto inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-destructive"><Trash2 class="size-3.5" />删除</button>
            </div>
            <ul v-if="post.replies.length" class="mt-3 space-y-2 border-l-2 border-accent/40 pl-3">
              <li v-for="item in post.replies" :key="item.id" class="text-xs leading-relaxed">
                <div class="flex items-baseline gap-2">
                  <span class="text-foreground">{{ item.author }}</span>
                  <span class="font-mono text-[10px] text-muted-foreground">{{ timeLabel(item.at) }}</span>
                  <button v-if="item.ownerId !== auth.user?.id" type="button" @click="reportTarget = { type: 'reply', id: item.id }"
                    class="ml-auto text-[10px] text-muted-foreground transition-colors hover:text-foreground">举报</button>
                </div>
                <p class="mt-0.5 text-muted-foreground">{{ item.body }}</p>
              </li>
            </ul>
            <div v-if="replyingTo === post.id" class="mt-3 flex gap-2">
              <Input v-model="replyDraft" placeholder="写一条回复，回车发送" @keydown="onReplyKey($event, post.id)" />
              <Button type="button" size="sm" @click="reply(post.id)">回复</Button>
            </div>
          </div>
        </div>
      </li>
    </ul>

    <ReportDialog :open="!!reportTarget" :target-type="reportTarget?.type ?? 'post'" :target-id="reportTarget?.id ?? ''"
      @close="reportTarget = null" @result="(m, ok) => flash(ok ? m : `没能提交：${m}`)" />
    <div v-if="notice" class="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 md:bottom-8">
      <div class="rounded-md border border-primary-border bg-card px-3.5 py-2 text-[12px] text-foreground shadow-lg">{{ notice }}</div>
    </div>
  </div>
</template>
