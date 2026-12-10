import { useState } from 'react';
import { Heart, MessageSquare, Send, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
  const [posts, setPosts] = useState<IPost[]>(readPosts);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');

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
        聊聊刷题方法、错题归因和时间安排。发帖、点赞、回复都存到服务端，所有同学共享同一个自习室。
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
            <li key={post.id} className="rounded-xl border border-border bg-card p-4 md:p-5">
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
                      onClick={() => setReplyingTo(replyingTo === post.id ? null : post.id)}
                      className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <MessageSquare className="size-3.5" />
                      {post.replies.length} 条回复
                    </button>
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
                          <span className="text-foreground">{item.author}</span>
                          <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                            {timeLabel(item.at)}
                          </span>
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
    </div>
  );
}
