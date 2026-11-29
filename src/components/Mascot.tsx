type Mood = "happy" | "thinking" | "celebrating";

/** Mascote do Meu Bolso: uma carteirinha com carinha, formas simples. */
export function Mascot({
  mood = "happy",
  size = 160,
  className = "",
}: {
  mood?: Mood;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={`Mascote Meu Bolso expressão ${mood}`}
    >
      {/* brilhos (só comemorando) */}
      {mood === "celebrating" && (
        <>
          <path d="M28 48l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#B8F25B" />
          <path d="M172 40l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#B8F25B" />
          <circle cx="170" cy="120" r="4" fill="#B8F25B" />
        </>
      )}

      {/* corpo da carteira */}
      <rect x="30" y="62" width="140" height="104" rx="26" fill="#067A57" />
      <rect x="30" y="62" width="140" height="104" rx="26" fill="url(#shine)" opacity="0.25" />

      {/* aba / bolso */}
      <path
        d="M30 104c0-10 8-18 18-18h104c10 0 18 8 18 18v10H30v-10z"
        fill="#04523A"
      />
      <rect x="86" y="100" width="28" height="20" rx="8" fill="#B8F25B" />

      {/* olhos */}
      {mood === "thinking" ? (
        <>
          <ellipse cx="78" cy="146" rx="5" ry="7" fill="#0B1F1A" />
          <ellipse cx="122" cy="146" rx="5" ry="6" fill="#0B1F1A" />
          <path d="M64 130c5-5 14-5 19-1" stroke="#0B1F1A" strokeWidth="4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="78" cy="145" r="7" fill="#0B1F1A" />
          <circle cx="122" cy="145" r="7" fill="#0B1F1A" />
          <circle cx="80" cy="142" r="2.4" fill="#fff" />
          <circle cx="124" cy="142" r="2.4" fill="#fff" />
        </>
      )}

      {/* boca */}
      {mood === "happy" && (
        <path d="M86 160c6 8 22 8 28 0" stroke="#0B1F1A" strokeWidth="4.5" strokeLinecap="round" />
      )}
      {mood === "thinking" && (
        <circle cx="106" cy="164" r="4" fill="#0B1F1A" />
      )}
      {mood === "celebrating" && (
        <path
          d="M84 158c5 14 27 14 32 0H84z"
          fill="#0B1F1A"
        />
      )}

      {/* bochechas */}
      {mood !== "thinking" && (
        <>
          <circle cx="58" cy="158" r="6" fill="#B8F25B" opacity="0.85" />
          <circle cx="142" cy="158" r="6" fill="#B8F25B" opacity="0.85" />
        </>
      )}

      <defs>
        <linearGradient id="shine" x1="30" y1="62" x2="170" y2="166" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** Confete leve — puramente decorativo, desligado com prefers-reduced-motion via CSS. */
export function Confetti({ pieces = 18 }: { pieces?: number }) {
  const colors = ["#067A57", "#B8F25B", "#D1F2E4", "#F9C74F", "#0B1F1A"];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: pieces }, (_, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={
            {
              left: `${(i * 37 + 9) % 96}%`,
              background: colors[i % colors.length],
              "--dur": `${2.6 + (i % 5) * 0.35}s`,
              "--drift": `${(i % 2 ? 1 : -1) * (20 + (i % 4) * 14)}px`,
              animationDelay: `${(i % 6) * 0.18}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
