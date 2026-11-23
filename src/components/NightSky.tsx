import { useMemo } from 'react';

interface IStar {
  id: number;
  x: number;
  y: number;
  size: number;
  delay: number;
  duration: number;
}

interface IGlyph {
  id: number;
  char: string;
  x: number;
  delay: number;
  duration: number;
  size: number;
}

interface IBeam {
  id: number;
  x: number;
  top: number;
  delay: number;
  height: number;
}

const GLYPH_POOL = ['∑', '∫', 'λ', 'π', '♪', '√', 'x²', 'f(x)', 'A+', '101', '∞', 'φ', 'θ', '÷'];

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

export default function NightSky() {
  const stars = useMemo<IStar[]>(
    () =>
      Array.from({ length: 96 }, (_, i) => ({
        id: i,
        x: rand(0, 100),
        y: rand(0, 88),
        size: rand(1, 2.6),
        delay: rand(0, 6),
        duration: rand(2.6, 6.5),
      })),
    [],
  );

  const glyphs = useMemo<IGlyph[]>(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        id: i,
        char: GLYPH_POOL[i % GLYPH_POOL.length],
        x: rand(4, 92),
        delay: rand(0, 30),
        duration: rand(24, 42),
        size: rand(11, 24),
      })),
    [],
  );

  const beams = useMemo<IBeam[]>(
    () =>
      Array.from({ length: 5 }, (_, i) => ({
        id: i,
        x: rand(6, 94),
        top: rand(0, 18),
        delay: rand(0, 9),
        height: rand(18, 38),
      })),
    [],
  );

  return (
    <div aria-hidden className="night-sky pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="aurora aurora-a" />
      <div className="aurora aurora-b" />
      <div className="aurora-arc" />
      <div className="aurora-band" />
      <div className="aurora aurora-c" />
      <div className="tech-grid" />

      {beams.map((beam) => (
        <span
          key={beam.id}
          className="light-beam"
          style={{
            left: `${beam.x}%`,
            top: `${beam.top}%`,
            height: `${beam.height}vh`,
            animationDelay: `${beam.delay}s`,
          }}
        />
      ))}

      {stars.map((star) => (
        <span
          key={star.id}
          className="star"
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: `${star.size}px`,
            height: `${star.size}px`,
            animationDelay: `${star.delay}s`,
            animationDuration: `${star.duration}s`,
          }}
        />
      ))}

      {glyphs.map((glyph) => (
        <span
          key={glyph.id}
          className="study-glyph"
          style={{
            left: `${glyph.x}%`,
            bottom: '0%',
            fontSize: `${glyph.size}px`,
            animationDelay: `${glyph.delay}s`,
            animationDuration: `${glyph.duration}s`,
          }}
        >
          {glyph.char}
        </span>
      ))}

      <span className="shooting-star" style={{ top: '14%', animationDelay: '4s' }} />
      <span className="shooting-star" style={{ top: '38%', animationDelay: '17s' }} />

      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/15 to-transparent" />
    </div>
  );
}
