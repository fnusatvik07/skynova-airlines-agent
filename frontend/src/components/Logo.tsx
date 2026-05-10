type Props = { size?: number; tone?: "rust" | "ink" | "cream" };

const TONE = {
  rust:  { fill: "#C8623F", glyph: "#FAF6E9" },
  ink:   { fill: "#1B1814", glyph: "#F4F0E5" },
  cream: { fill: "#F4F0E5", glyph: "#1B1814" },
} as const;

export function Logo({ size = 32, tone = "rust" }: Props) {
  const { fill, glyph } = TONE[tone];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="SkyNova"
    >
      <rect width="32" height="32" rx="7" fill={fill} />
      {/* Stylized airplane glyph: a stroke that suggests motion + flight */}
      <path
        d="M7.5 19.5 L13 11 L17 15.2 L22.5 12 L19.5 21 L16 17.5 L8.5 20.5 Z"
        fill={glyph}
      />
      <circle cx="22.5" cy="12" r="0.9" fill={fill} />
    </svg>
  );
}

export function Wordmark({ tone = "ink" }: { tone?: "ink" | "cream" }) {
  const color = tone === "ink" ? "#1B1814" : "#F4F0E5";
  return (
    <span
      style={{
        fontFamily: '"Fraunces", Georgia, serif',
        fontWeight: 500,
        fontSize: "1.15rem",
        letterSpacing: "-0.025em",
        color,
        fontVariationSettings: '"opsz" 144, "SOFT" 30',
      }}
    >
      SkyNova
    </span>
  );
}
