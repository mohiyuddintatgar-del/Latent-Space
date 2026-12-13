import { Dusk } from "./dusk";
import { ChevronRight } from "lucide-react";

export function Launch({ finish }: { finish: () => void }) {
  return (
    <div className="splash">
      <div className="horizon" aria-hidden>
        <Dusk />
      </div>
      <svg
        className="stardust"
        aria-hidden
        viewBox="0 0 390 800"
        preserveAspectRatio="xMidYMid slice"
      >
        {Array.from({ length: 115 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 167 + 23) % 391}
            cy={(i * i * 59 + 31) % 717}
            r={i % 8 === 0 ? 1.2 : 0.65}
            fill={i % 3 ? "#fff" : "#85fff5"}
            opacity={0.2 + (i % 6) / 10}
          />
        ))}
      </svg>
      <div className="introLockup">
        <svg viewBox="0 0 360 320" aria-hidden className="emblem">
          <defs>
            <linearGradient id="pearl" x1="0" y1="0" x2=".85" y2="1">
              <stop stopColor="#e2ffff" />
              <stop offset=".34" stopColor="#78eedc" />
              <stop offset=".7" stopColor="#9d8bff" />
              <stop offset="1" stopColor="#ffd5da" />
            </linearGradient>
            <linearGradient id="crystal" x2=".75" y2="1">
              <stop stopColor="#71efe7" stopOpacity=".75" />
              <stop offset=".52" stopColor="#625ce4" stopOpacity=".65" />
              <stop offset="1" stopColor="#282169" stopOpacity=".9" />
            </linearGradient>
            <linearGradient id="comet">
              <stop stopColor="#7b7bff" stopOpacity="0" />
              <stop offset="1" stopColor="#92fff3" />
            </linearGradient>
          </defs>
          <g fill="none" stroke="url(#pearl)">
            {[86, 109, 137].map((r, i) => (
              <circle
                className="echo"
                key={r}
                cx="180"
                cy="160"
                r={r}
                strokeOpacity={0.42 - i * 0.12}
                style={{ animationDelay: i * 0.11 + "s" }}
              />
            ))}
            <circle
              cx="180"
              cy="160"
              r="123"
              strokeDasharray="1 7"
              opacity=".42"
              className="ticks"
            />
          </g>
          <g className="satellites">
            {[0, 120, 240].map((angle) => (
              <g key={angle} transform={`rotate(${angle} 180 160)`}>
                <path
                  d="M71 160A109 109 0 0 1 180 51"
                  stroke="url(#comet)"
                  fill="none"
                  strokeWidth="1.6"
                />
                <circle cx="180" cy="51" r="10" fill="#8cffff" opacity=".14" />
                <circle cx="180" cy="51" r="4" fill="#e6ffff" />
              </g>
            ))}
          </g>
          <g className="crest">
            <path
              className="outline"
              pathLength="1"
              d="M180 97 Q203 113 227 117 Q234 118 234 126 V156 Q234 201 180 224 Q126 201 126 156 V126 Q126 118 133 117 Q157 113 180 97Z"
              fill="url(#crystal)"
              stroke="url(#pearl)"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d="M180 104Q156 119 133 124V158Q134 171 139 180L221 123Q200 117 180 104"
              fill="white"
              opacity=".1"
            />
            <path
              className="heartbeat"
              pathLength="1"
              d="M144 160H160L172 135L187 183L199 155L204 160H216"
              stroke="#f6ffff"
              strokeWidth="5"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
        <h1>
          Safe<span>Circle</span>
        </h1>
        <p>Help, one tap away</p>
      </div>
      <button className="skipIntro" onClick={finish}>
        Skip intro <ChevronRight size={15} />
      </button>
    </div>
  );
}
