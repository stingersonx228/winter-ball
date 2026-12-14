// Красная дорожка в перспективе: ковёр уходит к горизонту, по краям золотые стойки
// с бархатными канатами, сверху два луча софитов. Статичная картинка, без анимации.

const W = 1200;
const H = 520;
// Края ковра: у горизонта (y = 0) узко, внизу во всю ширину.
const TOP = { l: 540, r: 660 };
const BOTTOM = { l: 120, r: 1080 };
// Положение стоек вдоль дорожки: 0 — горизонт, 1 — передний край.
const POSTS = [0.1, 0.24, 0.42, 0.66, 0.98];

function edgeX(side: "l" | "r", t: number, out: number) {
  const x = TOP[side] + (BOTTOM[side] - TOP[side]) * t;
  return side === "l" ? x - out : x + out;
}

function posts(side: "l" | "r") {
  return POSTS.map((t) => {
    const y = H * t + 6;
    const x = edgeX(side, t, 18 + 70 * t);
    const h = 26 + 150 * t;
    return { x, y, h, w: 1.2 + 5 * t, cap: 2.2 + 8 * t, t };
  });
}

export function RedCarpet() {
  const sides = [posts("l"), posts("r")];

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {/* Софиты */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_38%_70%_at_18%_-8%,rgb(246_225_176/0.16),transparent_70%),radial-gradient(ellipse_38%_70%_at_82%_-8%,rgb(246_225_176/0.16),transparent_70%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_45%_at_50%_58%,rgb(110_27_43/0.55),transparent_75%)]" />

      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMax meet"
        className="absolute bottom-0 left-1/2 h-[50svh] w-[max(100%,820px)] -translate-x-1/2"
      >
        <defs>
          <linearGradient id="carpet" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a0710" />
            <stop offset="0.55" stopColor="#6e1424" />
            <stop offset="1" stopColor="#9b1f33" />
          </linearGradient>
          <linearGradient id="carpet-sheen" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0.35" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.07" />
            <stop offset="1" stopColor="#000" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="brass" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#6b5426" />
            <stop offset="0.4" stopColor="#f3dfae" />
            <stop offset="0.7" stopColor="#c19a52" />
            <stop offset="1" stopColor="#5a4520" />
          </linearGradient>
          <radialGradient id="horizon-glow" cx="0.5" cy="0" r="0.5">
            <stop offset="0" stopColor="#f6e1b0" stopOpacity="0.55" />
            <stop offset="1" stopColor="#f6e1b0" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="floor-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.3" stopColor="#fff" stopOpacity="1" />
          </linearGradient>
          {/* Дорожка растворяется к горизонту */}
          <mask
            id="carpet-fade"
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width={W}
            height={H}
          >
            <rect x={0} y={0} width={W} height={H} fill="url(#floor-fade)" />
          </mask>
        </defs>

        <g mask="url(#carpet-fade)">
          <polygon
            points={`${TOP.l},0 ${TOP.r},0 ${BOTTOM.r},${H} ${BOTTOM.l},${H}`}
            fill="url(#carpet)"
          />
          <polygon
            points={`${TOP.l},0 ${TOP.r},0 ${BOTTOM.r},${H} ${BOTTOM.l},${H}`}
            fill="url(#carpet-sheen)"
          />
          {/* Золотая кайма по краям ковра */}
          <line
            x1={TOP.l}
            y1={0}
            x2={BOTTOM.l}
            y2={H}
            stroke="#d9b56c"
            strokeOpacity="0.7"
            strokeWidth="2"
          />
          <line
            x1={TOP.r}
            y1={0}
            x2={BOTTOM.r}
            y2={H}
            stroke="#d9b56c"
            strokeOpacity="0.7"
            strokeWidth="2"
          />
          <line
            x1={TOP.l + 6}
            y1={0}
            x2={BOTTOM.l + 34}
            y2={H}
            stroke="#d9b56c"
            strokeOpacity="0.25"
            strokeWidth="1"
          />
          <line
            x1={TOP.r - 6}
            y1={0}
            x2={BOTTOM.r - 34}
            y2={H}
            stroke="#d9b56c"
            strokeOpacity="0.25"
            strokeWidth="1"
          />

          {sides.map((side, s) => (
            <g key={s}>
              {/* Бархатные канаты между стойками */}
              {side.slice(1).map((p, i) => {
                const a = side[i];
                const ay = a.y - a.h + a.cap;
                const by = p.y - p.h + p.cap;
                const sag = 10 + 60 * p.t;
                return (
                  <path
                    key={`rope-${i}`}
                    d={`M ${a.x} ${ay} Q ${(a.x + p.x) / 2} ${(ay + by) / 2 + sag} ${p.x} ${by}`}
                    fill="none"
                    stroke="#7d1426"
                    strokeWidth={1.5 + 7 * p.t}
                    strokeLinecap="round"
                  />
                );
              })}
              {side.map((p, i) => (
                <g key={`post-${i}`}>
                  <ellipse
                    cx={p.x}
                    cy={p.y}
                    rx={p.w * 2.6}
                    ry={p.w * 0.7}
                    fill="url(#brass)"
                    opacity="0.9"
                  />
                  <rect
                    x={p.x - p.w / 2}
                    y={p.y - p.h}
                    width={p.w}
                    height={p.h}
                    fill="url(#brass)"
                  />
                  <circle
                    cx={p.x}
                    cy={p.y - p.h}
                    r={p.cap}
                    fill="url(#brass)"
                  />
                </g>
              ))}
            </g>
          ))}
        </g>

        <ellipse cx={W / 2} cy={0} rx={360} ry={90} fill="url(#horizon-glow)" />
      </svg>
    </div>
  );
}
