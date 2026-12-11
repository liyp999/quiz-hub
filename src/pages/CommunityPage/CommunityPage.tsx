import { useEffect, useState } from 'react';
import { Flag, Heart, Lock, MessageSquare, Send, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import ReportDialog from '@/components/community/ReportDialog';
import { useAuth } from '@/lib/auth-context';
import {
  readPosts,
  addPost,
  toggleLike,
  addReply,
  removePost,
  type IPost,
} from '@/lib/community';
import { cn } from '@/lib/utils';

function timeLabel(at: number): string {
  const diff = Date.now() - at;
  const minute = 60 * 1000;
  if (diff < minute) return '刚刚';
  if (diff < 60 * minute) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))} 小时前`;
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(new Date(at));
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary font-serif text-[11px] text-primary-foreground">
      {name.slice(0, 1)}
    </span>
  );
}

export default function CommunityPage() {
  const auth = useAuth();
  const me = auth.user?.nickname ?? '匿名同学';

  // 通知面板点击后定位到目标帖子：同页时靠自定义事件，跨页时挂载后读 sessionStorage
  useEffect(() => {
    const focusPost = () => {
      let raw: string | null = null;
      try {
        raw = sessionStorage.getItem('quiz-hub:focus-post');
        if (raw) sessionStorage.removeItem('quiz-hub:focus-post');
      } catch {
        return;
      }
      if (!raw) return;
      let target: { id: string; reply: boolean };
      try {
        target = JSON.parse(raw);
      } catch {
        return;
      }
      if (!target?.id) return;
      window.setTimeout(() => {
        const el = document.getElementById(`post-${target.id}`);
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setFocusedId(target.id);
        if (target.reply) setReplyingTo(target.id);
        window.setTimeout(() => setFocusedId(null), 4000);
      }, 80);
    };
    focusPost();
    window.addEventListener('quiz-hub:focus-post', focusPost);
    return () => window.removeEventListener('quiz-hub:focus-post', focusPost);
  }, []);
  const [posts, setPosts] = useState<IPost[]>(readPosts);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{ type: 'post' | 'reply'; id: string } | null>(null);
  const [notice, setNotice] = useState('');

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 3000);
  };

  const publish = (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (title.trim().length < 4) {
      setError('标题至少 4 个字，写清你想聊什么');
      return;
    }
    if (body.trim().length < 8) {
      setError('正文至少 8 个字，说清楚背景和你的困惑');
      return;
    }
    setPosts(addPost(me, title, body));
    setTitle('');
    setBody('');
  };

  const like = (id: string) => setPosts(toggleLike(id));

  const reply = (id: string) => {
    if (replyDraft.trim().length < 2) return;
    setPosts(addReply(id, me, replyDraft));
    setReplyDraft('');
    setReplyingTo(null);
  };

  const remove = (id: string) => setPosts(removePost(id));

  return (
    <div className="mx-auto max-w-3xl px-5 pt-9 md:px-8 md:pt-14">
      <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">LOUNGE</p>
      <h1 className="mt-3 text-[2rem] leading-[1.15] md:text-[2.6rem]">
        自习室的<span className="marker">交流区</span>
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
        聊聊刷题方法、错题归因和时间安排。发帖、点赞、回复都在这里，所有同学共享同一个自习室。
      </p>

      <form onSubmit={publish} className="mt-8 rounded-xl border border-border bg-card p-4 md:p-5">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Avatar name={me} />
          <span>
            以 <span className="text-foreground">{me}</span> 的名义发一条
          </span>
        </div>

        <div className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="post-title" className="text-xs text-muted-foreground">
              标题
            </Label>
            <Input
              id="post-title"
              placeholder="比如：资料分析怎么提速？"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="post-body" className="text-xs text-muted-foreground">
              正文
            </Label>
            <Textarea
              id="post-body"
              rows={3}
              placeholder="说清你的情况、试过什么、卡在哪一步"
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
          </div>
        </div>

        {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}

        <div className="mt-3 flex justify-end">
          <Button type="submit" size="sm">
            <Send className="size-3.5" />
            发帖
          </Button>
        </div>
      </form>

      <div className="mt-8 flex items-baseline justify-between">
        <h2 className="text-xl text-foreground">最新话题</h2>
        <span className="text-[11px] text-muted-foreground">共 {posts.length} 条</span>
      </div>

      {posts.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          还没有人开口，发第一条吧。
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {posts.map((post) => (
            <li
            key={post.id}
            id={`post-${post.id}`}
            className={cn(
              'scroll-mt-24 rounded-xl border bg-card p-4 transition-all md:p-5',
              focusedId === post.id
                ? 'border-primary ring-2 ring-primary/50'
                : 'border-border',
            )}
          >
              <div className="flex items-start gap-3">
                <Avatar name={post.author} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-xs text-foreground">{post.author}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {timeLabel(post.at)}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-base text-foreground">{post.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{post.body}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px]">
                    <button
                      type="button"
                      onClick={() => like(post.id)}
                      className={cn(
                        'inline-flex items-center gap-1 transition-colors',
                        post.liked ? 'text-accent-foreground' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <Heart className={cn('size-3.5', post.liked ? 'text-accent-foreground' : '')} />
                      {post.likes}
                    </button>
                    <button
                      type="button"
                      disabled={post.locked}
                      onClick={() => setReplyingTo(replyingTo === post.id ? null : post.id)}
                      className={cn(
                        'inline-flex items-center gap-1 transition-colors',
                        post.locked
                          ? 'cursor-not-allowed text-muted-foreground/60'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {post.locked ? <Lock className="size-3.5" /> : <MessageSquare className="size-3.5" />}
                      {post.locked ? '已锁定' : `${post.replies.length} 条回复`}
                    </button>
                    {post.ownerId !== auth.user?.id ? (
                      <button
                        type="button"
                        onClick={() => setReportTarget({ type: 'post', id: post.id })}
                        className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <Flag className="size-3.5" />
                        举报
                      </button>
                    ) : null}
                    {post.author === me ? (
                      <button
                        type="button"
                        onClick={() => remove(post.id)}
                        className="ml-auto inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                        删除
                      </button>
                    ) : null}
                  </div>

                  {post.replies.length > 0 ? (
                    <ul className="mt-3 space-y-2 border-l-2 border-accent/40 pl-3">
                      {post.replies.map((item) => (
                        <li key={item.id} className="text-xs leading-relaxed">
                          <div className="flex items-baseline gap-2">
                            <span className="text-foreground">{item.author}</span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {timeLabel(item.at)}
                            </span>
                            {item.ownerId !== auth.user?.id ? (
                              <button
                                type="button"
                                onClick={() => setReportTarget({ type: 'reply', id: item.id })}
                                className="ml-auto text-[10px] text-muted-foreground transition-colors hover:text-foreground"
                              >
                                举报
                              </button>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-muted-foreground">{item.body}</p>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {replyingTo === post.id ? (
                    <div className="mt-3 flex gap-2">
                      <Input
                        placeholder="写一条回复，回车发送"
                        value={replyDraft}
                        onChange={(event) => setReplyDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            reply(post.id);
                          }
                        }}
                      />
                      <Button type="button" size="sm" onClick={() => reply(post.id)}>
                        回复
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ReportDialog
        open={!!reportTarget}
        targetType={reportTarget?.type ?? 'post'}
        targetId={reportTarget?.id ?? ''}
        onClose={() => setReportTarget(null)}
        onResult={(message, ok) => flash(ok ? message : `没能提交：${message}`)}
      />

      {notice ? (
        <div className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 md:bottom-8">
          <div className="rounded-md border border-primary-border bg-card px-3.5 py-2 text-[12px] text-foreground shadow-lg">
            {notice}
          </div>
        </div>
      ) : null}
    </div>
  );
}
