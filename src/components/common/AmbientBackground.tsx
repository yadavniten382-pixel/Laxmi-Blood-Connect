/**
 * Lightweight, zero-blur ambient background canvas for Laxmi Blood Connects.
 * Uses pure radial gradients (no CSS filter: blur) and CSS containment so
 * mobile and desktop scrolling stays locked at 60-120fps.
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="lbc-ambient-root pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#FAF8F8]"
    >
      {/* Fine tactile editorial dot pattern */}
      <div className="lbc-ambient-dots absolute inset-0" />

      {/* Soft pure-gradient crimson blooms (zero GPU blur cost) */}
      <div className="lbc-ambient-wash" />

      {/* Subtle static lifeline curves (zero per-frame SVG repaint) */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-[0.06]"
      >
        <path
          d="M-120,210 C220,120 420,310 760,220 C1080,135 1270,290 1560,180"
          fill="none"
          stroke="#B91C1C"
          strokeWidth="1.25"
          strokeDasharray="16 14"
        />
        <path
          d="M-100,660 C260,570 510,740 860,645 C1150,565 1300,695 1560,610"
          fill="none"
          stroke="#991B1B"
          strokeWidth="1.1"
          strokeDasharray="14 14"
        />
      </svg>
    </div>
  );
}
