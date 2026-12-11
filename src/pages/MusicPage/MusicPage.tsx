import NowPlaying from './sections/NowPlaying';
import TrackList from './sections/TrackList';
import TuneList from './sections/TuneList';

export default function MusicPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 pt-9 md:px-10 md:pt-14">
      <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">
        SELF-STUDY RADIO
      </p>
      <h1 className="mt-4 text-[2.1rem] leading-[1.15] text-foreground md:text-[3rem]">
        做题的时候，<span className="marker">耳朵别闲着</span>
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
        十一首几乎没有旋律起伏的氛围曲与白噪音，加上两套原创轻音乐曲单——音频全部站内自带，
        点一下就能听，戴上耳机就能一路刷下去。
      </p>

      <NowPlaying />
      <TrackList />
      <TuneList />

      <p className="mt-10 border-t border-border pt-4 text-[11px] leading-relaxed text-muted-foreground">
        以上曲目音频均为本站原创、随产品自带，无需你准备任何文件，也不会占用本地空间。
        戴上耳机，挑一首当背景音就好。
      </p>
    </div>
  );
}
