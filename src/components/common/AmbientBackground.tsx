/**
 * Subtle, alive, professional background canvas for Laxmi Blood Connects.
 * Uses GPU-composited radial blooms, a fine dot texture, and gentle low-opacity flow arcs.
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#FAF8F8]"
    >
      {/* Fine tactile editorial dot pattern */}
      <div className="lbc-ambient-dots absolute inset-0" />

      {/* Slow-drifting warm crimson & neutral atmospheric blooms */}
      <div className="lbc-ambient-blob lbc-ambient-blob-1" />
      <div className="lbc-ambient-blob lbc-ambient-blob-2" />
      <div className="lbc-ambient-blob lbc-ambient-blob-3" />

      {/* Ultra-subtle floating translucent droplets / bokeh orbs */}
      <div className="lbc-ambient-orb lbc-ambient-orb-1" />
      <div className="lbc-ambient-orb lbc-ambient-orb-2" />
      <div className="lbc-ambient-orb lbc-ambient-orb-3" />

      {/* Delicate, understated lifeline flow curves */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-[0.075]"
      >
        <path
          d="M-120,210 C220,120 420,310 760,220 C1080,135 1270,290 1560,180"
          fill="none"
          stroke="#B91C1C"
          strokeWidth="1.5"
          className="lbc-flow-path lbc-flow-path-1"
        />
        <path
          d="M-100,660 C260,570 510,740 860,645 C1150,565 1300,695 1560,610"
          fill="none"
          stroke="#991B1B"
          strokeWidth="1.25"
          className="lbc-flow-path lbc-flow-path-2"
        />
      </svg>
    </div>
  );
}
