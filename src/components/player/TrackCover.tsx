import { cn } from '@/lib/utils';
import type { ITrack } from '@/data/tracks';

interface TrackCoverProps {
  track: ITrack;
  index: number;
  big?: boolean;
  className?: string;
}

export default function TrackCover({ track, index, big, className }: TrackCoverProps) {
  return (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden rounded-md border border-border bg-card',
        big ? 'size-40 md:size-48' : 'size-10',
        className,
      )}
    >
      <div className={cn('absolute inset-x-0 top-0', track.tone, big ? 'h-2' : 'h-1')} />
      <div className="paper-grid absolute inset-0 opacity-60" aria-hidden />
      <div
        className={cn(
          'absolute inset-0 grid place-items-center',
          big
            ? 'font-serif text-5xl text-foreground/80'
            : 'font-mono text-[10px] text-muted-foreground',
        )}
      >
        {big ? track.title.slice(0, 1) : `${index + 1}`.padStart(2, '0')}
      </div>
      {big ? (
        <span className="absolute bottom-2 left-2 font-mono text-[10px] tracking-widest text-muted-foreground">
          SELF-STUDY RADIO
        </span>
      ) : null}
    </div>
  );
}
