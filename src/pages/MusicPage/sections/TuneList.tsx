import { Play, Plus } from 'lucide-react';
import { TUNES } from '@/data/playlist';
import { usePlayer } from '@/lib/player-context';
import { cn } from '@/lib/utils';

const ARTISTS = ['周杰伦', '王力宏'] as const;

export default function TuneList() {
  const player = usePlayer();
  const { importedTuneIds, current, isPlaying } = player;

  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl text-foreground">华语金曲</h2>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">
            曲目已经排好，但原曲有版权、站内不提供音源。点「导入音频」选一首你自己拥有的
            mp3，它就会进到上面的播放列表里，之后随时点回来听。
          </p>
        </div>
        <span className="rounded-full border border-border px-3 py-1 font-mono text-[10px] tracking-[0.14em] text-muted-foreground">
          {importedTuneIds.length}/{TUNES.length} READY
        </span>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {ARTISTS.map((artist) => (
          <div key={artist} className="glass rounded-2xl p-4 md:p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg text-foreground">{artist}</h3>
              <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground">
                {TUNES.filter((tune) => tune.artist === artist).length} TRACKS
              </span>
            </div>

            <ul className="mt-3 space-y-1">
              {TUNES.filter((tune) => tune.artist === artist).map((tune) => {
                const ready = importedTuneIds.includes(tune.id);
                const active = current?.id === `tune-${tune.id}`;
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
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-[13px] text-foreground">
                            {tune.title}
                          </span>
                          {ready ? (
                            <span className="shrink-0 rounded-sm bg-primary/15 px-1 py-0.5 font-mono text-[9px] tracking-wider text-primary">
                              已导入
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                          {tune.note}
                        </span>
                      </span>

                      {ready ? (
                        <button
                          type="button"
                          onClick={() => player.playTune(tune)}
                          className="flex shrink-0 items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] text-foreground transition-colors hover:border-primary"
                        >
                          {active && isPlaying ? (
                            <span className="w-7 text-center font-mono text-[10px] text-primary">
                              PLAY
                            </span>
                          ) : (
                            <Play className="size-3" />
                          )}
                        </button>
                      ) : (
                        <label
                          className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                          title={`为《${tune.title}》选择本地音频`}
                        >
                          <Plus className="size-3" />
                          导入
                          <input
                            type="file"
                            accept="audio/*"
                            className="sr-only"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) player.attachTune(tune, file);
                              event.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
