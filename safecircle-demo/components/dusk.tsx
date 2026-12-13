export function Dusk() {
  return (
    <svg
      className="dusk"
      aria-hidden="true"
      viewBox="0 0 390 310"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="var(--bg)" />
          <stop offset=".32" stopColor="var(--sky)" />
          <stop offset=".62" stopColor="#ec9a89" />
          <stop offset="1" stopColor="var(--bg)" />
        </linearGradient>
        <radialGradient id="haze">
          <stop stopColor="#ffd8aa" stopOpacity=".52" />
          <stop offset="1" stopColor="#ffb899" stopOpacity="0" />
        </radialGradient>
        <path
          id="pine"
          d="M0 0L-3 12H-2L-5 20H-3L-7 29H-5L-9 39H9L5 29H7L3 20H5L2 12H3Z"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0h390v310H0z" />
      <circle cx="319" cy="110" r="103" fill="url(#haze)" />
      <circle className="sun" cx="319" cy="110" r="24" fill="#ffe2bd" />
      {Array.from({ length: 42 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 107) % 390}
          cy={((i * i * 37) % 100) + 13}
          r={i % 5 === 0 ? 1 : 0.55}
          fill="white"
          opacity=".55"
        />
      ))}
      <path
        fill="#ffdfca"
        opacity=".55"
        d="M273 123l52-2 55 2zm-24 5 52-2 28 2zM0 116l49-3 65 3z"
      />
      <path
        fill="#8c718a"
        d="M0 130l32 8 33-15 12 4 28-9 75 52 80-16 32-16 22 6 39-21 10 2 27-12v197H0Z"
      />
      <path
        fill="#555379"
        d="M0 111l24 8 51 38 41 11 69 27 70-18 35-21 17 5 33-11 50-20v180H0Z"
      />
      <path fill="#323957" d="M0 142q51 12 112 60l88 29 84-39 106-39v157H0Z" />
      {Array.from({ length: 125 }, (_, i) => {
        const x = i * 3.2,
          y = 180 + Math.min(x, 390 - x) * 0.52,
          s = 0.25 + ((i * 23) % 17) / 24;
        return (
          <use
            key={i}
            href="#pine"
            transform={`translate(${x} ${y - s * 34}) scale(${s})`}
            fill="#202943"
          />
        );
      })}
      <path fill="#202943" d="M0 178l195 99 195-99v132H0Z" />
      <path fill="var(--bg)" d="M0 202q63 38 195 68 130-29 195-69v109H0Z" />
      {Array.from({ length: 84 }, (_, i) => {
        const x = i * 4.8,
          y = 218 + Math.min(x, 390 - x) * 0.39,
          s = 0.35 + ((i * 17) % 23) / 19;
        return (
          <use
            key={i}
            href="#pine"
            transform={`translate(${x} ${y - s * 33}) scale(${s})`}
            fill="var(--bg)"
          />
        );
      })}
    </svg>
  );
}
