import { Play } from 'lucide-react';
import { usePlayer } from '@/lib/player-context';
import { cn } from '@/lib/utils';

const ARTISTS = ['晨光钢琴', '氛围节拍'] as const;

export default function TuneList() {
  const player = usePlayer();
  const { tracks, current, isPlaying } = player;

  // 华语轻音乐 = 播放列表里属于这两个分组的曲目（来自服务端，管理员可增改）
  const tunes = tracks.filter((t) => ARTISTS.includes(t.artist as (typeof ARTISTS)[number]));
  const total = tunes.length;

  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl text-foreground">华语轻音乐</h2>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">
            两套原创曲单，音频站内自带，点一下就能听。挑一首当背景音，戴上耳机继续刷题。
          </p>
        </div>
        <span className="rounded-full border border-border px-3 py-1 font-mono text-[10px] tracking-[0.14em] text-muted-foreground">
          {total}/{total} READY
        </span>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {ARTISTS.map((artist) => {
          const group = tunes.filter((t) => t.artist === artist);
          if (group.length === 0) return null;
          return (
            <div key={artist} className="glass rounded-2xl p-4 md:p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg text-foreground">{artist}</h3>
                <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground">
                  {group.length} TRACKS
                </span>
              </div>

              <ul className="mt-3 space-y-1">
                {group.map((tune) => {
                  const active = current?.id === tune.id;
                  return (
                    <li key={tune.id}>
                      <div
                        className={cn(
                          'group flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-secondary/50',
                          active && 'bg-secondary/40',
                        )}
                      >
                        <span
                          className={cn(
                            'grid size-7 shrink-0 place-items-center rounded-md border border-border font-serif text-xs text-foreground/80',
                            tune.tone,
                          )}
                          aria-hidden
                        >
                          {tune.title.slice(0, 1)}
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] text-foreground">
                            {tune.title}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                            {tune.note}
                          </span>
                        </span>

                        <button
                          type="button"
                          onClick={() => player.playTune(tune.id)}
                          className="flex shrink-0 items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] text-foreground transition-colors hover:border-primary"
                          aria-label={`播放《${tune.title}》`}
                        >
                          {active && isPlaying ? (
                            <span className="w-7 text-center font-mono text-[10px] text-primary">PLAY</span>
                          ) : (
                            <Play className="size-3" />
                          )}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
